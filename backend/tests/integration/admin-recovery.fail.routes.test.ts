/**
 * ==============================================================================
 * Admin Recovery HTTP Routes Integration Tests — Fail Trip Desk (ADM-027 / US-063)
 * File: tests/integration/admin-recovery.fail.routes.test.ts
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
import { AdminTripRecoveryEntity } from '../../src/modules/admin-recovery/types/admin-recovery.types.js';
import { env } from '../../src/config/env.config.js';

describe('Admin Recovery — POST /api/v1/admin/trips/:id/fail Routes (ADM-027)', () => {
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
    role: 'DISPATCHER',
  });

  const financeToken = generateToken({
    id: 'a3333333-3333-3333-3333-333333333333',
    role: 'FINANCE_ADMIN',
  });

  const driverToken = generateToken({
    id: 'd1111111-1111-1111-1111-111111111111',
    role: 'DRIVER',
  });

  const companyToken = generateToken({
    id: 'c1111111-1111-1111-1111-111111111111',
    role: 'COMPANY_ADMIN',
  });

  const validTripId = 'e0000000-0000-0000-0000-000000000001';

  const mockOngoingTrip: AdminTripRecoveryEntity = {
    id: validTripId,
    code: 'TRP-20261023-0001',
    orderId: 'b0000000-0000-0000-0000-000000000001',
    driverId: 'd0000000-0000-0000-0000-000000000001',
    status: 'ONGOING',
    scheduledAt: new Date('2026-10-23T08:00:00Z'),
    startedAt: new Date('2026-10-23T08:30:00Z'),
    endedAt: null,
    pickupLatitude: 12.9716,
    pickupLongitude: 77.5946,
    destinationLatitude: 13.0827,
    destinationLongitude: 80.2707,
    pickupAddress: 'MG Road, Bangalore',
    dropAddress: 'Anna Salai, Chennai',
    strandedLatitude: null,
    strandedLongitude: null,
    requiresRescueDriver: false,
    interruptionReason: null,
    interruptedAt: null,
    dispositionCode: null,
    cargoStatus: null,
    parentTripId: null,
    dropOtp: '4821',
    notes: 'In-transit shipment',
    closureNote: null,
    createdAt: new Date('2026-10-23T07:00:00Z'),
    updatedAt: new Date('2026-10-23T08:30:00Z'),
    driver: {
      id: 'd0000000-0000-0000-0000-000000000001',
      fullName: 'Vikram Singh',
      phone: '+919988776655',
      driverCode: 'DRV-2001',
      vehicleNumber: 'KA-05-CD-9988',
    },
    order: {
      id: 'b0000000-0000-0000-0000-000000000001',
      code: 'ORD-2001',
      companyId: 'c0000000-0000-0000-0000-000000000001',
      status: 'IN_TRANSIT',
    },
  };

  beforeEach(() => {
    repository = new InMemoryAdminRecoveryRepository();
    const adminRecoveryModule = createAdminRecoveryModule(repository);
    app = createApp({
      customAdminRecoveryModule: adminRecoveryModule,
    });
  });

  describe('Authentication & RBAC', () => {
    it('returns 401 UNAUTHORIZED if Authorization header is missing', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .send({ reason: 'Cargo destroyed in transit', cargoStatus: 'TOTAL_LOSS' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('returns 403 FORBIDDEN if token belongs to a DRIVER', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${driverToken}`)
        .send({ reason: 'Cargo destroyed in transit', cargoStatus: 'TOTAL_LOSS' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('returns 403 FORBIDDEN if token belongs to a COMPANY_ADMIN', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${companyToken}`)
        .send({ reason: 'Cargo destroyed in transit', cargoStatus: 'TOTAL_LOSS' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('allows DISPATCHER to fail a trip with quarantine', async () => {
      repository.seedTrip(mockOngoingTrip);

      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ reason: 'Vehicle rollover accident on expressway', cargoStatus: 'TOTAL_LOSS' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.status).toBe('FAILED');
      expect(res.body.data.cargoStatus).toBe('TOTAL_LOSS');
    });

    it('allows FINANCE_ADMIN to fail a trip', async () => {
      repository.seedTrip(mockOngoingTrip);

      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${financeToken}`)
        .send({ reason: 'Total theft of container in transit', cargoStatus: 'LOST' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.status).toBe('FAILED');
      expect(res.body.data.cargoStatus).toBe('LOST');
    });
  });

  describe('Validation & Payload Boundaries', () => {
    it('returns 400 VALIDATION_ERROR if :id is not a valid UUID', async () => {
      const res = await request(app)
        .post('/api/v1/admin/trips/bad-uuid/fail')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Cargo lost', cargoStatus: 'LOST' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 VALIDATION_ERROR if reason is missing', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ cargoStatus: 'DAMAGED' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 VALIDATION_ERROR if reason is less than 5 characters', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'bad', cargoStatus: 'DAMAGED' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 VALIDATION_ERROR if cargoStatus is invalid', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Goods broken in transit', cargoStatus: 'INVALID_ENUM' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 VALIDATION_ERROR if unknown fields are supplied (.strict())', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Mechanical failure',
          cargoStatus: 'DAMAGED',
          maliciousInjection: true,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Domain Invariants & Happy Paths', () => {
    it('returns 404 NOT_FOUND if trip does not exist', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Cargo destroyed in fire', cargoStatus: 'TOTAL_LOSS' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Trip not found');
    });

    it('returns 400 BAD_REQUEST if trip is in a terminal or invalid status', async () => {
      repository.seedTrip({
        ...mockOngoingTrip,
        status: 'CLOSED',
      });

      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Delayed claim on finished trip', cargoStatus: 'DAMAGED' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Only ongoing or interrupted trips');
    });

    it('successfully fails an INTERRUPTED trip and returns 200 standard JSON envelope', async () => {
      repository.seedTrip({
        ...mockOngoingTrip,
        status: 'INTERRUPTED',
        interruptedAt: new Date('2026-10-23T08:45:00Z'),
        interruptionReason: 'Engine caught fire',
      });

      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Fire spread to cargo bay, entire consignment lost',
          cargoStatus: 'TOTAL_LOSS',
          notes: 'Fire brigade report pending',
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.message).toBe('Trip marked as failed successfully.');
      expect(res.body.data.tripId).toBe(validTripId);
      expect(res.body.data.status).toBe('FAILED');
      expect(res.body.data.cargoStatus).toBe('TOTAL_LOSS');
      expect(res.body.data.reason).toBe('Fire spread to cargo bay, entire consignment lost');
      expect(res.body.data.notes).toContain('In-transit shipment');
      expect(res.body.data.notes).toContain('Fire spread to cargo bay, entire consignment lost');
      expect(res.body.data.notes).toContain('Fire brigade report pending');
    });
  });
});
