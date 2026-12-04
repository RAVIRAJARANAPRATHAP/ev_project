import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  Crosshair,
  ExternalLink,
  List,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Navigation,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  Zap,
} from 'lucide-react';
import { EnrichedStation, StationMap } from '../components/StationMap';
import {
  ChargingSpeed,
  ConnectorType,
  Station,
  StationFilterState,
  UserProfile,
} from '../types';
import { filterAndSortStations } from '../utils/calculations';
import {
  assessLocationState,
  UserLocationState,
} from '../utils/gpsLocation';

export type LocationPermissionStatus =
  | 'detecting'
  | 'granted'
  | 'prompt'
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'unsupported';

interface DiscoverPageProps {
  stations: Station[];
  filters: StationFilterState;
  onChangeFilters: React.Dispatch<React.SetStateAction<StationFilterState>>;
  userLocation: UserLocationState;
  locationPermission: LocationPermissionStatus;
  locationErrorMessage?: string | null;
  onUseMyLocation: () => void;
  locating: boolean;
  isLiveTracking?: boolean;
  onToggleLiveTracking?: () => void;
  onPinUserLocation?: (coords: { lat: number; lng: number }) => void;
  isFetchingLivePlaces: boolean;
  onFetchLiveGooglePlaces: (
    areaQuery: string,
    coordsOverride?: { lat: number; lng: number }
  ) => Promise<void>;
  currentUser: UserProfile | null;
  onBookStation: (station: Station) => void;
  hasGoogleMapsApiKey: boolean;
}

const ALL_CONNECTORS: ConnectorType[] = [
  'CCS2',
  'Type 2',
  'CHAdeMO',
  'GB/T',
  'Bharat DC001',
  'Bharat AC001',
];

const ALL_SPEEDS: ChargingSpeed[] = ['DC Fast', 'AC Slow'];

interface StationCardItemProps {
  station: EnrichedStation;
  isSelected: boolean;
  onFocusOnMap: (id: string) => void;
  onBook: (station: Station) => void;
}

