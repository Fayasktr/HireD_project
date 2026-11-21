import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandlerMiddleware } from '@shared/middleware/error.handler.middleware.js';
import type { IRouteDistanceProvider } from '@shared/routing/route-distance.provider.js';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage.js';
import { asyncHandler } from '@shared/utils/async.handler.util.js';
import { DriverTripsController } from '@modules/driver-trips/controllers/driver-trips.controller.js';
import type { IDriverTripsRepository, TripRecord } from '@modules/driver-trips/repositories/driver-trips.repository.js';
import { DriverTripsService } from '@modules/driver-trips/services/driver-trips.service.js';

const DRIVER_ID = '3a15a7da-3dc1-4772-b218-150e6376fc88';
const TRIP_ID = '1d52b7b5-4595-47b2-a31d-4b53f2503e89';
const END_ODOMETER_PHOTO = `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee9`;
const FIXED_NOW = new Date('2026-11-22T06:00:00.000Z');

function buildOngoingTrip(overrides: Partial<TripRecord> = {}): TripRecord {
  return {
    id: TRIP_ID,
    code: 'TRP-20261122-1001',
    orderId: null,
    driverId: DRIVER_ID,
    status: 'ONGOING',
    entityType: 'B2B',
    category: 'DELIVERY',
    b2cType: null,
    otpRequired: true,
    customChecklistConfig: null,
    scheduledAt: new Date('2026-11-22T05:00:00.000Z'),
    pickupLatitude: '12.971600',
    pickupLongitude: '77.594600',
    destinationLatitude: '13.198600',
    destinationLongitude: '77.706600',
    pickupAddress: 'MG Road',
    dropAddress: 'KIA',
    routeShortLabel: 'MG Road -> KIA',
    company: 'Sharma Travels',
    vehicleNeeded: 'Sedan',
    distanceKm: '34.81',
    etaMinutes: 52,
    contactName: 'Nikhil',
    contactPhone: '+919847012345',
    contactCompanyLabel: 'Sharma Travels',
    notes: null,
    concernPending: false,
    latestConcern: null,
    dropOtp: '482193',
    yardReceiverOtp: null,
    b2cLinkOtp: null,
    closeSelfiePath: null,
    startOdometerReading: '10000',
    endOdometerReading: null,
    odometerDistanceKm: null,
    gpsDistanceKm: null,
    discrepancyPercent: null,
    payoutHoldStatus: 'NONE',
    startedAt: new Date('2026-11-22T04:00:00.000Z'),
    completedAt: null,
    walletCreditAmount: null,
    ...overrides,
  };
}

function buildTestApp(routeProvider?: IRouteDistanceProvider) {
  const ongoing = buildOngoingTrip();
  const closeOngoingTrip = vi.fn().mockImplementation(async (input) => ({
    ...ongoing,
    status: 'CLOSED',
    endOdometerReading: String(input.endOdometerReading),
    odometerDistanceKm: String(input.odometerDistanceKm),
    gpsDistanceKm: input.gpsDistanceKm !== null ? String(input.gpsDistanceKm) : null,
    discrepancyPercent: input.discrepancyPercent !== null ? String(input.discrepancyPercent) : null,
    payoutHoldStatus: input.payoutHoldStatus,
    completedAt: FIXED_NOW,
  }));

  const repo = {
    findByIdForDriver: vi.fn().mockResolvedValue(ongoing),
    closeOngoingTrip,
  } as unknown as IDriverTripsRepository;

  const storage: PrivateObjectStorage = {
    createUploadUrl: vi.fn(),
    createDownloadUrl: vi.fn(),
    getObjectMetadata: vi.fn().mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 1024 }),
  };

  const service = new DriverTripsService(repo, storage, () => FIXED_NOW, undefined, routeProvider);
  const controller = new DriverTripsController(service);

  const app = express();
  app.use(express.json());
  app.use((_req, res, next) => {
    res.locals.driverId = DRIVER_ID;
    next();
  });
  app.post('/api/v1/driver/trips/:tripId/close', asyncHandler(controller.closeTrip.bind(controller)));
  app.use(errorHandlerMiddleware);
  return { app, closeOngoingTrip };
}

