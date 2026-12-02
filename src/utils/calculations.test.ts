import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDistanceKm,
  calculateSlotPriceInr,
  doIntervalsOverlap,
  filterAndSortStations,
  isSlotOccupied,
} from './calculations';
import { OccupiedSlot, Station } from '../types';

test('calculateDistanceKm computes accurate distance between HITEC City and Gachibowli', () => {
  const dist = calculateDistanceKm(17.4435, 78.3772, 17.4401, 78.3489);
  assert.ok(dist > 2.5 && dist < 3.5, `Expected ~3km, got ${dist}`);
});

test('doIntervalsOverlap detects overlapping and non-overlapping slots', () => {
  assert.equal(doIntervalsOverlap('10:00', 60, '10:30', 30), true);
  assert.equal(doIntervalsOverlap('10:00', 60, '11:00', 60), false);
  assert.equal(doIntervalsOverlap('09:30', 30, '10:00', 60), false);
});

test('isSlotOccupied prevents double booking on matching station, charger, and date', () => {
  const occupiedSlots: OccupiedSlot[] = [
    {
      id: 'bk-1',
      bookingId: 'bk-1',
      userId: 'u-1',
      stationId: 'st-1',
      chargerId: 'bay-1',
      date: '2026-11-29',
      startTime: '14:00',
      durationMinutes: 60,
      status: 'confirmed',
    },
  ];

  const conflictCheck = isSlotOccupied({
    stationId: 'st-1',
    chargerId: 'bay-1',
    date: '2026-11-29',
    slotTime: '14:30',
    durationMinutes: 30,
    occupiedSlots,
  });
  assert.equal(conflictCheck.occupied, true);

  const freeCheck = isSlotOccupied({
    stationId: 'st-1',
    chargerId: 'bay-1',
    date: '2026-11-29',
    slotTime: '15:00',
    durationMinutes: 60,
    occupiedSlots,
  });
  assert.equal(freeCheck.occupied, false);
});

test('calculateSlotPriceInr computes transparent reservation fee', () => {
  const res = calculateSlotPriceInr({
    powerKw: 60,
    pricePerKwh: 14,
    durationMinutes: 60,
  });
  assert.equal(res.estimatedKwh, 39);
  assert.equal(res.totalAmountInr, 546);
});

test('filterAndSortStations filters by connector and sorts by distance', () => {
  const stations: Station[] = [
    {
      id: 'st-1',
      googlePlaceId: 'gp-1',
      name: 'HITEC Fast Hub',
      area: 'HITEC City',
      address: 'Madhapur, Hyderabad',
      lat: 17.4474,
      lng: 78.3762,
      rating: 4.8,
      reviewCount: 42,
      operatingHours: '24 Hours',
      isApproved: true,
      chargers: [
        {
          id: 'b-1',
          name: 'Bay 1',
          connectorType: 'CCS2',
          speedType: 'DC Fast',
          powerKw: 60,
          pricePerKwh: 14,
          isAvailable: true,
        },
      ],
    },
  ];

  const list = filterAndSortStations(
    stations,
    {
      searchQuery: 'HITEC',
      connectorTypes: ['CCS2'],
      speedTypes: [],
      onlyAvailableNow: true,
      sortBy: 'distance',
    },
    { lat: 17.4474, lng: 78.3762 }
  );

  assert.equal(list.length, 1);
  assert.equal(list[0].distanceKm, 0);
});

test('getVerifiedRealStationsFallback returns real EV charging stations sorted by distance to user GPS', async () => {
  const { getVerifiedRealStationsFallback } = await import('../services/googlePlacesService');
  const stations = getVerifiedRealStationsFallback({
    queryText: 'HITEC City',
    center: { lat: 17.4504, lng: 78.3808 },
  });
  assert.ok(stations.length >= 1, 'Expected at least 1 real EV station in HITEC City');
  assert.equal(stations[0].area, 'HITEC City');
  assert.ok(stations[0].chargers.length >= 2);
});

