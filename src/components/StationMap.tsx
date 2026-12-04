import React, {
  Component,
  ErrorInfo,
  ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  MapCameraChangedEvent,
  MapMouseEvent,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
} from '@vis.gl/react-google-maps';
import {
  AlertTriangle,
  Crosshair,
  ExternalLink,
  LocateFixed,
  MapPin,
  Navigation,
  Zap,
} from 'lucide-react';
import { Station } from '../types';
import {
  assessLocationState,
  formatAccuracyMeters,
  UserLocationState,
} from '../utils/gpsLocation';

export interface EnrichedStation extends Station {
  distanceKm: number;
  lowestPrice: number;
  maxKw: number;
  availableCount: number;
}

interface StationMapProps {
  stations: EnrichedStation[];
  userLocation: UserLocationState;
  selectedStationId: string | null;
  onSelectStation: (stationId: string | null) => void;
  onOpenBooking: (stationId: string) => void;
  hasApiKey: boolean;
  isPinningLocation?: boolean;
  onTogglePinningLocation?: () => void;
  onPinUserLocation?: (coords: { lat: number; lng: number }) => void;
  onUseMyLocation?: () => void;
  locating?: boolean;
}

interface MapErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface MapErrorBoundaryState {
  hasMapCrash: boolean;
}

class LocalMapErrorBoundary extends Component<
  MapErrorBoundaryProps,
  MapErrorBoundaryState
