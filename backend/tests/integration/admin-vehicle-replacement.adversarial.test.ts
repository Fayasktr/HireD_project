/**
 * ==============================================================================
 * Adversarial QA & Bug Bounty Penetration Test Suite
 * Domain: Mid-Transit Vehicle Replacement Desk (ADM-021 / US-051)
 * Endpoint: PATCH /api/v1/admin/trips/:id/replace-vehicle
 * File: tests/integration/admin-vehicle-replacement.adversarial.test.ts
 *
 * Exhaustive attack vector testing covering 4 penetration test suites:
 * - Suite 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 3: Domain Invariants, State Subversion & Edge Cases
 * - Suite 4: HTTP Method Invariants & Malicious Payloads
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminTelemetryModule } from '../../src/modules/admin-telemetry/index.js';
import { InMemoryAdminTelemetryRepository } from '../helpers/in-memory-admin-telemetry.repository.js';
import { InMemoryAdminVehicleReplacementRepository } from '../helpers/in-memory-admin-vehicle-replacement.repository.js';
import { env } from '../../src/config/env.config.js';
import {
  TripForReplacementRecord,
  VehicleForReplacementRecord,
} from '../../src/modules/admin-telemetry/types/admin-vehicle-replacement.types.js';

describe('Adversarial QA & Security Penetration Suite: Mid-Transit Vehicle Replacement (ADM-021 / US-051)', () => {
  let telemetryRepo: InMemoryAdminTelemetryRepository;
  let repository: InMemoryAdminVehicleReplacementRepository;
  let app: any;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const defaultAdminId = 'a0000000-0000-4000-a000-000000000001';
  const validCompanyId = 'c1111111-1111-4111-a111-111111111111';
  const otherCompanyId = 'c2222222-2222-4222-a222-222222222222';

  const validTripId = 'a1111111-1111-4111-a111-111111111111';
  const validOrderId = 'b1111111-1111-4111-a111-111111111111';
  const currentVehicleId = 'd1111111-1111-4111-a111-111111111111';
  const replacementVehicleId = 'e2222222-2222-4222-a222-222222222222';
  const crossCompanyVehicleId = 'e3333333-3333-4333-a333-333333333333';
  const engagedVehicleId = 'e4444444-4444-4444-a444-444444444444';
  const softDeletedVehicleId = 'e5555555-5555-4555-a555-555555555555';

  const generateToken = (
    payloadOverrides: Record<string, any> = {},
    options: jwt.SignOptions = { expiresIn: '15m' },
    secret = jwtSecret
  ) => {
    return jwt.sign(
      {
        sub: defaultAdminId,
        email: 'ops.admin@hired.com',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
        ...payloadOverrides,
      },
      secret,
      options
    );
  };

  const adminToken = generateToken();

  const createSampleTrip = (overrides: Partial<TripForReplacementRecord> = {}): TripForReplacementRecord => ({
    id: validTripId,
    code: 'TRP-20261025-001',
    status: 'ONGOING',
    driverId: 'd0000000-0000-4000-a000-000000000001',
    orderId: validOrderId,
    vehicleNeeded: 'Tata Ace Gold',
    notes: 'Fragile cargo on board.',
    startLatitude: 9.9312,
    startLongitude: 76.2673,
    pickupLatitude: 9.9300,
    pickupLongitude: 76.2600,
    order: {
      id: validOrderId,
      code: 'ORD-20261025-001',
      companyId: validCompanyId,
      vehicleId: currentVehicleId,
      vehicle: {
        id: currentVehicleId,
        registrationNumber: 'KL-07-AA-1001',
        makeAndModel: 'Tata Ace Gold',
      },
    },
    ...overrides,
  });

  const createSampleVehicle = (overrides: Partial<VehicleForReplacementRecord> = {}): VehicleForReplacementRecord => ({
    id: replacementVehicleId,
    companyId: validCompanyId,
    makeAndModel: 'Mahindra Bolero Maxi Truck',
    registrationNumber: 'KL-07-BB-2002',
    transmission: 'MANUAL',
    fuelType: 'DIESEL',
    vehicleType: 'VAN',
    isAvailable: true,
    deletedAt: null,
    ...overrides,
  });

  const validPayload = {
    newVehicleId: replacementVehicleId,
    reason: 'Radiator overheating and engine stalled on expressway',
    strandedLatitude: 9.9400,
    strandedLongitude: 76.2750,
  };

  beforeEach(() => {
    telemetryRepo = new InMemoryAdminTelemetryRepository();
    repository = new InMemoryAdminVehicleReplacementRepository();
    const telemetryModule = createAdminTelemetryModule(telemetryRepo, undefined, repository);
    app = createApp({ customAdminTelemetryModule: telemetryModule });

    // Seed baseline valid trip and vehicles
    repository.seedTrip(createSampleTrip());
    repository.seedVehicle(
      createSampleVehicle({
        id: currentVehicleId,
        makeAndModel: 'Tata Ace Gold',
        registrationNumber: 'KL-07-AA-1001',
      })
    );
    repository.seedVehicle(createSampleVehicle());
    repository.seedVehicle(
      createSampleVehicle({
        id: crossCompanyVehicleId,
        companyId: otherCompanyId,
        registrationNumber: 'KL-07-XX-9999',
        makeAndModel: 'Eicher Pro 2049',
      })
    );
    repository.seedVehicle(
      createSampleVehicle({
        id: engagedVehicleId,
        registrationNumber: 'KL-07-EE-4444',
        makeAndModel: 'Ashok Leyland Dost',
      })
    );
    repository.seedVehicle(
      createSampleVehicle({
        id: softDeletedVehicleId,
        registrationNumber: 'KL-07-DD-5555',
        makeAndModel: 'Force Traveller',
        deletedAt: new Date(),
      })
    );

    // Seed another ONGOING trip that is currently using engagedVehicleId
    repository.seedTrip(
      createSampleTrip({
        id: 'a9999999-9999-4999-a999-999999999999',
        code: 'TRP-20261025-099',
        status: 'ONGOING',
        orderId: 'b9999999-9999-4999-a999-999999999999',
        order: {
          id: 'b9999999-9999-4999-a999-999999999999',
          code: 'ORD-20261025-099',
          companyId: validCompanyId,
          vehicleId: engagedVehicleId,
          vehicle: {
            id: engagedVehicleId,
            registrationNumber: 'KL-07-EE-4444',
            makeAndModel: 'Ashok Leyland Dost',
          },
        },
      })
    );
  });

  // ============================================================================
  // SUITE 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering
  // ============================================================================
  describe('Suite 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering', () => {
    it('rejects malformed route param UUIDs with 400 VALIDATION_ERROR', async () => {
      const malformedTripIds = [
        'not-a-uuid',
        '12345',
        'a1111111-1111-4111-a111',
        'undefined',
        'null',
        'a1111111-1111-4111-a111-11111111111g', // 'g' is not valid hex
      ];

      for (const tripId of malformedTripIds) {
        const res = await request(app)
          .patch(`/api/v1/admin/trips/${tripId}/replace-vehicle`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(validPayload);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(res.body.error.message).toContain('Trip ID must be a valid RFC 4122 UUID');
      }
    });

    it('rejects URL-encoded whitespace route param with 400 VALIDATION_ERROR', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/trips/%20%20%20/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects malformed newVehicleId UUID formats with 400 VALIDATION_ERROR', async () => {
      const malformedVehicleIds = [
        'invalid-vehicle-uuid',
        '12345678',
        'e2222222-2222-4222-a222',
        '',
        12345,
        null,
      ];

      for (const newVehicleId of malformedVehicleIds) {
        const res = await request(app)
          .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            ...validPayload,
            newVehicleId,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects reason strings violating length boundaries (< 10 chars, > 500 chars, whitespace-only, non-string) with 400 VALIDATION_ERROR', async () => {
      const invalidReasons = [
        '', // Empty
        'Short', // 5 chars (< 10)
        '123456789', // 9 chars (< 10)
        '             ', // Whitespace only (trimmed to empty)
        'a'.repeat(501), // Exceeds 500 chars
        1234567890, // Non-string number
        { description: 'Engine broke down' }, // Non-string object
        ['Engine broke down'], // Array
      ];

      for (const reason of invalidReasons) {
        const res = await request(app)
          .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            ...validPayload,
            reason,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects stranded latitude and longitude coordinates violating geospatial bounds or non-numeric types with 400 VALIDATION_ERROR', async () => {
      const invalidCoordinates = [
        { strandedLatitude: -90.0001, strandedLongitude: 76.0 }, // Latitude < -90
        { strandedLatitude: 90.0001, strandedLongitude: 76.0 }, // Latitude > 90
        { strandedLatitude: 180.0, strandedLongitude: 76.0 }, // Latitude >> 90
        { strandedLatitude: 9.0, strandedLongitude: -180.0001 }, // Longitude < -180
        { strandedLatitude: 9.0, strandedLongitude: 180.0001 }, // Longitude > 180
        { strandedLatitude: 9.0, strandedLongitude: 360.0 }, // Longitude >> 180
        { strandedLatitude: '9.9312', strandedLongitude: 76.2673 }, // String type instead of number
        { strandedLatitude: 9.9312, strandedLongitude: '76.2673' }, // String type instead of number
      ];

      for (const coords of invalidCoordinates) {
        const res = await request(app)
          .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            ...validPayload,
            ...coords,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('strictly rejects mass-assignment and unknown parameter injection with 400 VALIDATION_ERROR', async () => {
      const massAssignmentPayloads = [
        { ...validPayload, isAdmin: true },
        { ...validPayload, role: 'SUPER_ADMIN' },
        { ...validPayload, status: 'COMPLETED' },
        { ...validPayload, isSuperAdmin: true },
        { ...validPayload, companyId: otherCompanyId },
        { ...validPayload, extraField: 'hacked' },
      ];

      for (const payload of massAssignmentPayloads) {
        const res = await request(app)
          .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(payload);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('detects and blocks prototype pollution attempts (__proto__, constructor.prototype) with 400 VALIDATION_ERROR without prototype tampering', async () => {
      const rawProtoPayload = JSON.stringify({
        ...validPayload,
        extraPollute: 'polluted',
      }).replace('"extraPollute":"polluted"', '"__proto__":{"polluted":true}');

      const resProto = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawProtoPayload);

      expect(resProto.status).toBe(400);
      expect(resProto.body.success).toBe(false);
      expect(resProto.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();

      const rawConstructorPayload = JSON.stringify({
        ...validPayload,
        extraPollute: 'polluted',
      }).replace('"extraPollute":"polluted"', '"constructor":{"prototype":{"polluted":true}}');

      const resConstructor = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawConstructorPayload);

      expect(resConstructor.status).toBe(400);
      expect(resConstructor.body.success).toBe(false);
      expect(resConstructor.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });
  });

  // ============================================================================
  // SUITE 2: Authentication, Authorization & RBAC Attack Vectors
  // ============================================================================
  describe('Suite 2: Authentication, Authorization & RBAC Attack Vectors', () => {
    it('rejects request with missing Authorization header with 401 UNAUTHORIZED', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .send(validPayload);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(res.body.error.message).toMatch(/sign in|Invalid credntials/i);
    });

    it('rejects malformed Authorization headers (Basic, empty Bearer, invalid format) with 401 UNAUTHORIZED', async () => {
      const malformedHeaders = [
        'Basic dXNlcjpwYXNzd29yZA==',
        'Token random-token-hash-1234',
        'Bearer',
        'Bearer ',
        'Bearer    ',
        'CustomAuth header-token',
        'Bearer invalid.jwt.format',
      ];

      for (const header of malformedHeaders) {
        const res = await request(app)
          .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
          .set('Authorization', header)
          .send(validPayload);

        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    });

    it('rejects expired, forged, or signature-tampered JWTs with 401 UNAUTHORIZED', async () => {
      // 1. Expired JWT
      const expiredToken = generateToken({}, { expiresIn: '-1s' });
      const resExpired = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${expiredToken}`)
        .send(validPayload);

      expect(resExpired.status).toBe(401);
      expect(resExpired.body.error.code).toBe('UNAUTHORIZED');

      // 2. Forged signature (signed with attacker secret)
      const forgedToken = generateToken({}, { expiresIn: '15m' }, 'attacker-forged-secret-key-999');
      const resForged = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${forgedToken}`)
        .send(validPayload);

      expect(resForged.status).toBe(401);
      expect(resForged.body.error.code).toBe('UNAUTHORIZED');

      // 3. Tampered signature payload
      const parts = adminToken.split('.');
      const tamperedToken = `${parts[0]}.${parts[1]}.tamperedSignature12345`;
      const resTampered = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${tamperedToken}`)
        .send(validPayload);

      expect(resTampered.status).toBe(401);
      expect(resTampered.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects privilege escalation from non-administrative roles (DRIVER, COMPANY_ADMIN, USER, GUEST) with 403 FORBIDDEN', async () => {
      const nonAdminRoles = ['DRIVER', 'COMPANY_ADMIN', 'USER', 'GUEST', 'CUSTOMER_SUPPORT'];

      for (const role of nonAdminRoles) {
        const token = generateToken({ role, isSuperAdmin: false });
        const res = await request(app)
          .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
          .set('Authorization', `Bearer ${token}`)
          .send(validPayload);

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('FORBIDDEN');
        expect(res.body.error.message).toContain('You do not have permission to do that');
      }
    });

    it('authorizes all legitimate administrative roles (SUPER_ADMIN, DISPATCHER, FINANCE_ADMIN, isSuperAdmin: true) with 200 OK', async () => {
      const authorizedRoles = [
        { role: 'SUPER_ADMIN', isSuperAdmin: true },
        { role: 'DISPATCHER', isSuperAdmin: false },
        { role: 'FINANCE_ADMIN', isSuperAdmin: false },
        { role: 'CUSTOM_AUDITOR', isSuperAdmin: true }, // isSuperAdmin bypass
      ];

      for (let i = 0; i < authorizedRoles.length; i++) {
        const authConfig = authorizedRoles[i];
        const token = generateToken(authConfig);

        // Create a distinct vehicle for each test iteration to avoid same-vehicle collision
        const iterVehicleId = `e2222222-2222-4222-a222-22222222222${i}`;
        repository.seedVehicle(
          createSampleVehicle({
            id: iterVehicleId,
            registrationNumber: `KL-07-BB-200${i}`,
          })
        );

        const res = await request(app)
          .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
          .set('Authorization', `Bearer ${token}`)
          .send({
            ...validPayload,
            newVehicleId: iterVehicleId,
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.tripId).toBe(validTripId);
        expect(res.body.data.newVehicle.id).toBe(iterVehicleId);
      }
    });
  });

  // ============================================================================
  // SUITE 3: Domain Invariants, State Subversion & Edge Cases
  // ============================================================================
  describe('Suite 3: Domain Invariants, State Subversion & Edge Cases', () => {
    it('returns 404 NOT_FOUND when the target trip does not exist', async () => {
      const nonExistentTripId = 'a0000000-0000-4000-a000-000000000099';
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${nonExistentTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toContain('Trip not found');
    });

    it('rejects vehicle replacement when trip status is not ONGOING (ASSIGNED, CLOSED, CANCELLED, MISSED, RELEASED) with 400 BAD_REQUEST', async () => {
      const nonOngoingStatuses = ['ASSIGNED', 'CLOSED', 'CANCELLED', 'MISSED', 'RELEASED'] as const;

      for (let i = 0; i < nonOngoingStatuses.length; i++) {
        const status = nonOngoingStatuses[i];
        const testTripId = `a1111111-1111-4111-a111-11111111119${i}`;
        repository.seedTrip(
          createSampleTrip({
            id: testTripId,
            status,
          })
        );

        const res = await request(app)
          .patch(`/api/v1/admin/trips/${testTripId}/replace-vehicle`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(validPayload);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('BAD_REQUEST');
        expect(res.body.error.message).toContain('Only in-transit ongoing trips can undergo mid-transit vehicle replacement');
      }
    });

    it('rejects vehicle replacement on a trip without an associated corporate order with 400 BAD_REQUEST', async () => {
      const noOrderTripId = 'a1111111-1111-4111-a111-111111111188';
      repository.seedTrip(
        createSampleTrip({
          id: noOrderTripId,
          orderId: null,
          order: null,
        })
      );

      const res = await request(app)
        .patch(`/api/v1/admin/trips/${noOrderTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Trip has no associated corporate order');
    });

    it('returns 404 NOT_FOUND when replacement vehicle does not exist or is soft-deleted', async () => {
      // 1. Non-existent vehicle
      const nonExistentVehicleId = 'e9999999-9999-4999-a999-999999999999';
      const resNonExistent = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validPayload,
          newVehicleId: nonExistentVehicleId,
        });

      expect(resNonExistent.status).toBe(404);
      expect(resNonExistent.body.error.code).toBe('NOT_FOUND');
      expect(resNonExistent.body.error.message).toContain('Replacement vehicle not found');

      // 2. Soft-deleted vehicle
      const resDeleted = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validPayload,
          newVehicleId: softDeletedVehicleId,
        });

      expect(resDeleted.status).toBe(404);
      expect(resDeleted.body.error.code).toBe('NOT_FOUND');
      expect(resDeleted.body.error.message).toContain('Replacement vehicle not found');
    });

    it('blocks Cross-Tenant IDOR attack when replacement vehicle belongs to a different company with 400 BAD_REQUEST', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validPayload,
          newVehicleId: crossCompanyVehicleId,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Replacement vehicle does not belong to the company associated with this trip');
    });

    it('rejects identity collision when replacement vehicle is identical to current vehicle with 400 BAD_REQUEST', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validPayload,
          newVehicleId: currentVehicleId, // Identity collision
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Replacement vehicle cannot be the same as the currently assigned vehicle');
    });

    it('rejects fleet availability concurrency collision when candidate vehicle is engaged on another active trip with 400 BAD_REQUEST', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validPayload,
          newVehicleId: engagedVehicleId, // Currently assigned to another ONGOING trip
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Replacement vehicle is currently engaged in another active trip');
    });

    it('correctly resolves stranded coordinates fallback to trip coordinates when coordinates are omitted from payload', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          newVehicleId: replacementVehicleId,
          reason: 'Engine transmission failure on coastal highway bypass',
          // strandedLatitude & strandedLongitude omitted
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      // Expected fallback to trip.startLatitude (9.9312) and trip.startLongitude (76.2673)
      expect(res.body.data.strandedCoordinates.latitude).toBe(9.9312);
      expect(res.body.data.strandedCoordinates.longitude).toBe(76.2673);
    });

    it('appends an immutable, structured audit trail log entry into trip notes preserving history', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(res.status).toBe(200);

      // Verify stored trip record notes in repository
      const updatedTrip = await repository.findTripForReplacement(validTripId);
      expect(updatedTrip).not.toBeNull();
      expect(updatedTrip!.notes).toContain('Fragile cargo on board.'); // Original note preserved
      expect(updatedTrip!.notes).toContain('Vehicle replaced from KL-07-AA-1001 (Tata Ace Gold) to KL-07-BB-2002 (Mahindra Bolero Maxi Truck)');
      expect(updatedTrip!.notes).toContain('Reason: Radiator overheating and engine stalled on expressway');
      expect(updatedTrip!.notes).toContain('Stranded coordinates: (9.940000, 76.275000)');
    });

    it('ensures zero credential leakage across response payload JSON tree', async () => {
      const res = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(validPayload);

      expect(res.status).toBe(200);

      const forbiddenKeys = [
        'password',
        'passwordhash',
        'tokenhash',
        'resettoken',
        'salt',
        'secret',
        'privatekey',
        'refreshtoken',
      ];

      function assertNoCredentialLeak(obj: any): void {
        if (!obj || typeof obj !== 'object') return;
        for (const [key, value] of Object.entries(obj)) {
          const lowerKey = key.toLowerCase();
          for (const forbidden of forbiddenKeys) {
            expect(lowerKey).not.toContain(forbidden);
          }
          if (typeof value === 'string') {
            expect(value).not.toMatch(/^\$argon2[id]?\$/);
            if (value.length === 64 && /^[0-9a-f]{64}$/i.test(value)) {
              throw new Error(`Potential credential/token hash leak in field '${key}': ${value}`);
            }
          } else if (typeof value === 'object') {
            assertNoCredentialLeak(value);
          }
        }
      }

      assertNoCredentialLeak(res.body);
    });
  });

  // ============================================================================
  // SUITE 4: HTTP Method Invariants & Malicious Payloads
  // ============================================================================
  describe('Suite 4: HTTP Method Invariants & Malicious Payloads', () => {
    it('strictly disallows POST, PUT, and DELETE methods returning 404 or 405 without mutating state', async () => {
      const httpMethods = ['post', 'put', 'delete'] as const;

      for (const method of httpMethods) {
        const res = await (request(app) as any)
          [method](`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(validPayload);

        expect([404, 405]).toContain(res.status);

        // Verify state did NOT mutate
        const trip = await repository.findTripForReplacement(validTripId);
        expect(trip!.order?.vehicleId).toBe(currentVehicleId);
      }
    });

    it('safely handles SQL Injection payloads in reason string as plain text without execution', async () => {
      const sqlInjectionReason = "Engine failure'; DROP TABLE trips; SELECT * FROM users WHERE '1'='1";

      const res = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validPayload,
          reason: sqlInjectionReason,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reason).toBe(sqlInjectionReason);

      const trip = await repository.findTripForReplacement(validTripId);
      expect(trip!.notes).toContain(sqlInjectionReason);
    });

    it('safely handles XSS script and HTML injection payloads in reason string without execution', async () => {
      const xssReason = '<script>alert("XSS")</script><img src=x onerror=alert(1)> Engine breakdown';

      const res = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validPayload,
          reason: xssReason,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reason).toBe(xssReason);
    });

    it('handles unicode, multilingual text, and emojis in reason string cleanly with 200 OK', async () => {
      const unicodeReason = 'Engine breakdown 🚨 overheating radiator ⚠️ urgent replacement: 故障 (broken) 🚒 വണ്ടി ബ്രേക്ക് ഡൗൺ ആയി';

      const res = await request(app)
        .patch(`/api/v1/admin/trips/${validTripId}/replace-vehicle`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          ...validPayload,
          reason: unicodeReason,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reason).toBe(unicodeReason);
    });
  });
});