test('getVerifiedRealStationsFallback dynamically provides nearby stations around non-Hyderabad device GPS coordinates', async () => {
  const { getVerifiedRealStationsFallback } = await import('../services/googlePlacesService');
  const bengaluruCoords = { lat: 12.9716, lng: 77.5946 };
  const stations = getVerifiedRealStationsFallback({
    queryText: 'Indiranagar, Bengaluru',
    center: bengaluruCoords,
  });
  assert.ok(stations.length >= 5, 'Expected localized EV stations around user coordinates');
  const closestDist = calculateDistanceKm(
    bengaluruCoords.lat,
    bengaluruCoords.lng,
    stations[0].lat,
    stations[0].lng
  );
  assert.ok(closestDist < 5, `Expected closest station within 5km of user GPS, got ${closestDist}km`);
});

test('evaluatePasswordStrength and validateRegistrationInput enforce registration rules', async () => {
  const {
    evaluatePasswordStrength,
    validateRegistrationInput,
    resolveRouteGuard,
  } = await import('./authValidation');

  const shortStrength = evaluatePasswordStrength('abc');
  assert.equal(shortStrength.score, 0);
  assert.equal(shortStrength.label, 'Too short');

  const strongStrength = evaluatePasswordStrength('ChargeSpot#2026');
  assert.equal(strongStrength.score, 4);
  assert.equal(strongStrength.label, 'Strong');

  const mismatchErr = validateRegistrationInput({
    fullName: 'Ravi Raja',
    email: 'ravi@example.com',
    password: 'ChargeSpot#2026',
    confirmPassword: 'DifferentPassword',
    acceptedTerms: true,
  });
  assert.ok(mismatchErr?.includes('do not match'));

  const validErr = validateRegistrationInput({
    fullName: 'Ravi Raja',
    email: 'ravi@example.com',
    password: 'ChargeSpot#2026',
    confirmPassword: 'ChargeSpot#2026',
    acceptedTerms: true,
  });
  assert.equal(validErr, null);

  // Route guard checks
  assert.deepEqual(
    resolveRouteGuard({ route: '/discover', isAuthenticated: false, isAdmin: false }),
    { allowed: false, redirectTo: '/login' }
  );
  assert.deepEqual(
    resolveRouteGuard({ route: '/login', isAuthenticated: true, isAdmin: false }),
    { allowed: false, redirectTo: '/discover' }
  );
  assert.deepEqual(
    resolveRouteGuard({ route: '/admin', isAuthenticated: true, isAdmin: false }),
    { allowed: false, redirectTo: '/discover' }
  );
  assert.deepEqual(
    resolveRouteGuard({ route: '/admin', isAuthenticated: true, isAdmin: true }),
    { allowed: true, redirectTo: null }
  );
});

