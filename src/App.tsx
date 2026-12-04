/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { APIProvider } from '@vis.gl/react-google-maps';
import { Loader2, Zap } from 'lucide-react';
import { AuthModal } from './components/AuthModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppView, Navbar } from './components/Navbar';
import { SupportChatbot } from './components/SupportChatbot';
import { AdminPage } from './pages/AdminPage';
import { BookingFlowModal } from './pages/BookingFlowModal';
import { DiscoverPage, LocationPermissionStatus } from './pages/DiscoverPage';
import { DriverDashboardPage } from './pages/DriverDashboardPage';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { authService } from './services/authService';
import { bookingService } from './services/bookingService';
import {
  reverseGeocodeCoordinates,
  searchRealEvStationsFromGooglePlaces,
} from './services/googlePlacesService';
import { stationService } from './services/stationService';
import {
  Booking,
  OccupiedSlot,
  Station,
  StationFilterState,
  UserProfile,
} from './types';
import {
  AppRoutePath,
  normalizeRoutePath,
  resolveRouteGuard,
} from './utils/authValidation';
import { calculateDistanceKm } from './utils/calculations';
import {
  classifyGpsAccuracy,
  formatAccuracyMeters,
  formatGeolocationError,
  formatRejectedIpEstimateError,
  isCoarseIpEstimate,
  parseManualCoordinateInput,
  UserLocationState,
} from './utils/gpsLocation';

const GOOGLE_MAPS_API_KEY = String(
  import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
).trim();

const HAS_GOOGLE_MAPS_API_KEY =
  GOOGLE_MAPS_API_KEY.length > 10 &&
  GOOGLE_MAPS_API_KEY !== 'YOUR_GOOGLE_MAPS_API_KEY';

const DEFAULT_FALLBACK_COORDS = {
  lat: 17.4474,
  lng: 78.3762,
  label: 'HITEC City, Hyderabad',
};

