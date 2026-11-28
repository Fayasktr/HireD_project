import { describe, expect, it, vi } from 'vitest';
import { BadRequestError } from '@shared/errors/app.error.js';
import { GoogleRoutesProvider } from '@shared/routing/google-routes.provider.js';
import {
  HaversineRouteDistanceProvider,
  type IRouteDistanceProvider,
} from '@shared/routing/route-distance.provider.js';
import {
  evaluateRouteDistanceTolerance,
  MAX_DISCREPANCY_PERCENT,
} from '@shared/routing/route-tolerance.util.js';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage.js';
import type { IDriverTripsRepository, TripRecord } from '@modules/driver-trips/repositories/driver-trips.repository.js';
import { resolveDriverTripRouteDistanceProvider } from '@modules/driver-trips/services/driver-trip-route-provider.js';
import { DriverTripsService } from '@modules/driver-trips/services/driver-trips.service.js';
import { TripOdometerCrosscheckService } from '@modules/driver-trips/services/trip-odometer-crosscheck.service.js';

const origin = { latitude: 9.9772, longitude: 76.2756 };
const destination = { latitude: 10.0067, longitude: 76.3626 };

describe('evaluateRouteDistanceTolerance', () => {
  it('matches the closest route in the list and passes within 10%', () => {
    const result = evaluateRouteDistanceTolerance(17.5, [14.2, 16.8, 19.5], 10);
    expect(result).toEqual({
      routeDistancesKm: [14.2, 16.8, 19.5],
      matchedRouteDistanceKm: 16.8,
      discrepancyPercent: 4.17,
      withinTolerance: true,
      tolerancePercent: 10,
    });
  });

  it('passes at exact 10% boundary and fails above 10%', () => {
    const atBoundary = evaluateRouteDistanceTolerance(22, [20, 30], 10);
    expect(atBoundary.withinTolerance).toBe(true);
    expect(atBoundary.discrepancyPercent).toBe(10);
    expect(atBoundary.matchedRouteDistanceKm).toBe(20);

    const overBoundary = evaluateRouteDistanceTolerance(22.1, [20, 30], 10);
    expect(overBoundary.withinTolerance).toBe(false);
    expect(overBoundary.discrepancyPercent).toBe(10.5);
    expect(overBoundary.matchedRouteDistanceKm).toBe(20);
  });

  it('handles empty or invalid route lists safely', () => {
    expect(evaluateRouteDistanceTolerance(15, [], 10)).toEqual({
      routeDistancesKm: [],
      matchedRouteDistanceKm: null,
      discrepancyPercent: null,
      withinTolerance: false,
      tolerancePercent: 10,
    });

    const filtered = evaluateRouteDistanceTolerance(10, [-5, Number.NaN, 10.5], 10);
    expect(filtered.routeDistancesKm).toEqual([10.5]);
    expect(filtered.withinTolerance).toBe(true);
  });

  it('supports discrepancies above 10,000% and clamps extreme ratios to Decimal(10, 2) max', () => {
    const high = evaluateRouteDistanceTolerance(200, [0.5], 10);
    expect(high.discrepancyPercent).toBe(39900);
    expect(high.withinTolerance).toBe(false);

    const extreme = evaluateRouteDistanceTolerance(9_999_999.99, [0.01], 10);
    expect(extreme.discrepancyPercent).toBe(MAX_DISCREPANCY_PERCENT);
    expect(extreme.withinTolerance).toBe(false);
  });
});

