/**
 * ==============================================================================
 * Adversarial QA & Bug Bounty Penetration Test Suite
 * Feature: Compromised Order Delivery OTP Invalidation & Re-issuance (ADM-024 / US-059)
 * Endpoint: POST /api/v1/staff/orders/:id/otp/regenerate
 * File: tests/integration/admin-orders.otp-regenerate.adversarial.test.ts
 *
 * Exhaustive attack vector testing covering 4 penetration test suites:
 * - Suite 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 3: Domain Invariants, State Subversion & Cryptographic Integrity
 * - Suite 4: HTTP Method Invariants & State Immutability
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminOrdersModule } from '../../src/modules/admin-orders/index.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import {
  AdminOrderEntity,
  OrderStatus,
  OrderSource,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { env } from '../../src/config/env.config.js';

describe('Adversarial QA & Security Penetration Suite: Order Delivery OTP Re-issuance (ADM-024 / US-059)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const validOrderId = 'a1111111-1111-4111-a111-111111111111';
  const ongoingOrderId = 'b2222222-2222-4222-a222-222222222222';
  const nonExistentOrderId = '00000000-0000-4000-a000-000000000404';
  const companyId = 'c1111111-1111-4111-a111-111111111111';
  const driverId = 'd1111111-1111-4111-a111-111111111111';
  const tripId = 't1111111-1111-4111-a111-111111111111';

  const generateToken = (
    payloadOverrides: Record<string, unknown> = {},
    options: jwt.SignOptions = { expiresIn: '15m' },
    secret = jwtSecret
  ): string => {
    return jwt.sign(
      {
        sub: 'usr-admin-ops-1',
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

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repository);
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    // Seed baseline valid order (ACCEPTED)
    repository.seedOrder(
      new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-ADV-BASE-001',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Pickup A',
        pickupLatitude: 10,
        pickupLongitude: 76,
        dropAddress: 'Drop B',
        dropLatitude: 10.1,
        dropLongitude: 76.1,
        scheduledAt: new Date('2026-10-23T06:00:00.000Z'),
        vehicleNeeded: 'HATCHBACK',
        automatic: false,
        isElectric: false,
        contactName: 'Client A',
        contactPhone: '+919876543210',
        notes: null,
        distanceKm: 10,
        etaMinutes: 20,
        amount: 500,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '2468',
        createdAt: new Date('2026-10-23T06:00:00.000Z'),
        updatedAt: new Date('2026-10-23T06:00:00.000Z'),
      })
    );

    // Seed ongoing order with active trip
    repository.seedOrder(
      new AdminOrderEntity({
        id: ongoingOrderId,
        code: 'ORD-ADV-ONGOING-002',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Pickup A',
        pickupLatitude: 10,
        pickupLongitude: 76,
        dropAddress: 'Drop B',
        dropLatitude: 10.1,
        dropLongitude: 76.1,
        scheduledAt: new Date('2026-10-23T07:00:00.000Z'),
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Client B',
        contactPhone: '+919876543211',
        notes: null,
        distanceKm: 12,
        etaMinutes: 25,
        amount: 600,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '1357',
        createdAt: new Date('2026-10-23T07:00:00.000Z'),
        updatedAt: new Date('2026-10-23T07:00:00.000Z'),
      })
    );
    repository.seedDetailedTrip(ongoingOrderId, {
      id: tripId,
      code: 'TRP-ADV-002',
      status: 'ONGOING',
      driverId,
      driverName: 'Dwight Schrute',
      driverPhone: '+919876500000',
      scheduledAt: new Date('2026-10-23T07:30:00.000Z'),
      notes: 'Standard dispatch notes.',
      dropOtp: '1357',
    });
  });

  describe('Suite 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering', () => {
    it.each([
      ['not-a-uuid'],
      ['12345'],
      ['undefined'],
      ['null'],
      ['[object Object]'],
      ["' OR '1'='1"],
      ['00000000-0000-0000-0000-00000000000Z'], // invalid hex
    ])('rejects malformed route param UUID %s with 400 VALIDATION_ERROR', async (malformedId) => {
      const res = await request(app)
        .post(`/api/v1/staff/orders/${malformedId}/otp/regenerate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Consignee phone compromised' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('detects and blocks prototype pollution attempts (constructor.prototype) with 400 VALIDATION_ERROR without prototype tampering', async () => {
      const rawConstructorPayload = JSON.stringify({
        reason: 'Valid security reason for OTP regeneration',
        extraPollute: 'polluted',
      }).replace('"extraPollute":"polluted"', '"constructor":{"prototype":{"polluted":true}}');

      const res = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawConstructorPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it('rejects mass-assignment injection of custom deliveryOtp or adminId via request body', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Attempting to inject custom OTP',
          deliveryOtp: '0000',
          adminId: 'hacker-injected-id',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects reason exceeding 1000 characters', async () => {
      const longReason = 'A'.repeat(1001);
      const res = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: longReason });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects notes exceeding 2000 characters', async () => {
      const longNotes = 'N'.repeat(2001);
      const res = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Valid reason exceeding notes length',
          notes: longNotes,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Suite 2: Authentication, Authorization & RBAC Attack Vectors', () => {
    it('rejects request with missing Authorization header with 401', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .send({ reason: 'Consignee phone compromised' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects request with expired token with 401', async () => {
      const expiredToken = generateToken({}, { expiresIn: '-5s' });

      const res = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${expiredToken}`)
        .send({ reason: 'Consignee phone compromised' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects request with forged signature with 401', async () => {
      const forgedToken = generateToken({}, { expiresIn: '15m' }, 'malicious-fake-secret');

      const res = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${forgedToken}`)
        .send({ reason: 'Consignee phone compromised' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it.each([
      ['DRIVER'],
      ['COMPANY_ADMIN'],
      ['USER'],
      ['CUSTOMER_SUPPORT'],
      ['GUEST'],
    ])('rejects non-administrative role %s with 403 FORBIDDEN', async (role) => {
      const token = generateToken({ role, isSuperAdmin: false });

      const res = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'Consignee phone compromised' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('Suite 3: Domain Invariants, State Subversion & Cryptographic Integrity', () => {
    it('returns 404 NOT_FOUND when order does not exist in the database', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/orders/${nonExistentOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Consignee phone compromised' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('safely stores SQL injection and XSS payloads verbatim as plain text strings', async () => {
      const sqliReason = "Security'; DROP TABLE orders; --";
      const xssNotes = "<script>alert('pwned')</script>";

      const res = await request(app)
        .post(`/api/v1/staff/orders/${ongoingOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: sqliReason,
          notes: xssNotes,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reason).toBe(sqliReason);

      // Verify stored verbatim in repository without triggering script or SQL corruption
      const order = await repository.findOrderDetailsById(ongoingOrderId);
      expect(order?.trip?.notes).toContain(sqliReason);
      expect(order?.trip?.notes).toContain(xssNotes);
    });

    it('guarantees cryptographic non-identity: new OTP never matches the previous OTP', async () => {
      const initialOtp = '2468';
      const res = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Testing non-identity invariant' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.deliveryOtp).not.toBe(initialOtp);
      expect(res.body.data.previousOtpInvalidated).toBe(true);
    });

    it('adheres to Commandment 5: Zero Credential & Token Leakage in response envelope', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/orders/${ongoingOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Security audit credential verification' });

      expect(res.status).toBe(200);
      const jsonString = JSON.stringify(res.body);

      expect(jsonString).not.toContain('password');
      expect(jsonString).not.toContain('passwordHash');
      expect(jsonString).not.toContain('$argon2');
      expect(jsonString).not.toContain('refreshToken');
      expect(jsonString).not.toContain('jwtSecret');
    });
  });

  describe('Suite 4: HTTP Method Invariants & State Immutability', () => {
    it.each(['get', 'put', 'delete', 'patch'])(
      'rejects invalid HTTP method %s on /otp/regenerate without state mutation',
      async (method) => {
        const res = await (request(app) as any)[method](
          `/api/v1/staff/orders/${validOrderId}/otp/regenerate`
        ).set('Authorization', `Bearer ${adminToken}`);

        expect([404, 405]).toContain(res.status);

        // Verify order state unchanged
        const order = await repository.findOrderById(validOrderId);
        expect(order?.deliveryOtp).toBe('2468');
      }
    );
  });
});