const StationCardItem: React.FC<StationCardItemProps> = React.memo(
  ({ station, isSelected, onFocusOnMap, onBook }) => {
    const uniqueConnectors = useMemo(
      () => Array.from(new Set(station.chargers.map((c) => c.connectorType))),
      [station.chargers]
    );

    return (
      <article
        className={`bg-white dark:bg-slate-900 border rounded-xl p-4 transition-all ${
          isSelected
            ? 'border-emerald-500 ring-1 ring-emerald-500/30 shadow-xs'
            : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
              <span>{station.area}</span>
              <span>·</span>
              <span className="font-mono tabular-nums">
                {station.distanceKm} km away
              </span>
              <span>·</span>
              <span>★ {station.rating}</span>
              {station.source === 'firestore' && (
                <>
                  <span>·</span>
                  <span className="text-slate-500 dark:text-slate-400">
                    Verified Catalog
                  </span>
                </>
              )}
            </div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white truncate mt-0.5">
              {station.name}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1 mt-0.5">
              {station.address}
            </p>
          </div>

          <div className="text-right shrink-0 font-mono tabular-nums">
            <div className="text-sm font-extrabold text-slate-900 dark:text-white">
              ₹{station.lowestPrice}
              <span className="text-[11px] font-normal text-slate-500">/kWh</span>
            </div>
            <div className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold">
              Up to {station.maxKw} kW
            </div>
          </div>
        </div>

        <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-emerald-600 dark:text-emerald-400">
              <Zap className="w-3.5 h-3.5" />
              {station.availableCount}/{station.chargers.length} Bays
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="text-slate-600 dark:text-slate-300 font-medium">
              {uniqueConnectors.join(' · ')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:justify-end">
            <button
              type="button"
              onClick={() => onFocusOnMap(station.id)}
              title="Center map on this charging station"
              className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <MapPin className="w-3 h-3 text-emerald-600" />
              <span>View on Map</span>
            </button>
            {station.googleMapsUri && (
              <a
                href={station.googleMapsUri}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <span>Directions</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
            <button
              type="button"
              onClick={() => onBook(station)}
              className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white transition-colors cursor-pointer ml-auto sm:ml-0"
            >
              Book Slot
            </button>
          </div>
        </div>
      </article>
    );
  }
);

StationCardItem.displayName = 'StationCardItem';

export const DiscoverPage: React.FC<DiscoverPageProps> = ({
  stations,
  filters,
  onChangeFilters,
  userLocation,
  locationPermission,
  locationErrorMessage,
  onUseMyLocation,
  locating,
  isLiveTracking = false,
  onToggleLiveTracking,
  onPinUserLocation,
  isFetchingLivePlaces,
  onFetchLiveGooglePlaces,
  onBookStation,
  hasGoogleMapsApiKey,
}) => {
  const [viewMode, setViewMode] = useState<'split' | 'list' | 'map'>('split');
  // Start selectedMapStationId as null so the map centers strictly on userLocation!
  const [selectedMapStationId, setSelectedMapStationId] = useState<
    string | null
  >(null);
  const [livePlaceAreaInput, setLivePlaceAreaInput] = useState('');
  const [isPinningLocation, setIsPinningLocation] = useState(false);

  // Reset selectedMapStationId whenever userLocation explicitly updates so the map camera stays synced to userLocation
  useEffect(() => {
    setSelectedMapStationId(null);
  }, [userLocation.lat, userLocation.lng, userLocation.revision]);

  // Single consistent location source for distance calculation & sorting
  const filteredStations = useMemo(
    () =>
      filterAndSortStations(stations, filters, {
        lat: userLocation.lat,
        lng: userLocation.lng,
      }),
    [stations, filters, userLocation.lat, userLocation.lng]
  );

  const assessment = useMemo(
    () => assessLocationState(userLocation),
    [userLocation]
  );

  const toggleConnector = useCallback(
    (conn: ConnectorType) => {
      onChangeFilters((prev) => ({
        ...prev,
        connectorTypes: prev.connectorTypes.includes(conn)
          ? prev.connectorTypes.filter((c) => c !== conn)
          : [...prev.connectorTypes, conn],
      }));
    },
    [onChangeFilters]
  );

  const toggleSpeed = useCallback(
    (spd: ChargingSpeed) => {
      onChangeFilters((prev) => ({
        ...prev,
        speedTypes: prev.speedTypes.includes(spd)
          ? prev.speedTypes.filter((s) => s !== spd)
          : [...prev.speedTypes, spd],
      }));
    },
    [onChangeFilters]
  );

  const handleLiveSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = livePlaceAreaInput.trim();
    if (!query) return;
    await onFetchLiveGooglePlaces(query);
  };

  const handleSelectStationOnMap = useCallback((id: string | null) => {
    setSelectedMapStationId(id);
  }, []);

  const handlePinMapCoords = useCallback(
    (coords: { lat: number; lng: number }) => {
      setIsPinningLocation(false);
      if (onPinUserLocation) {
        onPinUserLocation(coords);
      }
    },
    [onPinUserLocation]
  );

  const handleOpenBookingById = useCallback(
    (stId: string) => {
      const target = stations.find((s) => s.id === stId);
      if (target) onBookStation(target);
    },
    [stations, onBookStation]
  );

  const badgeStyleClass =
    assessment.tier === 'high' || assessment.tier === 'good'
      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
      : assessment.tier === 'approximate'
      ? 'bg-amber-50 dark:bg-amber-950/60 border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300'
      : assessment.tier === 'low'
      ? 'bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300'
      : userLocation.source === 'manual_search' ||
        userLocation.source === 'manual_pin'
      ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-700 dark:text-indigo-300'
      : 'bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-20 md:pb-10 space-y-5">
      {/* 1. POOR GPS ACCURACY WARNING BANNER (Shown when accuracy > 100m, e.g., ±200000m desktop IP fallback) */}
      {assessment.isPoorAccuracy && (
        <div
          role="alert"
          data-testid="poor-gps-accuracy-warning"
          className={`border rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
            assessment.tier === 'low'
              ? 'bg-rose-50/90 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/80 text-rose-950 dark:text-rose-200'
              : 'bg-amber-50/90 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/80 text-amber-950 dark:text-amber-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                assessment.tier === 'low' ? 'text-rose-600' : 'text-amber-600'
              }`}
            />
            <div className="space-y-0.5">
              <div className="font-bold">
                {assessment.tier === 'low'
                  ? `Low GPS Accuracy Detected (±${assessment.formattedAccuracy}) — Coarse Network/IP Estimate`
                  : `Approximate GPS Accuracy (±${assessment.formattedAccuracy})`}
              </div>
              <p className="opacity-90">{assessment.description}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onUseMyLocation}
              disabled={locating}
              className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`}
              />
              <span>{locating ? 'Retrying GPS...' : 'Retry High-Accuracy GPS'}</span>
            </button>
            {onPinUserLocation && (
              <button
                type="button"
                onClick={() => {
                  if (viewMode === 'list') setViewMode('split');
                  setIsPinningLocation(true);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5 text-indigo-600" />
                <span>Pin Exact Spot</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* 2. GEOLOCATION ERROR / PERMISSION / REJECTED IP ESTIMATE BANNER */}
      {(locationPermission === 'denied' ||
        locationPermission === 'unavailable' ||
        locationPermission === 'timeout' ||
        Boolean(locationErrorMessage)) && (
        <div
          role="alert"
          data-testid="location-permission-banner"
          className="bg-rose-50/90 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/80 rounded-xl px-4 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-rose-950 dark:text-rose-200"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-bold">
                {locationPermission === 'denied'
                  ? 'Location Permission Denied'
                  : locationPermission === 'timeout'
                  ? 'GPS Location Timed Out'
                  : 'Precise Device GPS Location Unavailable'}
              </div>
              <p className="opacity-90">
                {locationErrorMessage ||
                  'Could not obtain a precise GPS fix from your device. Please allow location access and ensure OS Location Services are enabled, or search an area manually.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="retry-my-location-btn"
              onClick={onUseMyLocation}
              disabled={locating}
              className="px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${locating ? 'animate-spin' : ''}`}
              />
              <span>
                {locating ? 'Requesting GPS...' : 'Retry My Location'}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* 3. TOP SEARCH, HONEST GPS TELEMETRY & LIVE GOOGLE MAPS PLACES BAR */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 sm:p-5 space-y-4 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900 dark:text-white">
                EV Charging Station Discovery
              </h1>
              <span
                data-testid="location-status-badge"
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-bold ${badgeStyleClass}`}
              >
                {assessment.isReliableGps ? (
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                ) : assessment.isPoorAccuracy ? (
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                ) : (
                  <MapPin className="w-3 h-3 shrink-0" />
                )}
                <span>{assessment.badgeLabel}</span>
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Showing{' '}
              <span className="font-bold text-slate-800 dark:text-slate-200">
                {filteredStations.length}
              </span>{' '}
              stations near{' '}
              <span
                data-testid="active-location-label"
                className="font-semibold text-slate-800 dark:text-slate-200"
              >
                {userLocation.label}
              </span>{' '}
              <span
                data-testid="active-location-coords"
                className="font-mono text-xs text-slate-500 dark:text-slate-400"
              >
                ({userLocation.lat.toFixed(4)}, {userLocation.lng.toFixed(4)})
              </span>
              {assessment.formattedAccuracy && (
                <span
                  data-testid="active-location-accuracy"
                  className="font-mono text-xs text-slate-500 dark:text-slate-400"
                >
                  {' '}
                  · GPS Accuracy: ±{assessment.formattedAccuracy}
                </span>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* My Location Button (Fresh High-Accuracy GPS like Google Maps) */}
            <button
              type="button"
              data-testid="detect-gps-btn"
              onClick={onUseMyLocation}
              disabled={locating}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-[#1a73e8]/30 bg-blue-50/70 dark:bg-blue-950/40 text-[#1a73e8] dark:text-sky-300 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors cursor-pointer"
            >
              <LocateFixed
                className={`w-3.5 h-3.5 text-[#1a73e8] dark:text-sky-400 ${
                  locating ? 'animate-spin' : ''
                }`}
              />
              <span>
                {locating ? 'Locating Device GPS...' : 'My Location'}
              </span>
            </button>

            {/* Live Continuous GPS Watch Toggle */}
            {onToggleLiveTracking && (
              <button
                type="button"
                data-testid="toggle-live-gps-btn"
                onClick={onToggleLiveTracking}
                title="Enable continuous watchPosition() when moving"
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  isLiveTracking
                    ? 'bg-emerald-600 border-emerald-600 text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-emerald-500'
                }`}
              >
                <Radio
                  className={`w-3.5 h-3.5 ${
                    isLiveTracking ? 'animate-pulse' : 'text-emerald-600'
                  }`}
                />
                <span>{isLiveTracking ? 'Live GPS Watch: ON' : 'Live GPS Watch'}</span>
              </button>
            )}

            {/* Pin Manual Spot on Map Toggle */}
            {onPinUserLocation && (
              <button
                type="button"
                data-testid="pin-exact-location-btn"
                onClick={() => {
                  if (viewMode === 'list') {
                    setViewMode('split');
                  }
                  setIsPinningLocation((prev) => !prev);
                }}
                title="Manually click on the map to select your location"
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                  isPinningLocation
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-500'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>
                  {isPinningLocation ? 'Click Map to Pin...' : 'Pin Manual Spot'}
                </span>
              </button>
            )}

            {/* View Toggle */}
            <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('split')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  viewMode === 'split'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <span>Split</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  viewMode === 'list'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>List</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('map')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  viewMode === 'map'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Map</span>
              </button>
            </div>
          </div>
        </div>

        {/* Filter & Manual Location Search Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-5 relative min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={filters.searchQuery}
              onChange={(e) =>
                onChangeFilters((prev) => ({
                  ...prev,
                  searchQuery: e.target.value,
                }))
              }
              placeholder="Filter loaded stations by name, area, or connector..."
              aria-label="Filter stations"
              className="w-full pl-10 pr-4 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
            />
          </div>

          <form
            onSubmit={handleLiveSearchSubmit}
            className="lg:col-span-5 flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0"
          >
            <div className="relative flex-1 min-w-0">
              <Compass className="w-4 h-4 text-emerald-600 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                data-testid="manual-location-search-input"
                value={livePlaceAreaInput}
                onChange={(e) => setLivePlaceAreaInput(e.target.value)}
                placeholder="Manual location search (e.g. Madhapur, Bengaluru, or 17.4474, 78.3762)..."
                aria-label="Manual location or area search"
                className="w-full pl-9 pr-3 py-2 text-xs sm:text-sm rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-emerald-500"
              />
            </div>
            <button
              type="submit"
              data-testid="manual-location-search-btn"
              disabled={isFetchingLivePlaces}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white whitespace-nowrap inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {isFetchingLivePlaces ? 'Searching...' : 'Set Manual Location'}
              </span>
            </button>
          </form>

          <div className="lg:col-span-2 flex items-center justify-end min-w-0">
            <select
              aria-label="Sort stations by"
              value={filters.sortBy}
              onChange={(e) =>
                onChangeFilters((prev) => ({
                  ...prev,
                  sortBy: e.target.value as StationFilterState['sortBy'],
                }))
              }
              className="w-full px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-100"
            >
              <option value="distance">Sort: Nearest</option>
              <option value="price">Sort: Lowest Tariff</option>
              <option value="rating">Sort: Highest Rated</option>
            </select>
          </div>
        </div>

        {/* Clean Connector & Speed Filter Bar */}
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-400 mr-1">
              Connectors:
            </span>
            {ALL_CONNECTORS.map((conn) => {
              const active = filters.connectorTypes.includes(conn);
              return (
                <button
                  key={conn}
                  type="button"
                  onClick={() => toggleConnector(conn)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {conn}
                </button>
              );
            })}

            <span className="text-[11px] font-semibold text-slate-400 ml-2 mr-1">
              Speed:
            </span>
            {ALL_SPEEDS.map((spd) => {
              const active = filters.speedTypes.includes(spd);
              return (
                <button
                  key={spd}
                  type="button"
                  onClick={() => toggleSpeed(spd)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-emerald-600 border-emerald-600 text-white'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {spd}
                </button>
              );
            })}
          </div>

          {(filters.connectorTypes.length > 0 ||
            filters.speedTypes.length > 0 ||
            filters.searchQuery) && (
            <button
              type="button"
              onClick={() =>
                onChangeFilters({
                  searchQuery: '',
                  connectorTypes: [],
                  speedTypes: [],
                  onlyAvailableNow: false,
                  sortBy: 'distance',
                })
              }
              className="text-xs font-semibold text-slate-500 hover:text-emerald-600 cursor-pointer"
            >
              Clear Filters
            </button>
          )}
        </div>
      </div>

      {/* Main Content Split View: Station List + Interactive Google Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-start">
        {viewMode !== 'map' && (
          <div
            className={`${
              viewMode === 'list'
                ? 'lg:col-span-12'
                : 'lg:col-span-6 order-2 lg:order-1'
            } space-y-3 min-w-0`}
          >
            {filteredStations.length === 0 ? (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center space-y-3">
                <p className="text-base font-bold text-slate-900 dark:text-white">
                  {isFetchingLivePlaces
                    ? 'Fetching real EV charging stations near you...'
                    : 'No EV stations match your current filters.'}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Click "Locate My Device" or use the manual location search above to load real EV charging stations around your coordinates.
                </p>
              </div>
            ) : (
              <div
                className={
                  viewMode === 'list'
                    ? 'grid grid-cols-1 md:grid-cols-2 gap-4'
                    : 'space-y-3'
                }
              >
                {filteredStations.map((st) => (
                  <StationCardItem
                    key={st.id}
                    station={st}
                    isSelected={selectedMapStationId === st.id}
                    onFocusOnMap={handleSelectStationOnMap}
                    onBook={onBookStation}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* Right Column: Interactive Google Map */}
        {viewMode !== 'list' && (
          <div
            className={`${
              viewMode === 'map'
                ? 'lg:col-span-12'
                : 'lg:col-span-6 order-1 lg:order-2'
            } lg:sticky lg:top-6 min-w-0`}
          >
            <StationMap
              stations={filteredStations}
              userLocation={userLocation}
              selectedStationId={selectedMapStationId}
              onSelectStation={handleSelectStationOnMap}
              onOpenBooking={handleOpenBookingById}
              hasApiKey={hasGoogleMapsApiKey}
              isPinningLocation={isPinningLocation}
              onTogglePinningLocation={() => setIsPinningLocation((p) => !p)}
              onPinUserLocation={handlePinMapCoords}
              onUseMyLocation={onUseMyLocation}
              locating={locating}
            />
          </div>
        )}
      </div>
    </div>
  );
};
