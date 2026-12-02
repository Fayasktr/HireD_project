import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandlerMiddleware } from '@/shared/middleware/error.handler.middleware.js';
import type { IRouteDistanceProvider } from '@/shared/routing/route-distance.provider.js';
import type { PrivateObjectStorage } from '@/shared/storage/private-object-storage.js';
import { asyncHandler } from '@/shared/utils/async.handler.util.js';
import { DriverTripsController } from '@/modules/driver-trips/controllers/driver-trips.controller.js';
import type { IDriverTripsRepository, TripRecord } from '@/modules/driver-trips/repositories/driver-trips.repository.js';
import { DriverTripsService } from '@/modules/driver-trips/services/driver-trips.service.js';

const DRIVER_ID = '3a15a7da-3dc1-4772-b218-150e6376fc88';
const TRIP_ID = '1d52b7b5-4595-47b2-a31d-4b53f2503e89';
const END_ODOMETER_PHOTO = `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee9`;
const CLOSE_VEHICLE_PHOTOS = {
  front: `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1`,
  back: `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee2`,
  left: `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee3`,
  right: `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee4`,
};
const FIXED_NOW = new Date('2026-11-22T06:00:00.000Z');

function buildTrip(overrides: Partial<TripRecord> = {}): TripRecord {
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
    workType: null,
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
    closeSelfiePath: `trip-end-selfies/${DRIVER_ID}/${TRIP_ID}/00000000-0000-4000-8000-000000000001`,
    startOdometerReading: '10000',
    startLocation: null,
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

function buildTestApp(
  trip: TripRecord | null = buildTrip(),
  routeProvider?: IRouteDistanceProvider,
  saveExplanationResult = true,
) {
  const closeOngoingTrip = vi.fn().mockImplementation(async (input) => ({
    ...(trip ?? buildTrip()),
    status: 'CLOSED',
    endOdometerReading: String(input.endOdometerReading),
    odometerDistanceKm: String(input.odometerDistanceKm),
    gpsDistanceKm: input.gpsDistanceKm !== null ? String(input.gpsDistanceKm) : null,
    discrepancyPercent: input.discrepancyPercent !== null ? String(input.discrepancyPercent) : null,
    payoutHoldStatus: input.payoutHoldStatus,
    completedAt: FIXED_NOW,
  }));
  const saveDiscrepancyExplanation = vi.fn().mockResolvedValue(saveExplanationResult);

  const repo = {
    findByIdForDriver: vi.fn().mockResolvedValue(trip),
    closeOngoingTrip,
    saveDiscrepancyExplanation,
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
  app.post(
    '/api/v1/driver/trips/:tripId/discrepancy-explanation',
    asyncHandler(controller.submitDiscrepancyExplanation.bind(controller)),
  );
  app.use(errorHandlerMiddleware);
  return { app, closeOngoingTrip, saveDiscrepancyExplanation };
}

describe('Driver Trip Kilometer Disparity (/close + /discrepancy-explanation)', () => {
  const routes: IRouteDistanceProvider = {
    getAlternativeRoutes: vi.fn().mockResolvedValue([
      { distanceKm: 34.81, durationMinutes: 52, description: 'Bellary Rd' },
      { distanceKm: 35.81, durationMinutes: 58, description: 'Alternate' },
    ]),
  };

  it('POST /close returns 200 with payoutHoldStatus=NONE and explanationRequired=false when <= 10%', async () => {
    const { app, closeOngoingTrip } = buildTestApp(buildTrip(), routes);

    const res = await request(app)
      .post(`/api/v1/driver/trips/${TRIP_ID}/close`)
      .send({
        otp: '482193',
        endOdometerReading: 10037,
        endOdometerPhotoPath: END_ODOMETER_PHOTO,
        vehiclePhotos: CLOSE_VEHICLE_PHOTOS,
        gpsDistanceKm: 35.1,
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      odometerDistanceKm: 37,
      discrepancyPercent: 3.32,
      payoutHoldStatus: 'NONE',
      explanationRequired: false,
    });
    expect(closeOngoingTrip).toHaveBeenCalledWith(
      expect.objectContaining({
        payoutHoldStatus: 'NONE',
        payoutStatus: 'CREDITED',
      }),
    );
  });

  it('POST /close locks trip with payoutHoldStatus=PENDING_REVIEW and explanationRequired=true when > 10% without inline explanation', async () => {
    const { app, closeOngoingTrip } = buildTestApp(buildTrip(), routes);

    const res = await request(app)
      .post(`/api/v1/driver/trips/${TRIP_ID}/close`)
      .send({
        otp: '482193',
        endOdometerReading: 10045,
        endOdometerPhotoPath: END_ODOMETER_PHOTO,
        vehiclePhotos: CLOSE_VEHICLE_PHOTOS,
        gpsDistanceKm: 35.1,
      });

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      odometerDistanceKm: 45,
      discrepancyPercent: 25.66,
      payoutHoldStatus: 'PENDING_REVIEW',
      explanationRequired: true,
    });
    expect(closeOngoingTrip).toHaveBeenCalledWith(
      expect.objectContaining({
        payoutHoldStatus: 'PENDING_REVIEW',
        payoutStatus: 'DECIDED_BY_ADMIN',
        driverExplanation: null,
      }),
    );
  });

  it('POST /discrepancy-explanation saves explanation for a CLOSED PENDING_REVIEW trip without re-sending close fields', async () => {
    const heldTrip = buildTrip({ status: 'CLOSED', payoutHoldStatus: 'PENDING_REVIEW' });
    const { app, saveDiscrepancyExplanation } = buildTestApp(heldTrip, routes);

    const res = await request(app)
      .post(`/api/v1/driver/trips/${TRIP_ID}/discrepancy-explanation`)
      .send({ driverExplanation: '  Highway diversion forced a longer detour to the airport.  ' });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({
      tripId: TRIP_ID,
      payoutHoldStatus: 'PENDING_REVIEW',
      driverExplanation: 'Highway diversion forced a longer detour to the airport.',
    });
    expect(saveDiscrepancyExplanation).toHaveBeenCalledWith(
      TRIP_ID,
      DRIVER_ID,
      'Highway diversion forced a longer detour to the airport.',
    );
  });

  it('POST /discrepancy-explanation rejects invalid payloads (400), unknown trips (404), and non-PENDING_REVIEW trips (409)', async () => {
    const heldTrip = buildTrip({ status: 'CLOSED', payoutHoldStatus: 'PENDING_REVIEW' });
    const { app } = buildTestApp(heldTrip, routes);

    expect(
      (await request(app).post(`/api/v1/driver/trips/${TRIP_ID}/discrepancy-explanation`).send({ driverExplanation: 'short' })).status,
    ).toBe(400);
    expect(
      (await request(app).post(`/api/v1/driver/trips/${TRIP_ID}/discrepancy-explanation`).send({ driverExplanation: 'Valid explanation text here', extra: true })).status,
    ).toBe(400);

    const { app: missingApp } = buildTestApp(null, routes);
    expect(
      (await request(missingApp).post(`/api/v1/driver/trips/${TRIP_ID}/discrepancy-explanation`).send({ driverExplanation: 'Valid explanation text here' })).status,
    ).toBe(404);

    const { app: cleanTripApp } = buildTestApp(buildTrip({ status: 'CLOSED', payoutHoldStatus: 'NONE' }), routes);
    expect(
      (await request(cleanTripApp).post(`/api/v1/driver/trips/${TRIP_ID}/discrepancy-explanation`).send({ driverExplanation: 'Valid explanation text here' })).status,
    ).toBe(409);

    const { app: ongoingTripApp } = buildTestApp(buildTrip({ status: 'ONGOING', payoutHoldStatus: 'NONE' }), routes);
    expect(
      (await request(ongoingTripApp).post(`/api/v1/driver/trips/${TRIP_ID}/discrepancy-explanation`).send({ driverExplanation: 'Valid explanation text here' })).status,
    ).toBe(409);
  });
});
