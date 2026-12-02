export type GpsAccuracyTier = 'high' | 'good' | 'approximate' | 'low' | 'none';

export type LocationSourceType =
  | 'device_gps'
  | 'live_watch'
  | 'manual_search'
  | 'manual_pin'
  | 'default_fallback';

/**
 * Maximum acceptable accuracy radius (in metres) for a browser Geolocation result to be
 * accepted as an actual device location rather than a coarse ISP/IP regional lookup
 * (such as the ±200,000m IP fallback returned by desktop browsers without GPS/Wi-Fi positioning).
 */
export const MAX_ACCEPTABLE_GPS_ACCURACY_METERS = 1000;

export interface UserLocationState {
  lat: number;
  lng: number;
  label: string;
  accuracyMeters: number | null;
  timestamp: number | null;
  source: LocationSourceType;
  accuracyTier: GpsAccuracyTier;
  /** Incremented whenever an explicit location update occurs to force map camera sync */
  revision: number;
}

export interface GpsAccuracyAssessment {
  tier: GpsAccuracyTier;
  badgeLabel: string;
  description: string;
  isReliableGps: boolean;
  isPoorAccuracy: boolean;
  formattedAccuracy: string | null;
}

/**
 * Returns true if the browser Geolocation accuracy value indicates a coarse IP/network
 * regional estimate (> 1000m, e.g. ±200000m) rather than a real device GPS or Wi-Fi fix.
 */
export function isCoarseIpEstimate(
  accuracyMeters: number | null | undefined
): boolean {
  if (
    typeof accuracyMeters !== 'number' ||
    !Number.isFinite(accuracyMeters) ||
    accuracyMeters <= 0
  ) {
    return true;
  }
  return accuracyMeters > MAX_ACCEPTABLE_GPS_ACCURACY_METERS;
}

/**
 * Classifies GeolocationCoordinates.accuracy (in metres) into validation tiers:
 * - Under 25m: High accuracy
 * - 25m–100m: Good accuracy
 * - 100m–500m: Approximate
 * - Above 500m: Low accuracy
 */
export function classifyGpsAccuracy(
  accuracyMeters: number | null | undefined
): GpsAccuracyTier {
  if (
    typeof accuracyMeters !== 'number' ||
    !Number.isFinite(accuracyMeters) ||
    accuracyMeters <= 0
  ) {
    return 'none';
  }
  if (accuracyMeters < 25) {
    return 'high';
  }
  if (accuracyMeters <= 100) {
    return 'good';
  }
  if (accuracyMeters <= 500) {
    return 'approximate';
  }
  return 'low';
}

/**
 * Formats the actual GeolocationCoordinates.accuracy value in metres without hiding or clamping it.
 */
export function formatAccuracyMeters(
  accuracyMeters: number | null | undefined
): string | null {
  if (
    typeof accuracyMeters !== 'number' ||
    !Number.isFinite(accuracyMeters) ||
    accuracyMeters <= 0
  ) {
    return null;
  }
  if (accuracyMeters < 10) {
    return `${Math.round(accuracyMeters * 10) / 10}m`;
  }
  return `${Math.round(accuracyMeters)}m`;
}

/**
 * Evaluates a UserLocationState to produce honest UI labels, warnings, and reliability flags.
 * Never claims a location is GPS-verified if it came from IP/coarse geolocation,
 * manual search, manual map pin, or default fallback coordinates.
 */
