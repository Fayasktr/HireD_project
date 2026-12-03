import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { driverTokenService } from '@modules/driver-auth/services/driver-token.service';
import { DriverTripsController } from '@modules/driver-trips/controllers/driver-trips.controller';
import type { IDriverTripsRepository, TripRecord } from '@modules/driver-trips/repositories/driver-trips.repository';
import { createDriverTripsRouter } from '@modules/driver-trips/routes/driver-trips.routes';
import { DriverTripsService } from '@modules/driver-trips/services/driver-trips.service';
import { errorHandlerMiddleware } from '@shared/middleware/error.handler.middleware';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage';

describe('Driver trip short place names API', () => {
  const driverId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';

  function makeTripRecord(overrides: Partial<TripRecord>): TripRecord {
    return {
      id: '10000000-0000-4000-8000-000000000001',
      code: 'TRP-2001',
      orderId: null,
      pickupRegionId: null,
      driverId,
      status: 'ASSIGNED',
      entityType: 'B2B',
      category: 'DELIVERY',
      b2cType: null,
      otpRequired: true,
      customChecklistConfig: null,
      scheduledAt: new Date('2026-11-29T08:00:00.000Z'),
      pickupLatitude: '10.0104',
      pickupLongitude: '76.3639',
      destinationLatitude: '10.0284',
      destinationLongitude: '76.3079',
      pickupAddress: 'Infopark Kochi, Infopark Road, Kakkanad, Ernakulam, Kerala 682042, India',
      dropAddress: '28H7+9W, Edappally, Kochi, Ernakulam, Kerala 682024, India',
      pickupShortName: null,
      dropShortName: null,
      routeShortLabel: null,
      company: 'Acme Corp',
      vehicleNeeded: 'Sedan',
      distanceKm: '12.00',
      etaMinutes: 30,
      contactName: 'Client Contact',
      contactPhone: '+919876543210',
      contactCompanyLabel: 'On-site · Acme Corp',
      notes: null,
      concernPending: false,
      latestConcern: null,
      dropOtp: null,
      yardReceiverOtp: null,
      b2cLinkOtp: null,
      closeSelfiePath: null,
      startOdometerReading: null,
      startLocation: null,
      endOdometerReading: null,
      odometerDistanceKm: null,
      gpsDistanceKm: null,
      discrepancyPercent: null,
      payoutHoldStatus: 'NONE',
      startedAt: null,
      completedAt: null,
      walletCreditAmount: null,
      ...overrides,
    };
  }

  let trips: TripRecord[];
  let app: express.Express;

  beforeEach(() => {
    trips = [
      makeTripRecord({
        id: '10000000-0000-4000-8000-000000000001',
        code: 'TRP-STORED',
        pickupShortName: 'Infopark Kochi',
        dropShortName: 'Lulu Mall',
        routeShortLabel: 'Infopark Kochi -> Lulu Mall',
      }),
      makeTripRecord({
        id: '10000000-0000-4000-8000-000000000002',
        code: 'TRP-LEGACY',
        pickupShortName: null,
        dropShortName: null,
        routeShortLabel: null,
      }),
    ];

    const tripsRepo: IDriverTripsRepository = {
      findCompanyIdByOrderId: vi.fn().mockResolvedValue(null),
      findActiveByDriverId: vi.fn().mockImplementation(async (id: string) =>
        trips.filter((t) => t.driverId === id),
      ),
      hasOngoingTrip: vi.fn().mockResolvedValue(false),
      findByIdForDriver: vi.fn().mockImplementation(async (tripId: string, id: string) =>
        trips.find((t) => t.id === tripId && t.driverId === id) ?? null,
      ),
      findRegionContextForDriver: vi.fn().mockResolvedValue(null),
      setCloseSelfiePath: vi.fn().mockResolvedValue(true),
      confirmZeroExpenses: vi.fn(),
      saveClosureEvidence: vi.fn(),
      saveChecklistItem: vi.fn(),
      requestClosureOtp: vi.fn(),
      startAssignedTrip: vi.fn().mockResolvedValue(null),
      startVehicleChangeLeg: vi.fn().mockResolvedValue(null),
      closeVehicleChangeLeg: vi.fn().mockResolvedValue(null),
      closeOngoingTrip: vi.fn().mockResolvedValue(null),
      saveDiscrepancyExplanation: vi.fn().mockResolvedValue(true),
      createTripExpense: vi.fn().mockResolvedValue(true),
      findDriverConcernById: vi.fn().mockResolvedValue(null),
      findHistoryByDriverId: vi.fn().mockResolvedValue([]),
      findHistoryDetailsById: vi.fn().mockResolvedValue(null),
      findAccountsAdminUserIds: vi.fn().mockResolvedValue([]),
    };

    const storageStub = {} as PrivateObjectStorage;
    const service = new DriverTripsService(tripsRepo, storageStub);
    const controller = new DriverTripsController(service);

    app = express();
    app.use(express.json());
    app.use('/api/v1/driver/trips', createDriverTripsRouter(controller));
    app.use(errorHandlerMiddleware);
  });

  it('returns stored short place names while preserving full addresses', async () => {
    const token = await driverTokenService.issueAccessToken(driverId, 'ACTIVE');
    const res = await request(app)
      .get('/api/v1/driver/trips')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data.trips[0]).toMatchObject({
      code: 'TRP-STORED',
      pickupShortName: 'Infopark Kochi',
      dropShortName: 'Lulu Mall',
      routeShortLabel: 'Infopark Kochi -> Lulu Mall',
      pickupAddress: 'Infopark Kochi, Infopark Road, Kakkanad, Ernakulam, Kerala 682042, India',
      dropAddress: '28H7+9W, Edappally, Kochi, Ernakulam, Kerala 682024, India',
    });
  });

  it('extracts short place names and routeShortLabel for legacy trips without stored short names', async () => {
    const token = await driverTokenService.issueAccessToken(driverId, 'ACTIVE');
    const res = await request(app)
      .get('/api/v1/driver/trips')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data.trips[1]).toMatchObject({
      code: 'TRP-LEGACY',
      pickupShortName: 'Infopark Kochi',
      dropShortName: 'Edappally',
      routeShortLabel: 'Infopark Kochi -> Edappally',
    });
  });

  it('includes short place names in the active trips list endpoint', async () => {
    const token = await driverTokenService.issueAccessToken(driverId, 'ACTIVE');
    const res = await request(app)
      .get('/api/v1/driver/trips')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(res.body.data.trips).toHaveLength(2);
    expect(res.body.data.trips[0].pickupShortName).toBe('Infopark Kochi');
    expect(res.body.data.trips[1].dropShortName).toBe('Edappally');
  });
});
