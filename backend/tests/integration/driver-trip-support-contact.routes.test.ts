import express from 'express';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { driverTokenService } from '@modules/driver-auth/services/driver-token.service';
import { DriverTripsController } from '@modules/driver-trips/controllers/driver-trips.controller';
import type { IDriverTripsRepository, TripRecord } from '@modules/driver-trips/repositories/driver-trips.repository';
import { createDriverTripsRouter } from '@modules/driver-trips/routes/driver-trips.routes';
import { DriverTripsService } from '@modules/driver-trips/services/driver-trips.service';
import type { RegionAdminContactRow, RegionSupportContactRepository } from '@modules/support-contacts/repositories/prisma-region-support-contact.repository';
import { SupportContactService } from '@modules/support-contacts/services/support-contact.service';
import type { RegionAdminContact } from '@modules/support-contacts/types/support-contact.types';
import { errorHandlerMiddleware } from '@shared/middleware/error.handler.middleware';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage';

describe('Driver trip support contact routes', () => {
  const driverId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
  const otherDriverId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
  const kochiRegion = { id: '11111111-1111-4111-8111-111111111111', name: 'Kochi', code: 'KOCHI' };
  const thrissurRegion = { id: '22222222-2222-4222-8222-222222222222', name: 'Thrissur', code: 'TCR' };

  const kochiAdmin: RegionAdminContact = {
    adminId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Kochi Admin',
    role: 'ADMIN',
    phone: '+919800000001',
    whatsapp: '+919800000001',
    email: 'kochi@hired.local',
    emergencyNumber: '+919800000002',
  };
  const kochiHr: RegionAdminContact = {
    adminId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    name: 'Kochi HR',
    role: 'HR',
    phone: '+919800000003',
    whatsapp: null,
    email: 'hr@hired.local',
    emergencyNumber: null,
  };
  const thrissurOps: RegionAdminContact = {
    adminId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    name: 'Thrissur Ops',
    role: 'OPERATIONS_EXECUTIVE',
    phone: '+919800000004',
    whatsapp: null,
    email: 'ops@hired.local',
    emergencyNumber: null,
  };
  const defaultAdmin: RegionAdminContact = {
    adminId: 'ffffffff-ffff-4fff-8fff-ffffffffffff',
    name: 'Super Admin',
    role: 'SUPER_ADMIN',
    phone: '+919800000099',
    whatsapp: '+919800000099',
    email: 'super@hired.local',
    emergencyNumber: null,
  };

  function makeTripRecord(overrides: Partial<TripRecord>): TripRecord {
    return {
      id: '10000000-0000-4000-8000-000000000001',
      code: 'TRP-1001',
      orderId: null,
      pickupRegionId: kochiRegion.id,
      driverId,
      status: 'ASSIGNED',
      entityType: 'B2B',
      category: 'DELIVERY',
      b2cType: null,
      otpRequired: true,
      customChecklistConfig: null,
      scheduledAt: new Date('2026-11-29T08:00:00.000Z'),
      pickupLatitude: '9.97',
      pickupLongitude: '76.27',
      destinationLatitude: '10.00',
      destinationLongitude: '76.30',
      pickupAddress: 'Marine Drive, Kochi',
      dropAddress: 'Infopark, Kakkanad',
      routeShortLabel: 'Marine Drive → Infopark',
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
  let regionRows: RegionAdminContactRow[];
  let app: express.Express;

  beforeEach(() => {
    trips = [
      makeTripRecord({ id: '10000000-0000-4000-8000-000000000001', code: 'TRP-1', pickupRegionId: kochiRegion.id }),
      makeTripRecord({ id: '10000000-0000-4000-8000-000000000002', code: 'TRP-2', pickupRegionId: thrissurRegion.id }),
      makeTripRecord({ id: '10000000-0000-4000-8000-000000000003', code: 'TRP-3', pickupRegionId: null }),
    ];

    regionRows = [
      { region: kochiRegion, contact: kochiHr },
      { region: kochiRegion, contact: kochiAdmin },
      { region: thrissurRegion, contact: thrissurOps },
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
      findRegionContextForDriver: vi.fn().mockImplementation(async (tripId: string, id: string) => {
        const trip = trips.find((t) => t.id === tripId && t.driverId === id);
        return trip ? { id: trip.id, pickupRegionId: trip.pickupRegionId ?? null } : null;
      }),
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

    const regionRepo: RegionSupportContactRepository = {
      findDriverRegionIds: vi.fn().mockResolvedValue([]),
      findAdminsByRegionIds: vi.fn().mockResolvedValue(regionRows),
      findTripSupportAdminsByRegionIds: vi.fn().mockImplementation(async (ids: string[]) =>
        regionRows.filter(
          (row) =>
            ids.includes(row.region.id) &&
            ['ADMIN', 'LEAD_HEAD', 'OPERATIONS_EXECUTIVE'].includes(row.contact.role),
        ),
      ),
      findDefaultAdminContact: vi.fn().mockResolvedValue(defaultAdmin),
    };

    const supportService = new SupportContactService(
      { get: vi.fn(), save: vi.fn() },
      regionRepo,
    );
    const storage = {} as PrivateObjectStorage;
    const tripsService = new DriverTripsService(
      tripsRepo,
      storage,
      () => new Date('2026-11-29T07:00:00.000Z'),
      undefined,
      undefined,
      undefined,
      supportService,
    );

    app = express();
    app.use(express.json());
    app.use('/api/v1/driver/trips', createDriverTripsRouter(new DriverTripsController(tripsService)));
    app.use(errorHandlerMiddleware);
  });

  it.each([
    { type: 'PRE_TRIP', reason: 'SCHEDULE_CONFLICT' },
    { type: 'EMERGENCY', reason: 'VEHICLE_BREAKDOWN' },
  ])('rejects retired $type submissions from older driver clients', async (report) => {
    const token = await driverTokenService.issueAccessToken(driverId, 'ACTIVE');
    await request(app)
      .post(`/api/v1/driver/trips/${trips[0].id}/concerns`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...report, description: 'Need help with this trip' })
      .expect(404);
  });

  it('embeds per-trip regional supportContact in GET /api/v1/driver/trips for offline caching', async () => {
    const token = await driverTokenService.issueAccessToken(driverId, 'ACTIVE');
    const res = await request(app)
      .get('/api/v1/driver/trips')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    const items = res.body.data.trips;
    expect(items).toHaveLength(3);

    expect(items[0].pickupRegionId).toBe(kochiRegion.id);
    expect(items[0].supportContact).toEqual({
      ...kochiAdmin,
      region: kochiRegion,
      source: 'TRIP_REGION',
    });

    expect(items[1].pickupRegionId).toBe(thrissurRegion.id);
    expect(items[1].supportContact).toEqual({
      ...thrissurOps,
      region: thrissurRegion,
      source: 'TRIP_REGION',
    });

    expect(items[2].pickupRegionId).toBeNull();
    expect(items[2].supportContact).toEqual({
      ...defaultAdmin,
      region: null,
      source: 'FALLBACK',
    });
  });

  it('requires driver auth and validates tripId UUID on GET /api/v1/driver/trips/:tripId/support-contact', async () => {
    await request(app)
      .get('/api/v1/driver/trips/10000000-0000-4000-8000-000000000001/support-contact')
      .expect(401);

    const token = await driverTokenService.issueAccessToken(driverId, 'ACTIVE');
    await request(app)
      .get('/api/v1/driver/trips/not-a-uuid/support-contact')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
  });

  it('returns 404 when trip is missing or belongs to another driver (IDOR check)', async () => {
    const otherToken = await driverTokenService.issueAccessToken(otherDriverId, 'ACTIVE');
    await request(app)
      .get('/api/v1/driver/trips/10000000-0000-4000-8000-000000000001/support-contact')
      .set('Authorization', `Bearer ${otherToken}`)
      .expect(404);

    const driverToken = await driverTokenService.issueAccessToken(driverId, 'ACTIVE');
    await request(app)
      .get('/api/v1/driver/trips/99999999-9999-4999-8999-999999999999/support-contact')
      .set('Authorization', `Bearer ${driverToken}`)
      .expect(404);
  });

  it('returns only the primary regional admin contact for GET /api/v1/driver/trips/:tripId/support-contact', async () => {
    const token = await driverTokenService.issueAccessToken(driverId, 'ACTIVE');

    const kochiRes = await request(app)
      .get('/api/v1/driver/trips/10000000-0000-4000-8000-000000000001/support-contact')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(kochiRes.body.data).toEqual({
      ...kochiAdmin,
      region: kochiRegion,
      source: 'TRIP_REGION',
    });

    const fallbackRes = await request(app)
      .get('/api/v1/driver/trips/10000000-0000-4000-8000-000000000003/support-contact')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(fallbackRes.body.data).toEqual({
      ...defaultAdmin,
      region: null,
      source: 'FALLBACK',
    });
  });
});