export function assessLocationState(
  location: Pick<UserLocationState, 'source' | 'accuracyMeters'>
): GpsAccuracyAssessment {
  const isGpsSource =
    location.source === 'device_gps' || location.source === 'live_watch';
  const formattedAccuracy = isGpsSource
    ? formatAccuracyMeters(location.accuracyMeters)
    : null;

  if (location.source === 'manual_search') {
    return {
      tier: 'none',
      badgeLabel: 'Manually Selected (Search)',
      description: 'Location set via manual area search (not device GPS).',
      isReliableGps: false,
      isPoorAccuracy: false,
      formattedAccuracy: null,
    };
  }

  if (location.source === 'manual_pin') {
    return {
      tier: 'none',
      badgeLabel: 'Manually Pinned on Map',
      description: 'Location set by pinning coordinates on the map (not device GPS).',
      isReliableGps: false,
      isPoorAccuracy: false,
      formattedAccuracy: null,
    };
  }

  if (location.source === 'default_fallback') {
    return {
      tier: 'none',
      badgeLabel: 'Default Map Area (Click My Location for GPS)',
      description:
        'Showing default station catalog area. Click "My Location" to use your device GPS.',
      isReliableGps: false,
      isPoorAccuracy: false,
      formattedAccuracy: null,
    };
  }

  const tier = classifyGpsAccuracy(location.accuracyMeters);

  if (tier === 'high') {
    return {
      tier: 'high',
      badgeLabel: `High Accuracy GPS (±${formattedAccuracy})`,
      description: `Precise hardware GPS fix within ±${formattedAccuracy}.`,
      isReliableGps: true,
      isPoorAccuracy: false,
      formattedAccuracy,
    };
  }

  if (tier === 'good') {
    return {
      tier: 'good',
      badgeLabel: `Good Accuracy GPS (±${formattedAccuracy})`,
      description: `Reliable device location fix within ±${formattedAccuracy}.`,
      isReliableGps: true,
      isPoorAccuracy: false,
      formattedAccuracy,
    };
  }

  if (tier === 'approximate') {
    return {
      tier: 'approximate',
      badgeLabel: `Approximate Device Location (±${formattedAccuracy})`,
      description: `Moderate accuracy (±${formattedAccuracy}). You can retry My Location or pin your exact spot on the map.`,
      isReliableGps: false,
      isPoorAccuracy: true,
      formattedAccuracy,
    };
  }

  return {
    tier: 'low',
    badgeLabel: `Low Accuracy (±${formattedAccuracy || 'Unknown'}) — Not Precise GPS`,
    description: `Coarse location accuracy (±${
      formattedAccuracy || '500m+'
    }). Retry My Location on a GPS-enabled device, search your area, or pin your exact location on the map.`,
    isReliableGps: false,
    isPoorAccuracy: true,
    formattedAccuracy,
  };
}

/**
 * Maps browser GeolocationPositionError codes to actionable user messages.
 */
export function formatGeolocationError(err: {
  code?: number;
  message?: string;
}): {
  status: 'denied' | 'unavailable' | 'timeout';
  userMessage: string;
} {
  // 1 = PERMISSION_DENIED, 2 = POSITION_UNAVAILABLE, 3 = TIMEOUT
  if (err.code === 1) {
    return {
      status: 'denied',
      userMessage:
        'Location permission denied. Please allow location access in your browser settings and click Retry, or search an area manually.',
    };
  }
  if (err.code === 2) {
    return {
      status: 'unavailable',
      userMessage:
        'Precise device GPS location is unavailable. Please ensure OS Location Services / GPS are turned on and click Retry.',
    };
  }
  return {
    status: 'timeout',
    userMessage:
      'High-accuracy GPS timed out after 20 seconds. Please move to an area with a clearer GPS/Wi-Fi signal and click Retry.',
  };
}

/**
 * Formats a clear error message when the browser returns a coarse IP-based location (>1000m)
 * so that IP estimates are rejected and never substituted as current device location.
 */
export function formatRejectedIpEstimateError(accuracyMeters: number): string {
  const formatted = formatAccuracyMeters(accuracyMeters) || `${Math.round(accuracyMeters)}m`;
  return `Precise device location is unavailable: your browser returned a coarse IP/network estimate (±${formatted} accuracy) instead of device GPS. IP coordinates were ignored. Turn on OS Location Services / Wi-Fi positioning or use a GPS-enabled device and click Retry.`;
}

/**
 * Parses a manual search string to check if the user entered raw "lat, lng" coordinates.
 */
export function parseManualCoordinateInput(
  input: string
): { lat: number; lng: number } | null {
  const match = input
    .trim()
    .match(/^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }
  return { lat, lng };
}