describe('POST /api/v1/driver/trips/:tripId/close kilometer disparity', () => {
  const routes: IRouteDistanceProvider = {
    getAlternativeRoutes: vi.fn().mockResolvedValue([
      { distanceKm: 34.81, durationMinutes: 52, description: 'Bellary Rd' },
      { distanceKm: 35.81, durationMinutes: 58, description: 'Alternate' },
    ]),
  };

  it('closes cleanly with payoutHoldStatus=NONE when odometer is within 10% of an alternative route', async () => {
    const { app, closeOngoingTrip } = buildTestApp(routes);

    const res = await request(app)
      .post(`/api/v1/driver/trips/${TRIP_ID}/close`)
      .send({
        otp: '482193',
        endOdometerReading: 10037,
        endOdometerPhotoPath: END_ODOMETER_PHOTO,
        gpsDistanceKm: 35.1,
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      odometerDistanceKm: 37,
      discrepancyPercent: 3.32,
      payoutHoldStatus: 'NONE',
    });
    expect(closeOngoingTrip).toHaveBeenCalledWith(
      expect.objectContaining({
        payoutHoldStatus: 'NONE',
        payoutStatus: 'CREDITED',
      }),
    );
  });

  it('returns 400 with structured discrepancy details when >10% and driverExplanation is missing', async () => {
    const { app, closeOngoingTrip } = buildTestApp(routes);

    const res = await request(app)
      .post(`/api/v1/driver/trips/${TRIP_ID}/close`)
      .send({
        otp: '482193',
        endOdometerReading: 10045,
        endOdometerPhotoPath: END_ODOMETER_PHOTO,
        gpsDistanceKm: 35.1,
      });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual({
      explanationRequired: true,
      odometerDistanceKm: 45,
      gpsDistanceKm: 35.1,
      gpsSignalPoor: false,
      routeDistancesKm: [34.81, 35.81],
      matchedRouteDistanceKm: 35.81,
      discrepancyPercent: 25.66,
      tolerancePercent: 10,
    });
    expect(closeOngoingTrip).not.toHaveBeenCalled();
  });

  it('closes with payoutHoldStatus=PENDING_REVIEW when >10% and driverExplanation is provided', async () => {
    const { app, closeOngoingTrip } = buildTestApp(routes);

    const res = await request(app)
      .post(`/api/v1/driver/trips/${TRIP_ID}/close`)
      .send({
        otp: '482193',
        endOdometerReading: 10045,
        endOdometerPhotoPath: END_ODOMETER_PHOTO,
        gpsDistanceKm: 35.1,
        driverExplanation: 'Highway diversion forced a longer detour to the airport.',
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      odometerDistanceKm: 45,
      discrepancyPercent: 25.66,
      payoutHoldStatus: 'PENDING_REVIEW',
    });
    expect(closeOngoingTrip).toHaveBeenCalledWith(
      expect.objectContaining({
        payoutHoldStatus: 'PENDING_REVIEW',
        payoutStatus: 'DECIDED_BY_ADMIN',
      }),
    );
  });

  it('returns 400 with gpsSignalPoor=true when routes and GPS are both missing', async () => {
    const { app, closeOngoingTrip } = buildTestApp(undefined);

    const res = await request(app)
      .post(`/api/v1/driver/trips/${TRIP_ID}/close`)
      .send({
        otp: '482193',
        endOdometerReading: 10035,
        endOdometerPhotoPath: END_ODOMETER_PHOTO,
      });

    expect(res.status).toBe(400);
    expect(res.body.error.details).toMatchObject({
      explanationRequired: true,
      gpsSignalPoor: true,
      routeDistancesKm: [],
      matchedRouteDistanceKm: null,
      tolerancePercent: 10,
    });
    expect(closeOngoingTrip).not.toHaveBeenCalled();
  });
});
