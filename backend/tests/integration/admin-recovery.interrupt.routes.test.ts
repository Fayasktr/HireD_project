/**
 * ==============================================================================
 * Admin Recovery HTTP Routes Integration Tests (ADM-026 / US-062)
 * File: tests/integration/admin-recovery.interrupt.routes.test.ts
 *
 * Validates HTTP route handling, RBAC, input validation, and JSON envelopes.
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

describe('Admin Recovery — POST /api/v1/admin/trips/:id/interrupt Routes (ADM-026)', () => {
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
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .send({ reason: 'Accident on expressway' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('returns 403 FORBIDDEN if token belongs to a DRIVER', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .set('Authorization', `Bearer ${driverToken}`)
        .send({ reason: 'Accident on expressway' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('returns 403 FORBIDDEN if token belongs to a COMPANY_ADMIN', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .set('Authorization', `Bearer ${companyToken}`)
        .send({ reason: 'Accident on expressway' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('allows DISPATCHER to interrupt a trip', async () => {
      repository.seedTrip(mockOngoingTrip);

      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ reason: 'Mechanical issue: steering lock malfunction' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.status).toBe('INTERRUPTED');
    });

    it('allows FINANCE_ADMIN to interrupt a trip', async () => {
      repository.seedTrip(mockOngoingTrip);

      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .set('Authorization', `Bearer ${financeToken}`)
        .send({ reason: 'Commercial dispute halted vehicle at toll' });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.status).toBe('INTERRUPTED');
    });
  });

  describe('Validation & Payload Boundaries', () => {
    it('returns 400 VALIDATION_ERROR if :id is not a valid UUID', async () => {
      const res = await request(app)
        .post('/api/v1/admin/trips/invalid-uuid-format/interrupt')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Mechanical breakdown' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 VALIDATION_ERROR if reason is missing', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 VALIDATION_ERROR if reason is less than 5 characters', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'fail' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 VALIDATION_ERROR if latitude is out of bounds', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Accident breakdown', latitude: 95.0 });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 VALIDATION_ERROR if unknown fields are supplied (.strict())', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Mechanical breakdown',
          unrecognizedProperty: true,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Domain Invariants & Happy Paths', () => {
    it('returns 404 NOT_FOUND if trip does not exist', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Engine overheating on highway' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Trip not found');
    });

    it('returns 400 BAD_REQUEST if trip is not in ONGOING status', async () => {
      repository.seedTrip({
        ...mockOngoingTrip,
        status: 'ASSIGNED',
      });

      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Driver vehicle won’t start at hub' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Only ongoing in-transit trips');
    });

    it('successfully interrupts ongoing trip and returns 200 standard JSON envelope', async () => {
      repository.seedTrip(mockOngoingTrip);

      const res = await request(app)
        .post(`/api/v1/admin/trips/${validTripId}/interrupt`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Severe axle fracture on highway bypass',
          latitude: 12.8392,
          longitude: 77.6711,
          requiresRescueDriver: true,
          notes: 'Tow truck called. Cargo intact.',
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.message).toBe('Trip marked as interrupted successfully.');
      expect(res.body.data.tripId).toBe(validTripId);
      expect(res.body.data.status).toBe('INTERRUPTED');
      expect(res.body.data.reason).toBe('Severe axle fracture on highway bypass');
      expect(res.body.data.requiresRescueDriver).toBe(true);
      expect(res.body.data.strandedCoordinates).toEqual({
        latitude: 12.8392,
        longitude: 77.6711,
      });
      expect(res.body.data.notes).toContain('In-transit shipment');
      expect(res.body.data.notes).toContain('Severe axle fracture on highway bypass');
      expect(res.body.data.notes).toContain('Tow truck called. Cargo intact.');
    });
  });
});