> {
  public state: MapErrorBoundaryState = { hasMapCrash: false };

  public static getDerivedStateFromError(): MapErrorBoundaryState {
    return { hasMapCrash: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.warn(
      'Google Maps canvas degraded to interactive grid view:',
      error.message,
      info
    );
  }

  public render() {
    if (this.state.hasMapCrash) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

interface StationMarkerItemProps {
  station: EnrichedStation;
  isSelected: boolean;
  isActiveInfo: boolean;
  onMarkerClick: (stationId: string) => void;
  onCloseInfo: () => void;
  onSelectStation: (stationId: string | null) => void;
  onOpenBooking: (stationId: string) => void;
}

const StationMarkerItem: React.FC<StationMarkerItemProps> = React.memo(
  ({
    station,
    isSelected,
    isActiveInfo,
    onMarkerClick,
    onCloseInfo,
    onSelectStation,
    onOpenBooking,
  }) => {
    const [markerRef, marker] = useAdvancedMarkerRef();
    const hasAvailable = station.availableCount > 0;

    if (!Number.isFinite(station.lat) || !Number.isFinite(station.lng)) {
      return null;
    }

    return (
      <>
        <AdvancedMarker
          ref={markerRef}
          position={{ lat: Number(station.lat), lng: Number(station.lng) }}
          title={`${station.name} · ${station.maxKw}kW · ₹${station.lowestPrice}/kWh`}
          onClick={() => onMarkerClick(station.id)}
        >
          <div
            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white border-2 border-white shadow-md transition-transform cursor-pointer whitespace-nowrap ${
              isSelected || isActiveInfo
                ? 'bg-emerald-700 scale-110 ring-2 ring-emerald-400'
                : hasAvailable
                ? 'bg-emerald-600 hover:scale-105'
                : 'bg-slate-600'
            }`}
          >
            <span>⚡ {station.maxKw}kW</span>
            <span className="opacity-90">· ₹{station.lowestPrice}</span>
          </div>
        </AdvancedMarker>

        {isActiveInfo && marker && (
          <InfoWindow anchor={marker} maxWidth={260} onCloseClick={onCloseInfo}>
            <div className="p-1 text-slate-900 font-sans min-w-[210px]">
              <div className="text-[11px] font-bold text-emerald-700 mb-0.5">
                {station.area} · {station.distanceKm} km from current location
              </div>
              <div className="text-sm font-bold text-slate-900 leading-snug mb-1">
                {station.name}
              </div>
              <div className="text-xs text-slate-600 mb-2.5">
                {station.availableCount}/{station.chargers.length} Bays · From ₹
                {station.lowestPrice}/kWh · ★ {station.rating}
              </div>
              <div className="flex items-center gap-1.5">
                {station.googleMapsUri && (
                  <a
                    href={station.googleMapsUri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-slate-900 text-xs font-semibold border border-slate-300"
                  >
                    <span>Directions</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => {
                    onSelectStation(station.id);
                    onOpenBooking(station.id);
                  }}
                  className="flex-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
                >
                  Book Slot
                </button>
              </div>
            </div>
          </InfoWindow>
        )}
      </>
    );
  }
);

StationMarkerItem.displayName = 'StationMarkerItem';

interface MapInnerContentProps {
  stations: EnrichedStation[];
  userLocation: UserLocationState;
  selectedStationId: string | null;
  activeInfoStationId: string | null;
  onMarkerClick: (stationId: string) => void;
  onCloseInfo: () => void;
  onSelectStation: (stationId: string | null) => void;
  onOpenBooking: (stationId: string) => void;
  onPinUserLocation?: (coords: { lat: number; lng: number }) => void;
  recenterTrigger: number;
}

interface GoogleMapsCircleInstance {
  setMap: (map: unknown | null) => void;
  setCenter: (center: { lat: number; lng: number }) => void;
  setRadius: (radius: number) => void;
  setOptions: (options: { strokeColor?: string; fillColor?: string }) => void;
}

interface WindowWithGoogleMapsCircle {
  google?: {
    maps?: {
      Circle?: new (options: {
        map: unknown;
        center: { lat: number; lng: number };
        radius: number;
        strokeColor: string;
        strokeOpacity: number;
        strokeWeight: number;
        fillColor: string;
        fillOpacity: number;
        clickable: boolean;
      }) => GoogleMapsCircleInstance;
    };
  };
}

/**
 * Renders the Google Maps blue current-location dot, native google.maps.Circle accuracy radius,
 * and station markers only after useMap() and APILoadingStatus.LOADED are confirmed.
 * Guarantees 1:1 camera synchronization with userLocation whenever userLocation updates.
 */
const MapInnerContent: React.FC<MapInnerContentProps> = ({
  stations,
  userLocation,
  selectedStationId,
  activeInfoStationId,
  onMarkerClick,
  onCloseInfo,
  onSelectStation,
  onOpenBooking,
  onPinUserLocation,
  recenterTrigger,
}) => {
  const map = useMap();
  const apiStatus = useApiLoadingStatus();
  const prevSelectedStationIdRef = useRef<string | null>(null);
  const accuracyCircleRef = useRef<GoogleMapsCircleInstance | null>(null);

  // 1. Move Google Maps camera to exact userLocation coordinates whenever userLocation or recenterTrigger updates
  useEffect(() => {
    if (
      !map ||
      !Number.isFinite(userLocation.lat) ||
      !Number.isFinite(userLocation.lng)
    ) {
      return;
    }
    const targetCenter = {
      lat: Number(userLocation.lat),
      lng: Number(userLocation.lng),
    };
    map.setCenter(targetCenter);
    map.panTo(targetCenter);

    if (
      userLocation.source === 'device_gps' ||
      userLocation.source === 'live_watch'
    ) {
      const currentZoom = map.getZoom();
      if (typeof currentZoom === 'number' && currentZoom < 15) {
        map.setZoom(15);
      }
    }
  }, [
    map,
    userLocation.lat,
    userLocation.lng,
    userLocation.revision,
    userLocation.source,
    recenterTrigger,
  ]);

  // 2. Only pan to a station when the user explicitly clicks a station marker or "View on Map" button
  useEffect(() => {
    if (!map) return;
    if (!selectedStationId) {
      prevSelectedStationIdRef.current = null;
      return;
    }
    if (prevSelectedStationIdRef.current === selectedStationId) {
      return;
    }
    prevSelectedStationIdRef.current = selectedStationId;
    const target = stations.find((s) => s.id === selectedStationId);
    if (target && Number.isFinite(target.lat) && Number.isFinite(target.lng)) {
      map.panTo({ lat: target.lat, lng: target.lng });
    }
  }, [map, selectedStationId, stations]);

  // 3. Render and synchronize native google.maps.Circle for the blue current-location dot's accuracy circle
  useEffect(() => {
    const win =
      typeof window !== 'undefined'
        ? (window as unknown as WindowWithGoogleMapsCircle)
        : undefined;
    const CircleCtor = win?.google?.maps?.Circle;

    if (!map || apiStatus !== APILoadingStatus.LOADED || !CircleCtor) {
      return;
    }

    const isGpsSource =
      userLocation.source === 'device_gps' ||
      userLocation.source === 'live_watch';
    const hasAccuracy =
      isGpsSource &&
      typeof userLocation.accuracyMeters === 'number' &&
      Number.isFinite(userLocation.accuracyMeters) &&
      userLocation.accuracyMeters > 0;

    if (!hasAccuracy) {
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.setMap(null);
        accuracyCircleRef.current = null;
      }
      return;
    }

    // Google Maps official blue accuracy circle palette (#1a73e8 stroke, #4285F4 fill)
    const strokeColor = '#1a73e8';
    const fillColor = '#4285F4';

    if (!accuracyCircleRef.current) {
      accuracyCircleRef.current = new CircleCtor({
        map,
        center: { lat: userLocation.lat, lng: userLocation.lng },
        radius: userLocation.accuracyMeters!,
        strokeColor,
        strokeOpacity: 0.7,
        strokeWeight: 1.5,
        fillColor,
        fillOpacity: 0.16,
        clickable: false,
      });
    } else {
      accuracyCircleRef.current.setMap(map);
      accuracyCircleRef.current.setCenter({
        lat: userLocation.lat,
        lng: userLocation.lng,
      });
      accuracyCircleRef.current.setRadius(userLocation.accuracyMeters!);
      accuracyCircleRef.current.setOptions({
        strokeColor,
        fillColor,
      });
    }
  }, [
    map,
    apiStatus,
    userLocation.lat,
    userLocation.lng,
    userLocation.accuracyMeters,
    userLocation.source,
  ]);

  // Clean up circle on unmount
  useEffect(() => {
    return () => {
      if (accuracyCircleRef.current) {
        accuracyCircleRef.current.setMap(null);
        accuracyCircleRef.current = null;
      }
    };
  }, []);

  if (!map || apiStatus !== APILoadingStatus.LOADED) {
    return null;
  }

  const isConfirmedGps =
    userLocation.source === 'device_gps' ||
    userLocation.source === 'live_watch';
  const isManualLocation =
    userLocation.source === 'manual_pin' ||
    userLocation.source === 'manual_search';
  const assessment = assessLocationState(userLocation);

  return (
    <>
      {/* Google Maps Blue Current-Location Dot (shown ONLY when real device GPS or live GPS watch is active) */}
      {isConfirmedGps &&
        Number.isFinite(userLocation.lat) &&
        Number.isFinite(userLocation.lng) && (
          <AdvancedMarker
            position={{
              lat: Number(userLocation.lat),
              lng: Number(userLocation.lng),
            }}
            title={`Your Location · ${assessment.badgeLabel} (${userLocation.lat.toFixed(
              5
            )}, ${userLocation.lng.toFixed(5)})`}
          >
            <div
              data-testid="blue-gps-dot"
              className="relative flex items-center justify-center"
            >
              <div className="w-5 h-5 rounded-full bg-[#1a73e8] border-[3px] border-white shadow-md ring-4 ring-[#1a73e8]/30" />
            </div>
          </AdvancedMarker>
        )}

      {/* Distinct Manual Location Pin (shown when user manually searched or pinned a spot on the map) */}
      {isManualLocation &&
        Number.isFinite(userLocation.lat) &&
        Number.isFinite(userLocation.lng) && (
          <AdvancedMarker
            position={{
              lat: Number(userLocation.lat),
              lng: Number(userLocation.lng),
            }}
            title={`${assessment.badgeLabel} · (${userLocation.lat.toFixed(
              5
            )}, ${userLocation.lng.toFixed(5)})`}
            gmpDraggable={Boolean(onPinUserLocation)}
            onDragEnd={(e) => {
              if (!onPinUserLocation || !e.latLng) return;
              const lat =
                typeof e.latLng.lat === 'function'
                  ? e.latLng.lat()
                  : Number(e.latLng.lat);
              const lng =
                typeof e.latLng.lng === 'function'
                  ? e.latLng.lng()
                  : Number(e.latLng.lng);
              if (Number.isFinite(lat) && Number.isFinite(lng)) {
                onPinUserLocation({ lat, lng });
              }
            }}
          >
            <div
              data-testid="manual-location-pin"
              className="px-2 py-0.5 rounded-md bg-indigo-600 text-white text-[10px] font-bold border-2 border-white shadow-md"
            >
              Pinned Spot
            </div>
          </AdvancedMarker>
        )}

      {stations.map((st) => (
        <StationMarkerItem
          key={st.id}
          station={st}
          isSelected={st.id === selectedStationId}
          isActiveInfo={st.id === activeInfoStationId}
          onMarkerClick={onMarkerClick}
          onCloseInfo={onCloseInfo}
          onSelectStation={onSelectStation}
          onOpenBooking={onOpenBooking}
        />
      ))}
    </>
  );
};

const InteractiveRadarFallback: React.FC<{
  stations: EnrichedStation[];
  userLocation: UserLocationState;
  selectedStationId: string | null;
  onSelectStation: (stationId: string | null) => void;
  onOpenBooking: (stationId: string) => void;
  onUseMyLocation?: () => void;
  locating?: boolean;
}> = ({
  stations,
  userLocation,
  selectedStationId,
  onSelectStation,
  onOpenBooking,
  onUseMyLocation,
  locating,
}) => {
  const activeStation =
    stations.find((s) => s.id === selectedStationId) || stations[0] || null;
  const assessment = assessLocationState(userLocation);

  return (
    <div className="w-full h-full bg-slate-900 text-white p-5 flex flex-col justify-between relative overflow-hidden">
      <div
        className="absolute inset-0 opacity-15 pointer-events-none"
        style={{
          backgroundImage:
            'radial-gradient(circle at 2px 2px, #10b981 1px, transparent 0)',
          backgroundSize: '28px 28px',
        }}
      />

      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <div className="text-xs font-bold text-emerald-400 flex items-center gap-1.5">
            <MapPin className="w-3.5 h-3.5" />
            <span>
              Interactive EV Station Grid · {userLocation.label} ({assessment.badgeLabel})
            </span>
          </div>
          <p className="text-[11px] text-slate-400 font-mono">
            Synchronized Center: {userLocation.lat.toFixed(5)},{' '}
            {userLocation.lng.toFixed(5)}
          </p>
        </div>
        {onUseMyLocation && (
          <button
            type="button"
            onClick={onUseMyLocation}
            disabled={locating}
            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <LocateFixed
              className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`}
            />
            <span>{locating ? 'Locating...' : 'My Location'}</span>
          </button>
        )}
      </div>

      <div className="relative z-10 my-3 flex-1 overflow-y-auto pr-1">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {stations.map((st) => {
            const isSelected = activeStation?.id === st.id;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectStation(st.id)}
                className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-950/80 border-emerald-500 ring-1 ring-emerald-400'
                    : 'bg-slate-800/80 border-slate-700/80 hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-1 text-[11px] font-mono text-emerald-400 font-bold">
                  <span>⚡ {st.maxKw}kW</span>
                  <span>{st.distanceKm} km</span>
                </div>
                <div className="text-xs font-bold text-white truncate mt-1">
                  {st.name}
                </div>
                <div className="text-[11px] text-slate-400 truncate">
                  {st.area} · ₹{st.lowestPrice}/kWh
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {activeStation && (
        <div className="relative z-10 p-3.5 rounded-xl bg-slate-800/95 border border-slate-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-emerald-400">
              {activeStation.area} · {activeStation.distanceKm} km away · ★{' '}
              {activeStation.rating}
            </div>
            <div className="text-sm font-bold text-white truncate">
              {activeStation.name}
            </div>
            <div className="text-xs text-slate-400 truncate">
              {activeStation.address}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {activeStation.googleMapsUri && (
              <a
                href={activeStation.googleMapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-700 hover:bg-slate-600 text-white text-xs font-semibold"
              >
                <span>Open Maps</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <button
              type="button"
              onClick={() => onOpenBooking(activeStation.id)}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
            >
              Book Slot
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

const GoogleMapAuthenticatedCanvas: React.FC<{
  stations: EnrichedStation[];
  userLocation: UserLocationState;
  selectedStationId: string | null;
  activeInfoStationId: string | null;
  onMarkerClick: (stationId: string) => void;
  onCloseInfo: () => void;
  onSelectStation: (stationId: string | null) => void;
  onOpenBooking: (stationId: string) => void;
  isPinningLocation?: boolean;
  onTogglePinningLocation?: () => void;
  onPinUserLocation?: (coords: { lat: number; lng: number }) => void;
  onUseMyLocation?: () => void;
  locating?: boolean;
  fallbackView: ReactNode;
}> = ({
  stations,
  userLocation,
  selectedStationId,
  activeInfoStationId,
  onMarkerClick,
  onCloseInfo,
  onSelectStation,
  onOpenBooking,
  isPinningLocation = false,
  onTogglePinningLocation,
  onPinUserLocation,
  onUseMyLocation,
  locating = false,
  fallbackView,
}) => {
  const apiStatus = useApiLoadingStatus();
  const [recenterTrigger, setRecenterTrigger] = useState(0);
  const [mapCenter, setMapCenter] = useState<{ lat: number; lng: number }>({
    lat: userLocation.lat,
    lng: userLocation.lng,
  });

  useEffect(() => {
    setMapCenter({ lat: userLocation.lat, lng: userLocation.lng });
  }, [userLocation.lat, userLocation.lng, userLocation.revision]);

  if (
    apiStatus === APILoadingStatus.AUTH_FAILURE ||
    apiStatus === APILoadingStatus.FAILED
  ) {
    return <>{fallbackView}</>;
  }

  const handleMapClick = (e: MapMouseEvent) => {
    if (!isPinningLocation || !onPinUserLocation) return;
    const latLng = e.detail?.latLng;
    if (latLng && Number.isFinite(latLng.lat) && Number.isFinite(latLng.lng)) {
      onPinUserLocation({ lat: latLng.lat, lng: latLng.lng });
    }
  };

  const handleCameraChanged = (e: MapCameraChangedEvent) => {
    const c = e.detail?.center;
    if (c && Number.isFinite(c.lat) && Number.isFinite(c.lng)) {
      setMapCenter({ lat: c.lat, lng: c.lng });
    }
  };

  const isCameraDrifted =
    Math.abs(mapCenter.lat - userLocation.lat) > 0.0005 ||
    Math.abs(mapCenter.lng - userLocation.lng) > 0.0005;

  const isConfirmedGps =
    userLocation.source === 'device_gps' ||
    userLocation.source === 'live_watch';
  const formattedAccuracy = isConfirmedGps
    ? formatAccuracyMeters(userLocation.accuracyMeters)
    : null;
  const assessment = assessLocationState(userLocation);

  const handleTriggerMyLocation = () => {
    onSelectStation(null);
    onCloseInfo();
    if (onUseMyLocation) {
      onUseMyLocation();
    }
  };

  return (
    <>
      <GoogleMap
        mapId="DEMO_MAP_ID"
        defaultCenter={{ lat: userLocation.lat, lng: userLocation.lng }}
        defaultZoom={13}
        gestureHandling="greedy"
        disableDefaultUI={false}
        mapTypeControl={false}
        streetViewControl={false}
        onClick={handleMapClick}
        onCameraChanged={handleCameraChanged}
        internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
        className={`w-full h-full ${isPinningLocation ? 'cursor-crosshair' : ''}`}
      >
        <MapInnerContent
          stations={stations}
          userLocation={userLocation}
          selectedStationId={selectedStationId}
          activeInfoStationId={activeInfoStationId}
          onMarkerClick={onMarkerClick}
          onCloseInfo={onCloseInfo}
          onSelectStation={onSelectStation}
          onOpenBooking={onOpenBooking}
          onPinUserLocation={onPinUserLocation}
          recenterTrigger={recenterTrigger}
        />
      </GoogleMap>

      {/* Top Pin Mode Banner when active */}
      {isPinningLocation && (
        <div className="absolute top-3 left-3 right-14 z-[20] bg-indigo-600 text-white px-3.5 py-2 rounded-xl shadow-lg text-xs font-semibold flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5">
            <Crosshair className="w-4 h-4 shrink-0 animate-pulse" />
            <span>
              Click anywhere on the map to set a manually pinned location
            </span>
          </span>
          {onTogglePinningLocation && (
            <button
              type="button"
              onClick={onTogglePinningLocation}
              className="px-2 py-0.5 rounded bg-indigo-800 hover:bg-indigo-900 text-[11px] font-bold cursor-pointer"
            >
              Cancel
            </button>
          )}
        </div>
      )}

      {/* Top-Left Map Controls (My Location, Re-center Camera, Manual Pin) */}
      {!isPinningLocation && (
        <div className="absolute top-3 left-3 right-14 z-[20] flex flex-wrap items-center gap-1.5 sm:gap-2">
          {onUseMyLocation && (
            <button
              type="button"
              onClick={handleTriggerMyLocation}
              disabled={locating}
              className="bg-white/95 dark:bg-slate-900/95 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-[#1a73e8] inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <LocateFixed
                className={`w-3.5 h-3.5 ${
                  locating
                    ? 'animate-spin text-[#1a73e8]'
                    : isConfirmedGps
                    ? 'text-[#1a73e8]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              />
              <span>{locating ? 'Locating...' : 'My Location'}</span>
            </button>
          )}

          {isCameraDrifted && (
            <button
              type="button"
              data-testid="recenter-map-btn"
              onClick={() => {
                onSelectStation(null);
                onCloseInfo();
                setRecenterTrigger((c) => c + 1);
              }}
              className="bg-[#1a73e8] hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Navigation className="w-3.5 h-3.5" />
              <span>Re-center Map</span>
            </button>
          )}

          {onTogglePinningLocation && (
            <button
              type="button"
              onClick={onTogglePinningLocation}
              className="bg-white/95 dark:bg-slate-900/95 backdrop-blur px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:border-indigo-500 inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-indigo-600" />
              <span>Pin Manual Spot</span>
            </button>
          )}
        </div>
      )}

      {/* Google Maps–style circular "My Location" button on bottom-right above zoom controls */}
      {onUseMyLocation && (
        <button
          type="button"
          data-testid="map-my-location-btn"
          onClick={handleTriggerMyLocation}
          disabled={locating}
          aria-label="My Location"
          title="Show My Location"
          className="absolute bottom-28 right-2.5 z-[20] w-10 h-10 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-md hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center justify-center transition-colors cursor-pointer"
        >
          <LocateFixed
            className={`w-5 h-5 ${
              locating
                ? 'animate-spin text-[#1a73e8]'
                : isConfirmedGps && !isCameraDrifted
                ? 'text-[#1a73e8]'
                : 'text-slate-600 dark:text-slate-300'
            }`}
          />
        </button>
      )}

      {/* Bottom Live Grid & Camera Synchronization Status Overlay */}
      <div
        data-testid="map-telemetry-overlay"
        className="absolute bottom-3 left-3 right-14 sm:right-auto z-[20] bg-white/95 dark:bg-slate-900/95 backdrop-blur px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800 text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-1.5 sm:gap-2 shadow-sm sm:max-w-[85%]"
      >
        <span className="inline-flex items-center gap-1 font-semibold text-slate-900 dark:text-white">
          <Zap className="w-3.5 h-3.5 text-emerald-600" />
          {stations.length} Stations
        </span>
        <span>·</span>
        <span className="font-mono">
          Center: {mapCenter.lat.toFixed(4)}, {mapCenter.lng.toFixed(4)}
        </span>
        {formattedAccuracy && (
          <>
            <span>·</span>
            <span
              className={`font-mono font-semibold inline-flex items-center gap-1 ${
                assessment.isPoorAccuracy
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-[#1a73e8] dark:text-sky-400'
              }`}
            >
              {assessment.isPoorAccuracy && (
                <AlertTriangle className="w-3 h-3 shrink-0" />
              )}
              <span>GPS ±{formattedAccuracy}</span>
            </span>
          </>
        )}
      </div>
    </>
  );
};

export const StationMap: React.FC<StationMapProps> = ({
  stations,
  userLocation,
  selectedStationId,
  onSelectStation,
  onOpenBooking,
  hasApiKey,
  isPinningLocation = false,
  onTogglePinningLocation,
  onPinUserLocation,
  onUseMyLocation,
  locating = false,
}) => {
  const [activeInfoStationId, setActiveInfoStationId] = useState<string | null>(
    null
  );
  const [mapAuthError, setMapAuthError] = useState(false);

  useEffect(() => {
    setActiveInfoStationId(selectedStationId);
  }, [selectedStationId]);

  useEffect(() => {
    setActiveInfoStationId(null);
  }, [userLocation.lat, userLocation.lng, userLocation.revision]);

  useEffect(() => {
    const onAuthErr = () => setMapAuthError(true);
    window.addEventListener('gmp-map-auth-error', onAuthErr);
    return () => window.removeEventListener('gmp-map-auth-error', onAuthErr);
  }, []);

  const handleMarkerClick = useCallback(
    (stationId: string) => {
      setActiveInfoStationId(stationId);
      onSelectStation(stationId);
    },
    [onSelectStation]
  );

  const handleCloseInfo = useCallback(() => {
    setActiveInfoStationId(null);
  }, []);

  const shouldUseFallback = !hasApiKey || mapAuthError;

  const fallbackView = (
    <InteractiveRadarFallback
      stations={stations}
      userLocation={userLocation}
      selectedStationId={selectedStationId}
      onSelectStation={onSelectStation}
      onOpenBooking={onOpenBooking}
      onUseMyLocation={onUseMyLocation}
      locating={locating}
    />
  );

  return (
    <div
      data-testid="hyderabad-station-map"
      className="relative w-full h-[380px] sm:h-[460px] lg:h-[620px] rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900"
    >
      {shouldUseFallback ? (
        fallbackView
      ) : (
        <LocalMapErrorBoundary fallback={fallbackView}>
          <GoogleMapAuthenticatedCanvas
            stations={stations}
            userLocation={userLocation}
            selectedStationId={selectedStationId}
            activeInfoStationId={activeInfoStationId}
            onMarkerClick={handleMarkerClick}
            onCloseInfo={handleCloseInfo}
            onSelectStation={onSelectStation}
            onOpenBooking={onOpenBooking}
            isPinningLocation={isPinningLocation}
            onTogglePinningLocation={onTogglePinningLocation}
            onPinUserLocation={onPinUserLocation}
            onUseMyLocation={onUseMyLocation}
            locating={locating}
            fallbackView={fallbackView}
          />
        </LocalMapErrorBoundary>
      )}
    </div>
  );
};
