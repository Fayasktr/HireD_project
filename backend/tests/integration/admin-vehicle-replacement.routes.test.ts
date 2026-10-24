/**
 * ==============================================================================
 * Integration Tests: Admin Vehicle Replacement API Routes (ADM-021 / US-051)
 * File: tests/integration/admin-vehicle-replacement.routes.test.ts
 *
 * Validates HTTP transport, RBAC auth, boundary input validation with Zod .strict(),
 * standard response envelopes, domain invariants, IDOR defenses, and zero credential leakage.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminTelemetryModule } from '../../src/modules/admin-telemetry/index.js';
import { InMemoryAdminTelemetryRepository } from '../helpers/in-memory-admin-telemetry.repository.js';
import { InMemoryAdminVehicleReplacementRepository } from '../helpers/in-memory-admin-vehicle-replacement.repository.js';
import {
  TripForReplacementRecord,
  VehicleForReplacementRecord,
} from '../../src/modules/admin-telemetry/types/admin-vehicle-replacement.types.js';
import { env } from '../../src/config/env.config.js';

describe('Admin Vehicle Replacement API Routes Integration Tests (ADM-021 / US-051)', () => {
  let telemetryRepo: InMemoryAdminTelemetryRepository;
  let vehicleReplacementRepo: InMemoryAdminVehicleReplacementRepository;
  let app: any;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const validCompanyId = 'c1111111-1111-1111-1111-111111111111';
  const otherCompanyId = 'c2222222-2222-2222-2222-222222222222';

  const ongoingTripId = 'a1111111-1111-1111-1111-111111111111';
  const assignedTripId = 'a2222222-2222-2222-2222-222222222222';
  const closedTripId = 'a3333333-3333-3333-3333-333333333333';
  const nonExistentTripId = '00000000-0000-0000-0000-000000000404';

  const orderId = 'b1111111-1111-1111-1111-111111111111';
  const currentVehicleId = 'e1111111-1111-1111-1111-111111111111';
  const replacementVehicleId = 'e2222222-2222-2222-2222-222222222222';
  const otherCompanyVehicleId = 'e3333333-3333-3333-3333-333333333333';
  const engagedVehicleId = 'e4444444-4444-4444-4444-444444444444';
  const softDeletedVehicleId = 'e5555555-5555-5555-5555-555555555555';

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

  const createSampleTrip = (overrides: Partial<TripForReplacementRecord> = {}): TripForReplacementRecord => ({
    id: ongoingTripId,
    code: 'TRP-20261025-0101',
    status: 'ONGOING',
    driverId: 'd1111111-1111-1111-1111-111111111111',
    orderId,
    vehicleNeeded: 'Tata Ace Gold',
    notes: 'Priority cargo load',
    startLatitude: 9.9312,
    startLongitude: 76.2673,
    pickupLatitude: 9.9312,
    pickupLongitude: 76.2673,
    order: {
      id: orderId,
      code: 'ORD-20261025-0101',
      companyId: validCompanyId,
      vehicleId: currentVehicleId,
      vehicle: {
        id: currentVehicleId,
        registrationNumber: 'KL-07-AA-1122',
        makeAndModel: 'Tata Ace Gold',
      },
    },
    ...overrides,
  });

  const createSampleVehicle = (overrides: Partial<VehicleForReplacementRecord> = {}): VehicleForReplacementRecord => ({
    id: replacementVehicleId,
    companyId: validCompanyId,
    makeAndModel: 'Mahindra Bolero Maxi Truck',
    registrationNumber: 'KL-07-BB-3344',
    transmission: 'MANUAL',
    fuelType: 'DIESEL',
    vehicleType: 'VAN',
    isAvailable: true,
    deletedAt: null,
    ...overrides,
  });

  beforeEach(() => {
    telemetryRepo = new InMemoryAdminTelemetryRepository();
    vehicleReplacementRepo = new InMemoryAdminVehicleReplacementRepository();

    // Seed Trips
    vehicleReplacementRepo.seedTrip(createSampleTrip());
    vehicleReplacementRepo.seedTrip(
      createSampleTrip({
        id: assignedTripId,
        code: 'TRP-20261025-0102',
        status: 'ASSIGNED',
        orderId: 'b2222222-2222-2222-2222-222222222222',
      })
    );
    vehicleReplacementRepo.seedTrip(
      createSampleTrip({
        id: closedTripId,
        code: 'TRP-20261025-0103',
        status: 'CLOSED',
        orderId: 'b3333333-3333-3333-3333-333333333333',
      })
    );

    // Seed Vehicles
    vehicleReplacementRepo.seedVehicle(createSampleVehicle());
    vehicleReplacementRepo.seedVehicle(
      createSampleVehicle({
        id: currentVehicleId,
        registrationNumber: 'KL-07-AA-1122',
        makeAndModel: 'Tata Ace Gold',
      })
    );
    vehicleReplacementRepo.seedVehicle(
      createSampleVehicle({
        id: otherCompanyVehicleId,
        companyId: otherCompanyId,
        registrationNumber: 'KL-07-XX-9999',
        makeAndModel: 'Eicher Pro 2049',
      })
    );
    vehicleReplacementRepo.seedVehicle(
      createSampleVehicle({
        id: engagedVehicleId,
        registrationNumber: 'KL-07-EE-4444',
        makeAndModel: 'Ashok Leyland Dost',
      })
    );
    vehicleReplacementRepo.seedVehicle(
      createSampleVehicle({
        id: softDeletedVehicleId,
        registrationNumber: 'KL-07-DD-5555',
        makeAndModel: 'Force Traveller',
        deletedAt: new Date(),
      })
    );

    // Seed active trip for engaged vehicle
    vehicleReplacementRepo.seedTrip(
      createSampleTrip({
        id: 'a9999999-9999-9999-9999-999999999999',
        code: 'TRP-20261025-9999',
        status: 'ONGOING',
        order: {
          id: 'b9999999-9999-9999-9999-999999999999',
          code: 'ORD-20261025-9999',
          companyId: validCompanyId,
          vehicleId: engagedVehicleId,
        },
      })
    );

    const module = createAdminTelemetryModule(
      telemetryRepo,
      undefined,
      vehicleReplacementRepo
    );
    app = createApp({ customAdminTelemetryModule: module });
  });

  describe('1. Authentication & RBAC Invariants', () => {
    it('rejects unauthenticated requests with 401 Unauthorized', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Engine coolant leaking rapidly on state highway',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects malformed Bearer tokens with 401 Unauthorized', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', 'Bearer corrupt-or-invalid-jwt-token')
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Engine coolant leaking rapidly on state highway',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects non-admin role tokens (e.g. DRIVER) with 403 Forbidden', async () => {
      const driverToken = generateDriverToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${driverToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Engine coolant leaking rapidly on state highway',
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(res.body.error.message).toBe('You do not have permission to do that.');
    });

    it('permits authorized DISPATCHER admin tokens', async () => {
      const dispatcherToken = generateAdminToken('DISPATCHER', false);
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Engine coolant leaking rapidly on state highway',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data).toBeDefined();
    });
  });

  describe('2. HTTP Input & Strict Boundary Validation (400 Bad Request)', () => {
    it('rejects non-UUID trip ID in URL route param with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch('/api/v1/admin/trips/not-a-valid-uuid/replace-vehicle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Valid reason of adequate length',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects non-UUID newVehicleId in request body with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: 'non-uuid-vehicle-id',
          reason: 'Valid reason of adequate length',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects reason shorter than 10 characters with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Short',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toMatch(/at least 10 characters/i);
    });

    it('rejects reason longer than 500 characters with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'x'.repeat(501),
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toMatch(/must not exceed 500 characters/i);
    });

    it('rejects payload with unexpected extra fields due to .strict() schema enforcement', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Valid reason of adequate length',
          unrecognizedField: 'malicious-data-injection',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects out-of-bounds stranded coordinates with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Valid reason of adequate length',
          strandedLatitude: 95.0, // Invalid: > 90
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('3. Domain Invariants & Business Rule Violations', () => {
    it('returns 404 NOT_FOUND if the trip does not exist', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${nonExistentTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Engine breakdown on highway',
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toBe('Trip not found');
    });

    it('returns 404 NOT_FOUND if the replacement vehicle does not exist', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: '00000000-0000-0000-0000-000000000404',
          reason: 'Engine breakdown on highway',
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toBe('Replacement vehicle not found');
    });

    it('returns 404 NOT_FOUND if replacement vehicle is soft-deleted', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: softDeletedVehicleId,
          reason: 'Engine breakdown on highway',
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toBe('Replacement vehicle not found');
    });

    it('returns 400 BAD_REQUEST if trip status is ASSIGNED (Invariant 1)', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${assignedTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Attempting mid-transit swap before departure',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe('Only in-transit ongoing trips can undergo mid-transit vehicle replacement');
    });

    it('returns 400 BAD_REQUEST if trip status is CLOSED (Invariant 1)', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${closedTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Attempting vehicle replacement on completed trip',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe('Only in-transit ongoing trips can undergo mid-transit vehicle replacement');
    });

    it('returns 400 BAD_REQUEST if replacement vehicle belongs to another company (Invariant 2 - IDOR Defense)', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: otherCompanyVehicleId,
          reason: 'Attempting cross-tenant vehicle assignment',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe('Replacement vehicle does not belong to the company associated with this trip');
    });

    it('returns 400 BAD_REQUEST if replacement vehicle is identical to current vehicle (Invariant 3)', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: currentVehicleId,
          reason: 'Attempting to replace with the exact same vehicle',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe('Replacement vehicle cannot be the same as the currently assigned vehicle');
    });

    it('returns 400 BAD_REQUEST if replacement vehicle is engaged in another active trip (Invariant 3)', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: engagedVehicleId,
          reason: 'Attempting to allocate a vehicle currently in transit',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe('Replacement vehicle is currently engaged in another active trip');
    });
  });

  describe('4. Happy Path Execution & Sanitized Responses (200 OK)', () => {
    it('successfully executes atomic vehicle replacement with custom stranded coordinates', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Severe suspension issue encountered near Edappally flyover',
          strandedLatitude: 10.025,
          strandedLongitude: 76.308,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.statusCode).toBe(200);
      expect(res.body.message).toBe('Mid-transit vehicle replaced successfully.');
      expect(res.body.data).toBeDefined();

      const data = res.body.data;
      expect(data.tripId).toBe(ongoingTripId);
      expect(data.tripCode).toBe('TRP-20261025-0101');
      expect(data.orderId).toBe(orderId);
      expect(data.status).toBe('ONGOING');
      expect(data.reason).toBe('Severe suspension issue encountered near Edappally flyover');
      expect(data.strandedCoordinates).toEqual({
        latitude: 10.025,
        longitude: 76.308,
      });

      expect(data.previousVehicle).toEqual({
        id: currentVehicleId,
        registrationNumber: 'KL-07-AA-1122',
        makeAndModel: 'Tata Ace Gold',
      });

      expect(data.newVehicle).toEqual({
        id: replacementVehicleId,
        registrationNumber: 'KL-07-BB-3344',
        makeAndModel: 'Mahindra Bolero Maxi Truck',
        vehicleType: 'VAN',
        fuelType: 'DIESEL',
        transmission: 'MANUAL',
      });

      expect(data.replacedAt).toBeDefined();
      expect(new Date(data.replacedAt).getTime()).not.toBeNaN();

      // Invariant 5: Zero Credential Leakage
      expect(data.newVehicle.passwordHash).toBeUndefined();
      expect(data.previousVehicle?.passwordHash).toBeUndefined();
    });

    it('successfully executes atomic vehicle replacement with fallback trip coordinates when omitted', async () => {
      const adminToken = generateAdminToken();
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${ongoingTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Transmission failure on bypass route',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.strandedCoordinates).toEqual({
        latitude: 9.9312,
        longitude: 76.2673,
      });
    });
  });
});
