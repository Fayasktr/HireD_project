/**
 * ==============================================================================
 * Integration Tests: Admin Telemetry Routes (ADM-020 / US-047)
 * File: tests/integration/admin-telemetry.routes.test.ts (Full Dot Notation per agent.md)
 * Validates HTTP transport, RBAC auth, Zod query/param validation, standard JSON envelopes,
 * zero credential leakage, and 401/403/404 fail-closed invariants
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminTelemetryModule } from '../../src/modules/admin-telemetry/index.js';
import { InMemoryAdminTelemetryRepository } from '../helpers/in-memory-admin-telemetry.repository.js';
import { LiveTripRecord } from '../../src/modules/admin-telemetry/types/admin-telemetry.types.js';
import { env } from '../../src/config/env.config.js';

describe('Admin Telemetry API Routes Integration Tests (ADM-020 / US-047)', () => {
  let repository: InMemoryAdminTelemetryRepository;
  let app: any;
  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const generateAdminToken = (role = 'SUPER_ADMIN', isSuperAdmin = true) => {
    return jwt.sign(
      {
        sub: 'adm-00000000-0000-0000-0000-000000000001',
        email: 'ops@hired.com',
        role,
        isSuperAdmin,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  const generateDriverToken = () => {
    return jwt.sign(
      {
        sub: 'drv-00000000-0000-0000-0000-000000000001',
        phone: '+919876543210',
        role: 'DRIVER',
        isSuperAdmin: false,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  const createSampleRecord = (overrides: Partial<LiveTripRecord> = {}): LiveTripRecord => {
    const now = new Date();
    const fifteenMinsAgo = new Date(now.getTime() - 15 * 60000);

    return {
      id: 'a1111111-1111-1111-1111-111111111111',
      code: 'TRP-20261025-0101',
      orderId: 'b1111111-1111-1111-1111-111111111111',
      driverId: 'd1111111-1111-1111-1111-111111111111',
      status: 'ONGOING',
      scheduledAt: fifteenMinsAgo,
      pickupLatitude: 9.9312,
      pickupLongitude: 76.2673,
      destinationLatitude: 10.0159,
      destinationLongitude: 76.3419,
      pickupAddress: 'Willingdon Island, Kochi',
      dropAddress: 'Kalamassery, Kochi',
      routeShortLabel: 'Kochi Port -> Kalamassery',
      company: 'Apex Logistics',
      vehicleNeeded: 'Tata Ace Gold',
      distanceKm: 25.0,
      etaMinutes: 45,
      contactName: 'Anand Kumar',
      contactPhone: '+919847112233',
      contactCompanyLabel: 'Operations',
      notes: 'Priority cargo',
      concernPending: false,
      concernReason: null,
      concernDescription: null,
      concernRaisedAt: null,
      startSelfiePath: 'selfies/start.jpg',
      dropOtp: '7412',
      startLatitude: 9.9400,
      startLongitude: 76.2750,
      startedAt: fifteenMinsAgo,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
      driver: {
        id: 'd1111111-1111-1111-1111-111111111111',
        driverCode: 'DRV-1001',
        fullName: 'Rajesh Nair',
        phone: '+919876500001',
        vehicleTypes: ['PICKUP'],
        fuelTypes: ['FUEL'],
        gearTypes: ['MANUAL'],
        status: 'ACTIVE',
      },
      order: {
        id: 'b1111111-1111-1111-1111-111111111111',
        code: 'ORD-20261025-0101',
        status: 'ACCEPTED',
        companyId: 'c1111111-1111-1111-1111-111111111111',
        company: {
          id: 'c1111111-1111-1111-1111-111111111111',
          companyName: 'Apex Logistics',
          contactPerson: 'Suresh Kumar',
          contactPhone: '+919447123456',
        },
        vehicle: {
          id: 'v1111111-1111-1111-1111-111111111111',
          makeAndModel: 'Tata Ace Gold',
          registrationNumber: 'KL-07-BB-1122',
          vehicleType: 'CAR',
          fuelType: 'DIESEL',
          transmission: 'MANUAL',
        },
      },
      concerns: [],
      ...overrides,
    };
  };

  beforeEach(() => {
    repository = new InMemoryAdminTelemetryRepository();
    const module = createAdminTelemetryModule(repository);
    app = createApp({ customAdminTelemetryModule: module });
  });

  describe('Authentication & RBAC Invariants', () => {
    it('rejects unauthenticated requests with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/v1/staff/trips/live');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(res.body.error.message).toMatch(/sign in|Invalid credntials/i);
    });

    it('rejects malformed Bearer tokens with 401 Unauthorized', async () => {
      const res = await request(app)
        .get('/api/v1/staff/trips/live')
        .set('Authorization', 'Bearer invalid-token-string');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(res.body.error.message).toMatch(/sign in|Invalid credntials/i);
    });

    it('rejects non-admin role tokens (e.g. DRIVER) with 403 Forbidden', async () => {
      const driverToken = generateDriverToken();
      const res = await request(app)
        .get('/api/v1/staff/trips/live')
        .set('Authorization', `Bearer ${driverToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(res.body.error.message).toBe('You do not have permission to do that.');
    });

    it('permits authorized ADMIN tokens', async () => {
      const adminToken = generateAdminToken('ADMIN', false);
      const res = await request(app)
        .get('/api/v1/staff/trips/live')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
    });
  });

  describe('GET /api/v1/staff/trips/live - Validation & Responses', () => {
    it('returns 200 with standard JSON envelope, summary counters, and live trips list', async () => {
      const sample = createSampleRecord();
      repository.addTrip(sample);

      const adminToken = generateAdminToken();
      const res = await request(app)
        .get('/api/v1/staff/trips/live')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.statusCode).toBe(200);
      expect(res.body.message).toBe('Live ongoing trips retrieved successfully.');
      expect(res.body.data).toBeDefined();
      expect(res.body.data.summary).toEqual({
        totalOngoing: 1,
        totalAssigned: 0,
        totalWithConcerns: 0,
        totalDelayed: 0,
      });
      expect(res.body.data.pagination).toEqual({
        total: 1,
        page: 1,
        limit: 50,
        totalPages: 1,
      });
      expect(res.body.data.trips).toHaveLength(1);

      const trip = res.body.data.trips[0];
      expect(trip.id).toBe(sample.id);
      expect(trip.code).toBe('TRP-20261025-0101');
      expect(trip.driver.fullName).toBe('Rajesh Nair');
      expect(trip.vehicle.registrationNumber).toBe('KL-07-BB-1122');
      expect(trip.route.pickupAddress).toBe('Willingdon Island, Kochi');
      expect(trip.dropOtp).toBe('7412');

      // Verify zero credential leakage
      expect(trip.driver.passwordHash).toBeUndefined();
      expect(trip.company.passwordHash).toBeUndefined();
    });

    it('rejects invalid query parameters with 400 VALIDATION_ERROR due to .strict()', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .get('/api/v1/staff/trips/live?unexpectedField=maliciousPayload')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid status filter with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .get('/api/v1/staff/trips/live?status=COMPLETED')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid UUID for companyId filter with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .get('/api/v1/staff/trips/live?companyId=not-a-uuid')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('supports status query filtering (ASSIGNED vs ONGOING vs ALL_ACTIVE)', async () => {
      const ongoingTrip = createSampleRecord({ id: 'a1111111-1111-1111-1111-111111111111', status: 'ONGOING' });
      const assignedTrip = createSampleRecord({ id: 'a2222222-2222-2222-2222-222222222222', status: 'ASSIGNED', startedAt: null });
      repository.seedTrips([ongoingTrip, assignedTrip]);

      const adminToken = generateAdminToken();

      const ongoingRes = await request(app)
        .get('/api/v1/staff/trips/live?status=ONGOING')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(ongoingRes.status).toBe(200);
      expect(ongoingRes.body.data.trips).toHaveLength(1);
      expect(ongoingRes.body.data.trips[0].status).toBe('ONGOING');

      const assignedRes = await request(app)
        .get('/api/v1/staff/trips/live?status=ASSIGNED')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(assignedRes.status).toBe(200);
      expect(assignedRes.body.data.trips).toHaveLength(1);
      expect(assignedRes.body.data.trips[0].status).toBe('ASSIGNED');

      const allActiveRes = await request(app)
        .get('/api/v1/staff/trips/live?status=ALL_ACTIVE')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(allActiveRes.status).toBe(200);
      expect(allActiveRes.body.data.trips).toHaveLength(2);
    });

    it('supports search query filter across drivers and routes', async () => {
      const trip1 = createSampleRecord({
        id: 'a1111111-1111-1111-1111-111111111111',
        pickupAddress: 'Ernakulam South Station',
        driver: {
          id: 'd1111111-1111-1111-1111-111111111111',
          driverCode: 'DRV-1001',
          fullName: 'Arun Gopal',
          phone: '+919876500001',
          vehicleTypes: ['PICKUP'],
          fuelTypes: ['FUEL'],
          gearTypes: ['MANUAL'],
          status: 'ACTIVE',
        },
      });
      repository.seedTrips([trip1]);

      const adminToken = generateAdminToken();
      const res = await request(app)
        .get('/api/v1/staff/trips/live?search=Arun')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.trips).toHaveLength(1);
      expect(res.body.data.trips[0].driver.fullName).toBe('Arun Gopal');
    });
  });

  describe('GET /api/v1/staff/trips/live/:id - Single Trip Inspection', () => {
    it('returns 200 with complete live trip telemetry details', async () => {
      const sample = createSampleRecord({ id: 'a5555555-5555-5555-5555-555555555555' });
      repository.addTrip(sample);

      const adminToken = generateAdminToken();
      const res = await request(app)
        .get(`/api/v1/staff/trips/live/${sample.id}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(sample.id);
      expect(res.body.data.telemetry).toBeDefined();
      expect(res.body.data.timing).toBeDefined();
    });

    it('returns 404 NOT_FOUND when trip does not exist', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .get('/api/v1/staff/trips/live/a0000000-0000-0000-0000-000000000404')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 400 VALIDATION_ERROR when ID is not a valid UUID', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .get('/api/v1/staff/trips/live/invalid-uuid-format')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('GET /api/v1/staff/trips - Trips Management List', () => {
    it('supports ALL, STARTED, COMPLETED, ASSIGNED, and UNASSIGNED status filters', async () => {
      const ongoingTrip = createSampleRecord({ id: 'a1111111-1111-1111-1111-111111111111', status: 'ONGOING' });
      const assignedTrip = createSampleRecord({ id: 'a2222222-2222-2222-2222-222222222222', status: 'ASSIGNED', startedAt: null });
      const closedTrip = createSampleRecord({ id: 'a3333333-3333-3333-3333-333333333333', status: 'CLOSED' });
      repository.seedTrips([ongoingTrip, assignedTrip, closedTrip]);

      const adminToken = generateAdminToken();

      const allWithCompleted = await request(app)
        .get('/api/v1/staff/trips?status=ALL&includeCompleted=true&limit=25')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(allWithCompleted.status).toBe(200);
      expect(allWithCompleted.body.data.trips).toHaveLength(3);

      const startedRes = await request(app)
        .get('/api/v1/staff/trips?status=STARTED')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(startedRes.status).toBe(200);
      expect(startedRes.body.data.trips).toHaveLength(1);
      expect(startedRes.body.data.trips[0].status).toBe('ONGOING');

      const completedRes = await request(app)
        .get('/api/v1/staff/trips?status=COMPLETED&includeCompleted=true')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(completedRes.status).toBe(200);
      expect(completedRes.body.data.trips).toHaveLength(1);
      expect(completedRes.body.data.trips[0].status).toBe('CLOSED');

      const unassignedRes = await request(app)
        .get('/api/v1/staff/trips?status=UNASSIGNED')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(unassignedRes.status).toBe(200);
      expect(unassignedRes.body.data.trips).toHaveLength(0);
    });

    it('rejects unrecognized regions query param with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .get('/api/v1/staff/trips?status=ALL&regions=Kochi,Angamaly')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