describe('GoogleRoutesProvider', () => {
  it('calls Google Routes API v2 with computeAlternativeRoutes and maps distances', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        routes: [
          { distanceMeters: 14200, duration: '1800s', description: 'NH 66' },
          { distanceMeters: 16850, duration: '2100s', description: 'Seaport Airport Rd' },
          { distanceMeters: 19500, duration: '2400s', description: 'Bypass' },
        ],
      }),
    });

    const provider = new GoogleRoutesProvider({
      apiKey: 'test-google-key',
      fetchFn: fetchMock as unknown as typeof fetch,
    });

    const routes = await provider.getAlternativeRoutes(origin, destination);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://routes.googleapis.com/directions/v2:computeRoutes');
    expect(init.method).toBe('POST');
    expect(init.headers).toMatchObject({
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': 'test-google-key',
      'X-Goog-FieldMask': 'routes.distanceMeters,routes.duration,routes.description',
    });
    expect(JSON.parse(init.body)).toEqual({
      origin: { location: { latLng: { latitude: origin.latitude, longitude: origin.longitude } } },
      destination: { location: { latLng: { latitude: destination.latitude, longitude: destination.longitude } } },
      travelMode: 'DRIVE',
      computeAlternativeRoutes: true,
    });

    expect(routes).toEqual([
      { distanceKm: 14.2, durationMinutes: 30, description: 'NH 66' },
      { distanceKm: 16.85, durationMinutes: 35, description: 'Seaport Airport Rd' },
      { distanceKm: 19.5, durationMinutes: 40, description: 'Bypass' },
    ]);
  });

  it('falls back to Haversine provider when API key is missing or Google returns an error', async () => {
    const fallback: IRouteDistanceProvider = {
      getAlternativeRoutes: vi.fn().mockResolvedValue([
        { distanceKm: 12.6, durationMinutes: 25, description: 'Estimated route' },
      ]),
    };

    const noKeyProvider = new GoogleRoutesProvider({ apiKey: '', fallback });
    const noKeyResult = await noKeyProvider.getAlternativeRoutes(origin, destination);
    expect(noKeyResult).toEqual([{ distanceKm: 12.6, durationMinutes: 25, description: 'Estimated route' }]);

    const errorFetch = vi.fn().mockResolvedValue({ ok: false, status: 503 });
    const errorProvider = new GoogleRoutesProvider({
      apiKey: 'test-google-key',
      fetchFn: errorFetch as unknown as typeof fetch,
      fallback,
    });
    const errorResult = await errorProvider.getAlternativeRoutes(origin, destination);
    expect(errorResult).toEqual([{ distanceKm: 12.6, durationMinutes: 25, description: 'Estimated route' }]);
    expect(fallback.getAlternativeRoutes).toHaveBeenCalledTimes(2);
  });
});

describe('TripOdometerCrosscheckService with alternative routes', () => {
  const crosscheck = new TripOdometerCrosscheckService();

  it('passes when odometer matches an alternate route within 10% even without GPS distance', () => {
    const result = crosscheck.evaluate({
      startOdometerReading: 1000,
      endOdometerReading: 1020,
      gpsDistanceKm: null,
      routeDistancesKm: [14.2, 16.8, 19.5],
    });

    expect(result).toEqual({
      odometerDistanceKm: 20,
      gpsDistanceKm: null,
      discrepancyPercent: 2.56,
      gpsSignalPoor: false,
      flagged: false,
      payoutHoldStatus: 'NONE',
      payoutStatus: 'CREDITED',
      driverExplanation: null,
    });
  });

  it('flags PENDING_REVIEW when odometer exceeds 10% of all possible routes', () => {
    expect(() =>
      crosscheck.evaluate({
        startOdometerReading: 1000,
        endOdometerReading: 1025,
        routeDistancesKm: [14.2, 16.8, 19.5],
      }),
    ).toThrow(BadRequestError);

    const flagged = crosscheck.evaluate({
      startOdometerReading: 1000,
      endOdometerReading: 1025,
      routeDistancesKm: [14.2, 16.8, 19.5],
      driverExplanation: 'Road closure forced an extra detour around the industrial area.',
    });

    expect(flagged).toMatchObject({
      odometerDistanceKm: 25,
      discrepancyPercent: 28.21,
      flagged: true,
      payoutHoldStatus: 'PENDING_REVIEW',
      payoutStatus: 'DECIDED_BY_ADMIN',
    });
  });

  it('clamps extreme GPS fallback discrepancy percent to Decimal(10, 2) max', () => {
    const result = crosscheck.preview({
      startOdometerReading: 0,
      endOdometerReading: 9_999_999.99,
      gpsDistanceKm: 0.01,
      routeDistancesKm: [],
    });

    expect(result.discrepancyPercent).toBe(MAX_DISCREPANCY_PERCENT);
    expect(result.flagged).toBe(true);
    expect(result.expectedPayoutHoldStatus).toBe('PENDING_REVIEW');
  });
});