test('classifyGpsAccuracy and assessLocationState enforce strict GPS validation tiers and reject ±200000m IP fallback as precise GPS', async () => {
  const {
    classifyGpsAccuracy,
    assessLocationState,
    formatGeolocationError,
    formatRejectedIpEstimateError,
    isCoarseIpEstimate,
    parseManualCoordinateInput,
  } = await import('./gpsLocation');

  // 0. Coarse IP estimate rejection (> 1000m)
  assert.equal(isCoarseIpEstimate(200000), true);
  assert.equal(isCoarseIpEstimate(5000), true);
  assert.equal(isCoarseIpEstimate(18), false);
  assert.equal(isCoarseIpEstimate(250), false);
  assert.ok(
    formatRejectedIpEstimateError(200000).includes('±200000m') &&
      formatRejectedIpEstimateError(200000).includes('IP coordinates were ignored')
  );

  // 1. Accuracy tier thresholds
  assert.equal(classifyGpsAccuracy(12), 'high');
  assert.equal(classifyGpsAccuracy(24.9), 'high');
  assert.equal(classifyGpsAccuracy(25), 'good');
  assert.equal(classifyGpsAccuracy(100), 'good');
  assert.equal(classifyGpsAccuracy(101), 'approximate');
  assert.equal(classifyGpsAccuracy(500), 'approximate');
  assert.equal(classifyGpsAccuracy(501), 'low');
  assert.equal(classifyGpsAccuracy(200000), 'low');

  // 2. ±200000m coarse IP lookup must NEVER be labeled as reliable/precise GPS
  const coarseAssessment = assessLocationState({
    source: 'device_gps',
    accuracyMeters: 200000,
  });
  assert.equal(coarseAssessment.tier, 'low');
  assert.equal(coarseAssessment.isReliableGps, false);
  assert.equal(coarseAssessment.isPoorAccuracy, true);
  assert.equal(coarseAssessment.formattedAccuracy, '200000m');
  assert.ok(coarseAssessment.badgeLabel.includes('Low Accuracy (±200000m)'));

  // 3. High-accuracy 14m GPS fix is labeled High Accuracy GPS
  const highAssessment = assessLocationState({
    source: 'device_gps',
    accuracyMeters: 14,
  });
  assert.equal(highAssessment.tier, 'high');
  assert.equal(highAssessment.isReliableGps, true);
  assert.equal(highAssessment.isPoorAccuracy, false);
  assert.equal(highAssessment.badgeLabel, 'High Accuracy GPS (±14m)');

  // 4. Manual pin and manual search are never labeled as GPS verified
  const pinAssessment = assessLocationState({
    source: 'manual_pin',
    accuracyMeters: null,
  });
  assert.equal(pinAssessment.isReliableGps, false);
  assert.equal(pinAssessment.badgeLabel, 'Manually Pinned on Map');

  const searchAssessment = assessLocationState({
    source: 'manual_search',
    accuracyMeters: null,
  });
  assert.equal(searchAssessment.isReliableGps, false);
  assert.equal(searchAssessment.badgeLabel, 'Manually Selected (Search)');

  // 5. Geolocation error code mapping
  assert.equal(formatGeolocationError({ code: 1 }).status, 'denied');
  assert.equal(formatGeolocationError({ code: 2 }).status, 'unavailable');
  assert.equal(formatGeolocationError({ code: 3 }).status, 'timeout');

  // 6. Manual coordinate parser
  assert.deepEqual(parseManualCoordinateInput('17.3591, 78.4281'), {
    lat: 17.3591,
    lng: 78.4281,
  });
  assert.equal(parseManualCoordinateInput('Madhapur, Hyderabad'), null);
});

test('buildCleanHistoryForApi normalizes multi-turn chatbot history and drops dangling failed user messages', async () => {
  const { buildCleanHistoryForApi } = await import('../components/SupportChatbot');

  const sampleMessages = [
    {
      id: 'welcome-msg',
      role: 'model' as const,
      text: 'Welcome!',
      timestamp: '10:00',
    },
    {
      id: 'u1',
      role: 'user' as const,
      text: 'First question that failed',
      timestamp: '10:01',
    },
    {
      id: 'err1',
      role: 'model' as const,
      text: 'Error 503',
      timestamp: '10:01',
      isError: true,
    },
    {
      id: 'u2',
      role: 'user' as const,
      text: 'Second question that succeeded',
      timestamp: '10:02',
    },
    {
      id: 'm2',
      role: 'model' as const,
      text: 'Here is the answer to the second question.',
      timestamp: '10:02',
    },
    {
      id: 'u3',
      role: 'user' as const,
      text: 'Dangling user message without model reply',
      timestamp: '10:03',
    },
  ];

  const cleaned = buildCleanHistoryForApi(sampleMessages);
  assert.deepEqual(cleaned, [
    { role: 'user', text: 'Second question that succeeded' },
    { role: 'model', text: 'Here is the answer to the second question.' },
  ]);
});