const MapsProviderWrapper: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  if (!HAS_GOOGLE_MAPS_API_KEY) {
    return <>{children}</>;
  }
  return (
    <APIProvider apiKey={GOOGLE_MAPS_API_KEY} language="en" region="IN">
      {children}
    </APIProvider>
  );
};

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const saved = localStorage.getItem('chargespot_theme');
  if (saved === 'dark' || saved === 'light') {
    return saved;
  }
  if (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  ) {
    return 'dark';
  }
  return 'light';
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);

  const [currentRoute, setCurrentRoute] = useState<AppRoutePath>(() =>
    typeof window !== 'undefined'
      ? normalizeRoutePath(window.location.pathname)
      : '/'
  );

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [isAuthReady, setIsAuthReady] = useState(false);

  // Firestore & Live Google Places stations
  const [firestoreStations, setFirestoreStations] = useState<Station[]>([]);
  const [livePlacesStations, setLivePlacesStations] = useState<Station[]>([]);
  const [isFetchingLivePlaces, setIsFetchingLivePlaces] = useState(false);
  const hasAutoInitializedRef = useRef(false);

  // Firestore bookings & non-PII occupied slots
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [occupiedSlots, setOccupiedSlots] = useState<OccupiedSlot[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);

  // Modal & Sidebar states
  const [bookingModalStation, setBookingModalStation] =
    useState<Station | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);

  // One shared location state for Map Camera, Blue GPS Dot + Accuracy Circle, Station Search, and Distance Calculations
  const [userLocation, setUserLocation] = useState<UserLocationState>({
    lat: DEFAULT_FALLBACK_COORDS.lat,
    lng: DEFAULT_FALLBACK_COORDS.lng,
    label: DEFAULT_FALLBACK_COORDS.label,
    accuracyMeters: null,
    timestamp: null,
    source: 'default_fallback',
    accuracyTier: 'none',
    revision: 0,
  });

  const [locating, setLocating] = useState(false);
  const [isLiveTracking, setIsLiveTracking] = useState(false);
  const watchIdRef = useRef<number | null>(null);
  const lastFetchedCoordsRef = useRef<{ lat: number; lng: number } | null>(
    null
  );
  const [locationPermission, setLocationPermission] =
    useState<LocationPermissionStatus>('prompt');
  const [locationErrorMessage, setLocationErrorMessage] = useState<
    string | null
  >(null);

  // Filter state
  const [filters, setFilters] = useState<StationFilterState>({
    searchQuery: '',
    connectorTypes: [],
    speedTypes: [],
    onlyAvailableNow: false,
    sortBy: 'distance',
  });

  // Toast & Quota state
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const navigateToRoute = useCallback(
    (route: AppRoutePath, replace = false) => {
      if (typeof window !== 'undefined') {
        if (replace) {
          window.history.replaceState({}, '', route);
        } else if (window.location.pathname !== route) {
          window.history.pushState({}, '', route);
        }
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      setCurrentRoute(route);
    },
    []
  );

  // Listen to browser Back/Forward navigation
  useEffect(() => {
    const onPopState = () => {
      setCurrentRoute(normalizeRoutePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Support ?autostart=1 for automated jump to discovery view
  useEffect(() => {
    if (
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1' &&
      currentRoute === '/'
    ) {
      setCurrentRoute('/discover');
    }
  }, [currentRoute]);

  useEffect(() => {
    const handleQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handleQuotaExceeded);
    return () =>
      window.removeEventListener('gmp-quota-exceeded', handleQuotaExceeded);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('chargespot_theme', theme);
  }, [theme]);

  // 1. Subscribe to Firebase Authentication
  useEffect(() => {
    const unsub = authService.subscribeToAuth((user, ready) => {
      setCurrentUser(user);
      setIsAuthReady(ready);
    });
    return () => unsub();
  }, []);

  // Enforce route protection rules once Firebase Auth is ready
  useEffect(() => {
    if (!isAuthReady) return;
    const isAutostart =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('autostart') === '1';
    if (isAutostart) return;

    const guard = resolveRouteGuard({
      route: currentRoute,
      isAuthenticated: Boolean(currentUser),
      isAdmin: currentUser?.role === 'admin',
    });

    if (!guard.allowed && guard.redirectTo) {
      navigateToRoute(guard.redirectTo, true);
    }
  }, [isAuthReady, currentRoute, currentUser, navigateToRoute]);

  // 2. Subscribe to Firestore Stations & Occupied Slots
  useEffect(() => {
    if (!isAuthReady) return;
    const unsubStations = stationService.subscribeToStations(
      currentUser,
      (list) => {
        setFirestoreStations(list);
      }
    );
    const unsubSlots = bookingService.subscribeToOccupiedSlots((slots) => {
      setOccupiedSlots(slots);
    });
    return () => {
      unsubStations();
      unsubSlots();
    };
  }, [isAuthReady, currentUser]);

  // 3. Subscribe to Bookings & Users when signed in
  useEffect(() => {
    if (!isAuthReady || !currentUser) {
      setBookings([]);
      setUsers([]);
      return;
    }
    const unsubBookings = bookingService.subscribeToBookings(
      currentUser,
      (list) => {
        setBookings(list);
      }
    );
    const unsubUsers = authService.subscribeToAllUsers(currentUser, (list) => {
      setUsers(list);
    });
    return () => {
      unsubBookings();
      unsubUsers();
    };
  }, [isAuthReady, currentUser]);

  // 4. Fetch live EV charging stations from Google Maps Places API (or verified real station fallback)
  const handleFetchLiveGooglePlaces = useCallback(
    async (
      areaQuery: string,
      coordsOverride?: { lat: number; lng: number },
      silent = false
    ) => {
      setIsFetchingLivePlaces(true);
      const parsedManualCoords = !coordsOverride
        ? parseManualCoordinateInput(areaQuery)
        : null;

      const centerCoords =
        coordsOverride ||
        parsedManualCoords || {
          lat: userLocation.lat,
          lng: userLocation.lng,
        };

      try {
        if (parsedManualCoords) {
          setUserLocation((prev) => ({
            lat: parsedManualCoords.lat,
            lng: parsedManualCoords.lng,
            label: `Manual Coordinates (${parsedManualCoords.lat.toFixed(
              4
            )}, ${parsedManualCoords.lng.toFixed(4)})`,
            accuracyMeters: null,
            timestamp: Date.now(),
            source: 'manual_search',
            accuracyTier: 'none',
            revision: prev.revision + 1,
          }));
          reverseGeocodeCoordinates(
            parsedManualCoords.lat,
            parsedManualCoords.lng
          )
            .then((resolvedLabel) => {
              setUserLocation((curr) =>
                curr.source === 'manual_search'
                  ? { ...curr, label: resolvedLabel }
                  : curr
              );
            })
            .catch(() => {});
        }

        const places = await searchRealEvStationsFromGooglePlaces({
          queryText: parsedManualCoords
            ? 'EV charging station near me'
            : areaQuery,
          center: centerCoords,
          maxResultCount: 12,
        });
        setLivePlacesStations(places);

        if (places.length > 0) {
          if (!coordsOverride && !parsedManualCoords) {
            setUserLocation((prev) => ({
              lat: places[0].lat,
              lng: places[0].lng,
              label: areaQuery.trim(),
              accuracyMeters: null,
              timestamp: Date.now(),
              source: 'manual_search',
              accuracyTier: 'none',
              revision: prev.revision + 1,
            }));
          }
          if (!silent) {
            showToast(
              `Loaded ${places.length} EV charging stations near ${
                parsedManualCoords ? 'selected coordinates' : areaQuery
              }.`
            );
          }
        } else if (!silent) {
          showToast(`No EV stations found for "${areaQuery}".`);
        }
      } catch (err) {
        console.warn('Live Places fetch info:', err);
      } finally {
        setIsFetchingLivePlaces(false);
      }
    },
    [userLocation.lat, userLocation.lng, showToast]
  );

  // 5. Apply a verified device GPS fix or a manual map pin to the single shared userLocation state
  const applyLocationUpdate = useCallback(
    async (params: {
      lat: number;
      lng: number;
      accuracyMeters: number | null;
      timestamp: number;
      source: 'device_gps' | 'live_watch' | 'manual_pin';
      silent?: boolean;
      forceRefreshPlaces?: boolean;
    }) => {
      const {
        lat,
        lng,
        accuracyMeters,
        timestamp,
        source,
        silent = false,
        forceRefreshPlaces = false,
      } = params;

      const isGpsSource = source === 'device_gps' || source === 'live_watch';
      const accuracyTier = isGpsSource
        ? classifyGpsAccuracy(accuracyMeters)
        : 'none';

      if (isGpsSource) {
        setLocationPermission('granted');
        setLocationErrorMessage(null);
      }

      setUserLocation((prev) => ({
        lat,
        lng,
        label:
          source === 'manual_pin'
            ? `Pinned Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`
            : prev.source === 'device_gps' || prev.source === 'live_watch'
            ? prev.label
            : `My Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
        accuracyMeters: isGpsSource ? accuracyMeters : null,
        timestamp,
        source,
        accuracyTier,
        revision: prev.revision + 1,
      }));

      reverseGeocodeCoordinates(lat, lng)
        .then((areaLabel) => {
          setUserLocation((curr) => {
            if (
              Math.abs(curr.lat - lat) < 0.0008 &&
              Math.abs(curr.lng - lng) < 0.0008
            ) {
              return { ...curr, label: areaLabel };
            }
            return curr;
          });
        })
        .catch(() => {});

      const last = lastFetchedCoordsRef.current;
      const movedKm = last
        ? calculateDistanceKm(last.lat, last.lng, lat, lng)
        : 999;

      if (forceRefreshPlaces || !last || movedKm >= 0.25) {
        lastFetchedCoordsRef.current = { lat, lng };
        await handleFetchLiveGooglePlaces(
          'EV charging station near me',
          { lat, lng },
          silent
        );
      }
    },
    [handleFetchLiveGooglePlaces]
  );

  // 6. Google Maps-style "My Location" button handler using navigator.geolocation.getCurrentPosition({ enableHighAccuracy: true, maximumAge: 0, timeout: 20000 })
  // Rejects coarse IP/network location estimates (>1000m) instead of substituting IP coordinates as the current device location.
  const requestDeviceLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setLocationPermission('unsupported');
      const msg = 'Geolocation API is not supported by your browser.';
      setLocationErrorMessage(msg);
      showToast(msg);
      return;
    }

    setLocating(true);
    setLocationErrorMessage(null);

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const rawAccuracy = pos.coords.accuracy;

        // Requirement 1 & 7: Remove IP/network-based location as the current device location.
        // Never silently substitute IP coordinates when precise location is unavailable.
        if (isCoarseIpEstimate(rawAccuracy)) {
          const errMsg = formatRejectedIpEstimateError(rawAccuracy);
          setLocationPermission('unavailable');
          setLocationErrorMessage(errMsg);
          showToast(
            `Precise GPS unavailable (browser returned ±${Math.round(
              rawAccuracy
            )}m IP estimate). Click Retry or search manually.`
          );
          return;
        }

        const timestamp =
          typeof pos.timestamp === 'number' ? pos.timestamp : Date.now();
        const formattedAcc = formatAccuracyMeters(rawAccuracy);

        showToast(
          `My Location locked (±${formattedAcc}). Map and nearby stations updated.`
        );

        void applyLocationUpdate({
          lat,
          lng,
          accuracyMeters: rawAccuracy,
          timestamp,
          source: 'device_gps',
          silent: true,
          forceRefreshPlaces: true,
        });
      },
      (err) => {
        setLocating(false);
        const mappedErr = formatGeolocationError(err);
        setLocationPermission(mappedErr.status);
        setLocationErrorMessage(mappedErr.userMessage);
        showToast(mappedErr.userMessage);
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 20000,
      }
    );
  }, [applyLocationUpdate, showToast]);

  // 7. Live GPS Watch via navigator.geolocation.watchPosition() ONLY when user enables it. Stop tracking when disabled.
  const toggleLiveTracking = useCallback(() => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      showToast('Live GPS Watch is not supported by your browser.');
      return;
    }

    if (isLiveTracking) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
      setIsLiveTracking(false);
      showToast('Live GPS Watch stopped.');
      return;
    }

    setIsLiveTracking(true);
    setLocationErrorMessage(null);
    showToast('Live GPS Watch started — tracking device movement.');

    const id = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const rawAccuracy = pos.coords.accuracy;

        // Reject coarse IP estimates during watchPosition as well
        if (isCoarseIpEstimate(rawAccuracy)) {
          const errMsg = formatRejectedIpEstimateError(rawAccuracy);
          setLocationPermission('unavailable');
          setLocationErrorMessage(errMsg);
          return;
        }

        const timestamp =
          typeof pos.timestamp === 'number' ? pos.timestamp : Date.now();

        void applyLocationUpdate({
          lat,
          lng,
          accuracyMeters: rawAccuracy,
          timestamp,
          source: 'live_watch',
          silent: true,
          forceRefreshPlaces: false,
        });
      },
      (err) => {
        const mappedErr = formatGeolocationError(err);
        setLocationPermission(mappedErr.status);
        setLocationErrorMessage(mappedErr.userMessage);
        if (err.code === 1) {
          if (watchIdRef.current !== null) {
            navigator.geolocation.clearWatch(watchIdRef.current);
            watchIdRef.current = null;
          }
          setIsLiveTracking(false);
          showToast(mappedErr.userMessage);
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 20000,
      }
    );
    watchIdRef.current = id;
  }, [applyLocationUpdate, isLiveTracking, showToast]);

  // Clear watchPosition on unmount
  useEffect(() => {
    return () => {
      if (
        watchIdRef.current !== null &&
        typeof navigator !== 'undefined' &&
        navigator.geolocation
      ) {
        navigator.geolocation.clearWatch(watchIdRef.current);
        watchIdRef.current = null;
      }
    };
  }, []);

  // 8. Manual Map Pin handler (Explicitly labeled as 'manual_pin', never 'device_gps')
  const handlePinUserLocation = useCallback(
    (coords: { lat: number; lng: number }) => {
      showToast(
        `Manual location pinned at (${coords.lat.toFixed(
          4
        )}, ${coords.lng.toFixed(4)}). Updating nearby stations.`
      );
      void applyLocationUpdate({
        lat: coords.lat,
        lng: coords.lng,
        accuracyMeters: null,
        timestamp: Date.now(),
        source: 'manual_pin',
        silent: true,
        forceRefreshPlaces: true,
      });
    },
    [applyLocationUpdate, showToast]
  );

  // Load initial verified station catalog around default map area on startup without auto-substituting IP coordinates
  useEffect(() => {
    if (!isAuthReady || hasAutoInitializedRef.current) return;
    hasAutoInitializedRef.current = true;

    void handleFetchLiveGooglePlaces(
      DEFAULT_FALLBACK_COORDS.label,
      {
        lat: DEFAULT_FALLBACK_COORDS.lat,
        lng: DEFAULT_FALLBACK_COORDS.lng,
      },
      true
    );
  }, [isAuthReady, handleFetchLiveGooglePlaces]);

  // Merge Firestore stations with any live Google Places / verified fallback stations
  const combinedStations: Station[] = React.useMemo(() => {
    const mapById = new Map<string, Station>();
    for (const fsStation of firestoreStations) {
      mapById.set(fsStation.id, fsStation);
    }
    for (const lpStation of livePlacesStations) {
      if (!mapById.has(lpStation.id)) {
        mapById.set(lpStation.id, lpStation);
      }
    }
    return Array.from(mapById.values());
  }, [firestoreStations, livePlacesStations]);

  const handleSignInWithGoogle = async () => {
    const profile = await authService.signInWithGoogle();
    showToast(
      `Signed in as ${profile.displayName} (${profile.role.toUpperCase()}).`
    );
    navigateToRoute('/discover');
  };

  const handleSignInWithEmail = async (
    email: string,
    password: string,
    rememberMe: boolean
  ) => {
    const profile = await authService.signInWithEmail(
      email,
      password,
      rememberMe
    );
    showToast(`Welcome back, ${profile.displayName}!`);
    navigateToRoute('/discover');
  };

  const handleRegisterWithEmail = async (
    fullName: string,
    email: string,
    password: string
  ) => {
    const profile = await authService.registerWithEmail(
      fullName,
      email,
      password
    );
    showToast(
      `Account created! Welcome email sent to ${profile.email}.`
    );
    navigateToRoute('/discover');
  };

  const handleSendPasswordReset = async (email: string) => {
    await authService.sendPasswordReset(email);
    showToast(`Password reset email sent to ${email}.`);
  };

  const handleLogout = async () => {
    await authService.logout();
    setIsAuthModalOpen(false);
    navigateToRoute('/');
    showToast('Signed out of ChargeSpot.');
  };

  const activeView: AppView =
    currentRoute === '/bookings'
      ? 'my-bookings'
      : currentRoute === '/admin'
      ? 'admin'
      : 'discover';

  const handleSelectWorkspaceView = (view: AppView) => {
    if (view === 'discover') navigateToRoute('/discover');
    else if (view === 'my-bookings') navigateToRoute('/bookings');
    else if (view === 'admin') navigateToRoute('/admin');
  };

  // Rule 7: Show a professional loading screen while Firebase checks authentication
  if (!isAuthReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 p-6">
        <div className="flex flex-col items-center gap-4 text-center">
          <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
            <Zap className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-2 text-sm font-bold text-slate-800 dark:text-slate-200">
            <Loader2 className="w-4 h-4 animate-spin text-emerald-600" />
            <span>Verifying ChargeSpot session...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <ErrorBoundary>
      <MapsProviderWrapper>
        {/* Toast Notification (Global across all routes) */}
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-16 md:bottom-6 right-4 z-50 max-w-sm bg-slate-900 dark:bg-emerald-600 text-white px-4 py-3 rounded-xl shadow-lg border border-slate-700 dark:border-emerald-500 text-xs font-semibold flex items-center justify-between gap-3"
          >
            <span>{toastMessage}</span>
            <button
              type="button"
              onClick={() => setToastMessage(null)}
              className="text-slate-300 hover:text-white text-xs cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* PUBLIC ROUTES: /, /login, /register, /forgot-password */}
        {currentRoute === '/' ? (
          <LandingPage
            currentUser={currentUser}
            theme={theme}
            onToggleTheme={toggleTheme}
            onNavigateRoute={navigateToRoute}
          />
        ) : currentRoute === '/login' ? (
          <LoginPage
            theme={theme}
            onToggleTheme={toggleTheme}
            onNavigateRoute={navigateToRoute}
            onLoginWithEmail={handleSignInWithEmail}
            onLoginWithGoogle={handleSignInWithGoogle}
          />
        ) : currentRoute === '/register' ? (
          <RegisterPage
            theme={theme}
            onToggleTheme={toggleTheme}
            onNavigateRoute={navigateToRoute}
            onRegisterWithEmail={handleRegisterWithEmail}
            onRegisterWithGoogle={handleSignInWithGoogle}
          />
        ) : currentRoute === '/forgot-password' ? (
          <ForgotPasswordPage
            theme={theme}
            onToggleTheme={toggleTheme}
            onNavigateRoute={navigateToRoute}
            onSendPasswordReset={handleSendPasswordReset}
          />
        ) : (
          /* PROTECTED APPLICATION ROUTES (/discover, /bookings, /admin) */
          <div
            id="top"
            className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          >
            {gmpQuotaExceeded && (
              <div
                className={`${
                  isSidebarOpen ? 'md:ml-64' : 'md:ml-0'
                } bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm transition-all duration-200`}
              >
                <span>
                  Google Maps Platform quota reached. If you are the app owner,
                  visit{' '}
                  <a
                    href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline font-semibold text-amber-950 hover:text-amber-800"
                  >
                    maps developer site
                  </a>{' '}
                  for instructions to update your account.
                </span>
              </div>
            )}

            <Navbar
              activeView={activeView}
              onNavigate={handleSelectWorkspaceView}
              onNavigateRoute={navigateToRoute}
              currentUser={currentUser}
              onOpenAuth={() => setIsAuthModalOpen(true)}
              onLogout={handleLogout}
              theme={theme}
              onToggleTheme={toggleTheme}
              isSidebarOpen={isSidebarOpen}
              onToggleSidebar={() => setIsSidebarOpen((prev) => !prev)}
            />

            <div
              className={`flex-1 flex flex-col min-w-0 transition-all duration-200 ${
                isSidebarOpen ? 'md:pl-64' : 'md:pl-0'
              }`}
            >
              {/* Main Workspace Content */}
              <main className="flex-1">
                {activeView === 'discover' && (
                  <DiscoverPage
                    stations={combinedStations}
                    filters={filters}
                    onChangeFilters={setFilters}
                    userLocation={userLocation}
                    locationPermission={locationPermission}
                    locationErrorMessage={locationErrorMessage}
                    onUseMyLocation={requestDeviceLocation}
                    locating={locating}
                    isLiveTracking={isLiveTracking}
                    onToggleLiveTracking={toggleLiveTracking}
                    onPinUserLocation={handlePinUserLocation}
                    isFetchingLivePlaces={isFetchingLivePlaces}
                    onFetchLiveGooglePlaces={handleFetchLiveGooglePlaces}
                    currentUser={currentUser}
                    onBookStation={(station) => setBookingModalStation(station)}
                    hasGoogleMapsApiKey={HAS_GOOGLE_MAPS_API_KEY}
                  />
                )}

                {activeView === 'my-bookings' && (
                  <DriverDashboardPage
                    currentUser={currentUser}
                    bookings={bookings}
                    onSignIn={async () => navigateToRoute('/login')}
                    onCancelBooking={async (bookingId) => {
                      await bookingService.cancelBooking(bookingId);
                      showToast(`Booking ${bookingId} cancelled.`);
                    }}
                    onGoToDiscover={() => navigateToRoute('/discover')}
                    onNotify={showToast}
                  />
                )}

                {activeView === 'admin' && (
                  <AdminPage
                    currentUser={currentUser}
                    firestoreStations={firestoreStations}
                    users={users}
                    bookings={bookings}
                    onImportOrSaveStation={async (st) => {
                      const saved = await stationService.importOrSaveStation(st);
                      return saved;
                    }}
                    onToggleStationApproval={async (st, approved) => {
                      await stationService.setStationApproval(st, approved);
                      showToast(
                        `${st.name} ${
                          approved ? 'published to map' : 'hidden from map'
                        }.`
                      );
                    }}
                    onDeleteStation={async (stationId) => {
                      await stationService.deleteStation(stationId);
                      showToast('Station removed from Firestore catalog.');
                    }}
                    onUpdateUserRole={async (uid, newRole) => {
                      await authService.updateUserRole(uid, newRole);
                      showToast(
                        `Updated user role to ${newRole.toUpperCase()}.`
                      );
                    }}
                    onCancelBooking={async (bookingId) => {
                      await bookingService.cancelBooking(bookingId);
                      showToast(`Booking ${bookingId} cancelled by admin.`);
                    }}
                    onNotify={showToast}
                  />
                )}
              </main>

              {/* Concise Workspace Footer */}
              <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 py-5 px-4 sm:px-8 mb-14 md:mb-0">
                <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
                  <div>
                    <span className="font-bold text-slate-900 dark:text-white">
                      ChargeSpot
                    </span>{' '}
                    · EV Charging Station Discovery & Slot Reservation
                  </div>
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => navigateToRoute('/')}
                      className="hover:text-emerald-600 cursor-pointer"
                    >
                      Public Home
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToRoute('/discover')}
                      className="hover:text-emerald-600 cursor-pointer"
                    >
                      Find Chargers
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateToRoute('/bookings')}
                      className="hover:text-emerald-600 cursor-pointer"
                    >
                      My Bookings
                    </button>
                    {currentUser?.role === 'admin' && (
                      <button
                        type="button"
                        onClick={() => navigateToRoute('/admin')}
                        className="hover:text-emerald-600 cursor-pointer"
                      >
                        Admin Panel
                      </button>
                    )}
                  </div>
                </div>
              </footer>
            </div>

            {/* Streamlined Slot Booking & QR Check-In Modal */}
            <BookingFlowModal
              isOpen={Boolean(bookingModalStation)}
              onClose={() => setBookingModalStation(null)}
              station={bookingModalStation}
              currentUser={currentUser}
              occupiedSlots={occupiedSlots}
              onSignInRequired={async () => {
                setBookingModalStation(null);
                navigateToRoute('/login');
              }}
              onAdminImportStation={async (st) => {
                const saved = await stationService.importOrSaveStation(st);
                setBookingModalStation(saved);
                return saved;
              }}
              onConfirmBooking={async (params) => {
                if (!currentUser) {
                  return { error: 'Please sign in first.' };
                }
                const res = await bookingService.createBooking({
                  user: currentUser,
                  station: params.station,
                  chargerId: params.chargerId,
                  chargerName: params.chargerName,
                  connectorType: params.connectorType,
                  powerKw: params.powerKw,
                  pricePerKwh: params.pricePerKwh,
                  date: params.date,
                  startTime: params.startTime,
                  durationMinutes: params.durationMinutes,
                  totalAmount: params.totalAmount,
                  occupiedSlots,
                });
                if (res.booking) {
                  showToast(
                    `Slot reserved! Booking ID: ${res.booking.id} · Copy of QR Pass sent to ${currentUser.email}.`
                  );
                }
                return res;
              }}
              onGoToMyBookings={() => {
                navigateToRoute('/bookings');
              }}
              onNotify={showToast}
            />

            {/* Account & Security Modal */}
            <AuthModal
              isOpen={isAuthModalOpen}
              onClose={() => setIsAuthModalOpen(false)}
              currentUser={currentUser}
              onSignInWithGoogle={handleSignInWithGoogle}
              onLogout={handleLogout}
              theme={theme}
              onToggleTheme={toggleTheme}
            />
          </div>
        )}

        {/* Global ChargeSpot Support & Platform Guide Assistant */}
        <SupportChatbot
          currentRoute={currentRoute}
          activeLocationLabel={userLocation.label}
          locationSource={userLocation.source}
          nearbyStationCount={combinedStations.length}
          isAuthenticated={Boolean(currentUser)}
          userRole={currentUser?.role}
        />
      </MapsProviderWrapper>
    </ErrorBoundary>
  );
}