describe('DriverTripsService.closeTrip with routeDistanceProvider', () => {
  const DRIVER_ID = '3a15a7da-3dc1-4772-b218-150e6376fc88';
  const TRIP_ID = '1d52b7b5-4595-47b2-a31d-4b53f2503e89';
  const endOdometerPhotoPath = `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee9`;
  const serverTime = new Date('2026-10-16T01:00:00.000Z');

  const ongoingTrip: TripRecord = {
    id: TRIP_ID,
    code: 'TRP-20261121-1002',
    orderId: null,
    driverId: DRIVER_ID,
    status: 'ONGOING',
    entityType: 'B2B',
    category: 'DELIVERY',
    b2cType: null,
    otpRequired: true,
    customChecklistConfig: null,
    scheduledAt: new Date('2026-10-12T05:00:00.000Z'),
    pickupLatitude: '9.977200',
    pickupLongitude: '76.275600',
    destinationLatitude: '10.006700',
    destinationLongitude: '76.362600',
    pickupAddress: 'Marine Drive',
    dropAddress: 'Infopark',
    routeShortLabel: 'Marine Drive -> Infopark',
    company: 'Sharma Travels',
    vehicleNeeded: 'Sedan',
    distanceKm: '14.20',
    etaMinutes: 30,
    contactName: 'Nikhil',
    contactPhone: '+919847012345',
    contactCompanyLabel: 'Sharma Travels',
    notes: null,
    concernPending: false,
    latestConcern: null,
    dropOtp: '482193',
    yardReceiverOtp: null,
    b2cLinkOtp: null,
    closeSelfiePath: `trip-end-selfies/${DRIVER_ID}/${TRIP_ID}/00000000-0000-4000-8000-000000000001`,
    startOdometerReading: '1000',
    startLatitude: null,
    startLongitude: null,
    endOdometerReading: null,
    odometerDistanceKm: null,
    gpsDistanceKm: null,
    discrepancyPercent: null,
    payoutHoldStatus: 'NONE',
    startedAt: new Date('2026-10-16T00:00:00.000Z'),
    completedAt: null,
    walletCreditAmount: null,
    parentTripId: null,
    legIndex: null,
    legs: [],
  };

  it('fetches alternative routes from pickup to destination and applies 10% tolerance on close', async () => {
    const closeOngoingTrip = vi.fn().mockResolvedValue({
      ...ongoingTrip,
      status: 'CLOSED',
      endOdometerReading: '1020',
      odometerDistanceKm: '20',
      discrepancyPercent: '2.56',
      completedAt: serverTime,
    });
    const repo = {
      findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip),
      closeOngoingTrip,
    } as unknown as IDriverTripsRepository;

    const storage: PrivateObjectStorage = {
      createUploadUrl: vi.fn(),
      createDownloadUrl: vi.fn(),
      getObjectMetadata: vi.fn().mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 1024 }),
    };

    const routeProvider: IRouteDistanceProvider = {
      getAlternativeRoutes: vi.fn().mockResolvedValue([
        { distanceKm: 14.2, durationMinutes: 30, description: 'NH 66' },
        { distanceKm: 19.5, durationMinutes: 38, description: 'Bypass' },
      ]),
    };

    const service = new DriverTripsService(repo, storage, () => serverTime, undefined, routeProvider);
    await service.closeTrip(DRIVER_ID, TRIP_ID, {
      otp: '482193',
      endOdometerReading: 1020,
      endOdometerPhotoPath,
      vehiclePhotos: {
        front: `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1`,
        back: `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee2`,
        left: `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee3`,
        right: `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee4`,
      },
    });

    expect(routeProvider.getAlternativeRoutes).toHaveBeenCalledWith(
      { latitude: 9.9772, longitude: 76.2756 },
      { latitude: 10.0067, longitude: 76.3626 },
    );
    expect(closeOngoingTrip).toHaveBeenCalledWith(
      expect.objectContaining({
        odometerDistanceKm: 20,
        discrepancyPercent: 2.56,
        payoutHoldStatus: 'NONE',
        payoutStatus: 'CREDITED',
      }),
    );
  });

  it('flags odometer 0 when Haversine routes report non-zero pickup→drop distance', async () => {
    const closeOngoingTrip = vi.fn().mockResolvedValue({
      ...ongoingTrip,
      status: 'CLOSED',
      endOdometerReading: '1000',
      odometerDistanceKm: '0',
      discrepancyPercent: '100',
      payoutHoldStatus: 'PENDING_REVIEW',
      completedAt: serverTime,
    });
    const repo = {
      findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip),
      closeOngoingTrip,
    } as unknown as IDriverTripsRepository;

    const storage: PrivateObjectStorage = {
      createUploadUrl: vi.fn(),
      createDownloadUrl: vi.fn(),
      getObjectMetadata: vi.fn().mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 1024 }),
    };

    const service = new DriverTripsService(
      repo,
      storage,
      () => serverTime,
      undefined,
      new HaversineRouteDistanceProvider(),
    );

    const result = await service.closeTrip(DRIVER_ID, TRIP_ID, {
      otp: '482193',
      endOdometerReading: 1000,
      endOdometerPhotoPath,
      confirmZeroExpenses: true,
    });

    expect(closeOngoingTrip).toHaveBeenCalledWith(
      expect.objectContaining({
        odometerDistanceKm: 0,
        payoutHoldStatus: 'PENDING_REVIEW',
      }),
    );
    expect(result.explanationRequired).toBe(true);
  });
});

describe('resolveDriverTripRouteDistanceProvider', () => {
  it('wires GoogleRoutesProvider when a maps API key is present', () => {
    const provider = resolveDriverTripRouteDistanceProvider('test-maps-key');
    expect(provider).toBeInstanceOf(GoogleRoutesProvider);
  });

  it('wires HaversineRouteDistanceProvider when maps API key is absent', () => {
    const provider = resolveDriverTripRouteDistanceProvider(undefined);
    expect(provider).toBeInstanceOf(HaversineRouteDistanceProvider);
  });
});
