/**
 * ==============================================================================
 * Admin Recovery HTTP Routes Integration Tests — Rescue Trip Desk (ADM-029 / US-065)
 * File: tests/integration/admin-recovery.recover.routes.test.ts
 *
 * Validates HTTP route handling, RBAC, input validation, and standard envelopes.
 * Adheres strictly to GEMINI.md Commandment 1 (Zero-Defect Automated Tests).
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { InMemoryAdminRecoveryRepository } from '../helpers/in-memory-admin-recovery.repository.js';
import { createAdminRecoveryModule } from '../../src/modules/admin-recovery/index.js';
import {
  AdminTripRecoveryEntity,
  RescueDriverSummaryDto,
} from '../../src/modules/admin-recovery/types/admin-recovery.types.js';
import { env } from '../../src/config/env.config.js';

describe('Admin Recovery — POST /api/v1/staff/trips/:id/recover Routes (ADM-029)', () => {
  let repository: InMemoryAdminRecoveryRepository;
  let app: any;

  const jwtSecret =
    env.JWT_ACCESS_SECRET ||
    process.env.JWT_SECRET ||
    'hired-default-dev-jwt-secret-2026';

  const generateToken = (payload: { id: string; role?: string; isSuperAdmin?: boolean }) => {
    return jwt.sign(
      {
        sub: payload.id,
        id: payload.id,
        role: payload.role || 'SUPER_ADMIN',
        isSuperAdmin: payload.isSuperAdmin ?? false,
      },
      jwtSecret,
      { expiresIn: '1h' }
    );
  };

  const adminToken = generateToken({
    id: 'a1111111-1111-1111-1111-111111111111',
    role: 'SUPER_ADMIN',
  });

  const dispatcherToken = generateToken({
    id: 'a2222222-2222-2222-2222-222222222222',
    role: 'ADMIN',
  });

  const financeToken = generateToken({
    id: 'a3333333-3333-3333-3333-333333333333',
    role: 'ADMIN',
  });

  const driverToken = generateToken({
    id: 'd1111111-1111-1111-1111-111111111111',
    role: 'DRIVER',
  });

  const companyToken = generateToken({
    id: 'c1111111-1111-1111-1111-111111111111',
    role: 'COMPANY_ADMIN',
  });

  const validParentTripId = 'e0000000-0000-0000-0000-000000000001';
  const originalDriverId = 'd0000000-0000-0000-0000-000000000001';
  const validRescueDriverId = 'd0000000-0000-0000-0000-000000000002';
  const busyRescueDriverId = 'd0000000-0000-0000-0000-000000000003';
  const suspendedRescueDriverId = 'd0000000-0000-0000-0000-000000000004';

  const mockInterruptedTrip: AdminTripRecoveryEntity = {
    id: validParentTripId,
    code: 'TRP-20261023-1001',
    orderId: 'b0000000-0000-0000-0000-000000000001',
    driverId: originalDriverId,
    status: 'INTERRUPTED',
    scheduledAt: new Date('2026-10-23T08:00:00Z'),
    startedAt: new Date('2026-10-23T08:30:00Z'),
    endedAt: null,
    pickupLatitude: 12.9716,
    pickupLongitude: 77.5946,
    destinationLatitude: 13.0827,
    destinationLongitude: 80.2707,
    pickupAddress: 'Warehouse A, Bangalore',
    dropAddress: 'Distribution Hub B, Chennai',
    strandedLatitude: 12.8392,
    strandedLongitude: 77.6711,
    requiresRescueDriver: true,
    interruptionReason: 'Transmission failure',
    interruptedAt: new Date('2026-10-23T09:15:00Z'),
    dispositionCode: null,
    cargoStatus: null,
    parentTripId: null,
    notes: '[2026-10-23T09:15:00Z] Trip marked INTERRUPTED by dispatcher.',
    dropOtp: null,
    closureNote: null,
    createdAt: new Date('2026-10-23T07:45:00Z'),
    updatedAt: new Date('2026-10-23T09:15:00Z'),
  };

  const validRescueDriver: RescueDriverSummaryDto = {
    id: validRescueDriverId,
    fullName: 'Suresh Kumar',
    phone: '+919876543210',
    driverCode: 'DRV-1002',
    vehicleNumber: 'KA-01-AB-9999',
    status: 'ACTIVE',
  };

  const busyRescueDriver: RescueDriverSummaryDto = {
    id: busyRescueDriverId,
    fullName: 'Ramesh Patel',
    phone: '+919876543211',
    driverCode: 'DRV-1003',
    vehicleNumber: 'KA-01-AB-8888',
    status: 'ACTIVE',
  };

  const suspendedRescueDriver: RescueDriverSummaryDto = {
    id: suspendedRescueDriverId,
    fullName: 'Vijay Singh',
    phone: '+919876543212',
    driverCode: 'DRV-1004',
    vehicleNumber: 'KA-01-AB-7777',
    status: 'SUSPENDED',
  };

  beforeEach(() => {
    repository = new InMemoryAdminRecoveryRepository();
    repository.seedTrip(mockInterruptedTrip);
    repository.seedDriver(validRescueDriver);
    repository.seedDriver(busyRescueDriver);
    repository.seedDriver(suspendedRescueDriver);

    // Mark busy driver as engaged on an ongoing trip
    repository.seedBusyDriver(busyRescueDriverId);

    const module = createAdminRecoveryModule(repository);
    app = createApp({ customAdminRecoveryModule: module });
  });

  describe('Suite 1: Authentication & RBAC Enforcement', () => {
    it('should return 401 Unauthorized when no Authorization header is present', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .send({ rescueDriverId: validRescueDriverId });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
    });

    it('should return 403 Forbidden when authenticated as DRIVER', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${driverToken}`)
        .send({ rescueDriverId: validRescueDriverId });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('should return 403 Forbidden when authenticated as COMPANY_ADMIN', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${companyToken}`)
        .send({ rescueDriverId: validRescueDriverId });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });

    it('should allow ADMIN past RBAC then soft-reject recover (linkage removed)', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ rescueDriverId: validRescueDriverId, notes: 'Dispatched nearby backup driver' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain(
        'Rescue recovery trip spawning is unavailable: parent/rescue trip linkage has been removed'
      );
    });

    it('should allow ADMIN past RBAC then soft-reject recover using a distinct session', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${financeToken}`)
        .send({ rescueDriverId: validRescueDriverId });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain(
        'Rescue recovery trip spawning is unavailable: parent/rescue trip linkage has been removed'
      );
    });
  });

  describe('Suite 2: Input Validation & Boundary Constraints', () => {
    it('should return 400 VALIDATION_ERROR when trip ID is not a valid UUID', async () => {
      const response = await request(app)
        .post('/api/v1/staff/trips/invalid-uuid-format/recover')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rescueDriverId: validRescueDriverId });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return 400 VALIDATION_ERROR when rescueDriverId is missing', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return 400 VALIDATION_ERROR when rescueDriverId is not a valid UUID', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rescueDriverId: 'not-a-valid-uuid' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });

    it('should return 400 VALIDATION_ERROR when body contains unknown properties (strict check)', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          rescueDriverId: validRescueDriverId,
          maliciousField: 'exploit',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
    });
  });

  describe('Suite 3: Domain Invariants & Business Logic', () => {
    it('should return 404 NOT_FOUND when parent trip does not exist', async () => {
      const missingTripId = 'e9999999-9999-9999-9999-999999999999';
      const response = await request(app)
        .post(`/api/v1/staff/trips/${missingTripId}/recover`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rescueDriverId: validRescueDriverId });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain('Trip not found');
    });

    it('should return 400 BAD_REQUEST (soft-disabled) when parent trip is not in INTERRUPTED status', async () => {
      const ongoingTripId = 'e0000000-0000-0000-0000-000000000099';
      repository.seedTrip({
        ...mockInterruptedTrip,
        id: ongoingTripId,
        status: 'ONGOING',
      });

      const response = await request(app)
        .post(`/api/v1/staff/trips/${ongoingTripId}/recover`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rescueDriverId: validRescueDriverId });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain(
        'Rescue recovery trip spawning is unavailable: parent/rescue trip linkage has been removed'
      );
    });

    it('should return 400 BAD_REQUEST (soft-disabled) when rescue driver does not exist', async () => {
      const nonExistentDriverId = 'd9999999-9999-9999-9999-999999999999';
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rescueDriverId: nonExistentDriverId });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain(
        'Rescue recovery trip spawning is unavailable: parent/rescue trip linkage has been removed'
      );
    });

    it('should return 400 BAD_REQUEST (soft-disabled) when rescue driver is the same as the original driver', async () => {
      repository.seedDriver({
        id: originalDriverId,
        fullName: 'Original Driver',
        phone: '+919999999999',
        driverCode: 'DRV-1001',
        vehicleNumber: 'KA-01-XX-0001',
        status: 'ACTIVE',
      });

      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rescueDriverId: originalDriverId });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain(
        'Rescue recovery trip spawning is unavailable: parent/rescue trip linkage has been removed'
      );
    });

    it('should return 400 BAD_REQUEST (soft-disabled) when rescue driver is suspended or inactive', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rescueDriverId: suspendedRescueDriverId });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain(
        'Rescue recovery trip spawning is unavailable: parent/rescue trip linkage has been removed'
      );
    });

    it('should return 400 BAD_REQUEST (soft-disabled) when rescue driver is already assigned to an ongoing trip', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ rescueDriverId: busyRescueDriverId });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain(
        'Rescue recovery trip spawning is unavailable: parent/rescue trip linkage has been removed'
      );
    });

    it('should soft-reject recover with 400 instead of spawning a rescue trip', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/trips/${validParentTripId}/recover`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          rescueDriverId: validRescueDriverId,
          notes: 'Driver dispatched with heavy tow truck.',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain(
        'Rescue recovery trip spawning is unavailable: parent/rescue trip linkage has been removed'
      );
    });
  });
});
