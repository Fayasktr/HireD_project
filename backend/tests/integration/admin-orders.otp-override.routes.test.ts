/**
 * ==============================================================================
 * Integration Tests: Admin Orders Telephone Verification & OTP Lockout Override API
 * File: tests/integration/admin-orders.otp-override.routes.test.ts
 *
 * Validates HTTP transport for POST /api/v1/staff/orders/:id/otp/override-lockout:
 * RBAC authentication (401/403), RFC 4122 UUID parameter validation (400),
 * strict payload boundary validation (400), telephoneVerified requirement (400),
 * phone formatting (400), active lifecycle state guards (400), 404 entity handling,
 * successful lockout override, and standard JSON envelopes.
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

describe('Admin Orders OTP Lockout Override Routes Integration Tests (ADM-025 / US-061)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const validOrderId = 'a1111111-1111-1111-1111-111111111111';
  const ongoingOrderId = 'b2222222-2222-2222-2222-222222222222';
  const receivedOrderId = 'c3333333-3333-3333-3333-333333333333';
  const nonExistentOrderId = '00000000-0000-0000-0000-000000000404';
  const companyId = 'c1111111-1111-1111-1111-111111111111';
  const driverId = 'd1111111-1111-1111-1111-111111111111';
  const tripId = 't1111111-1111-1111-1111-111111111111';

  const generateToken = (payload: Record<string, unknown>) => {
    return jwt.sign(payload, jwtSecret, { expiresIn: '15m' });
  };

  const superAdminToken = generateToken({
    sub: 'usr-admin-1',
    role: 'SUPER_ADMIN',
    isSuperAdmin: true,
  });

  const adminToken = generateToken({
    sub: 'usr-admin-2',
    role: 'ADMIN',
  });

  const driverToken = generateToken({
    sub: 'usr-driver-1',
    role: 'DRIVER',
  });

  const companyAdminToken = generateToken({
    sub: 'usr-comp-1',
    role: 'COMPANY_ADMIN',
  });

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repository);
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    // Seed baseline valid ACCEPTED order
    repository.seedOrder(
      new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-OVERRIDE-001',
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
        scheduledAt: new Date(),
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
        deliveryOtp: '1234',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    // Seed ongoing order with active linked trip
    repository.seedOrder(
      new AdminOrderEntity({
        id: ongoingOrderId,
        code: 'ORD-OVERRIDE-002',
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
        scheduledAt: new Date(),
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
        deliveryOtp: '5678',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );
    repository.seedDetailedTrip(ongoingOrderId, {
      id: tripId,
      code: 'TRP-OVERRIDE-002',
      status: 'ONGOING',
      driverId,
      driverName: 'Andy Bernard',
      driverPhone: '+919876543210',
      scheduledAt: new Date(),
      notes: 'Driver waiting at destination gate.',
    });

    // Seed inactive RECEIVED order
    repository.seedOrder(
      new AdminOrderEntity({
        id: receivedOrderId,
        code: 'ORD-OVERRIDE-003',
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Pickup A',
        pickupLatitude: 10,
        pickupLongitude: 76,
        dropAddress: 'Drop B',
        dropLatitude: 10.1,
        dropLongitude: 76.1,
        scheduledAt: new Date(),
        vehicleNeeded: 'SUV',
        automatic: false,
        isElectric: false,
        contactName: 'Client C',
        contactPhone: '+919876543212',
        notes: null,
        distanceKm: 15,
        etaMinutes: 30,
        amount: 800,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );
  });

  describe('Suite 1: Authentication & RBAC Authorization (401 / 403)', () => {
    it('returns 401 Unauthorized when Authorization header is missing', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/override-lockout`)
        .send({
          telephoneVerified: true,
          receiverPhone: '+919876543210',
          notes: 'Customer confirmed identity over phone',
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it.each([
      ['DRIVER', driverToken],
      ['COMPANY_ADMIN', companyAdminToken],
    ])('returns 403 Forbidden for non-administrative role %s', async (_, token) => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/override-lockout`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          telephoneVerified: true,
          receiverPhone: '+919876543210',
          notes: 'Customer confirmed identity over phone',
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it.each([
      ['SUPER_ADMIN', superAdminToken],
      ['ADMIN', adminToken],
    ])('allows authorized administrative role %s', async (_, token) => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/override-lockout`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          telephoneVerified: true,
          receiverPhone: '+919876543210',
          notes: 'Administrative telephone verification confirmed consignee identity.',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.lockoutOverridden).toBe(true);
    });
  });

  describe('Suite 2: Boundary Validations (400 Bad Request)', () => {
    it('returns 400 when order ID is not a valid UUID', async () => {
      const response = await request(app)
        .post('/api/v1/staff/orders/not-a-valid-uuid/otp/override-lockout')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          telephoneVerified: true,
          receiverPhone: '+919876543210',
          notes: 'Customer identity verified over telephone call.',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when telephoneVerified is false or not a boolean true', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/override-lockout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          telephoneVerified: false,
          receiverPhone: '+919876543210',
          notes: 'Customer identity unconfirmed.',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when receiverPhone is invalid format', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/override-lockout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          telephoneVerified: true,
          receiverPhone: 'abc1234',
          notes: 'Customer identity verified over telephone call.',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when notes is shorter than 10 characters', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/override-lockout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          telephoneVerified: true,
          receiverPhone: '+919876543210',
          notes: 'too short',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when unexpected extra fields are provided (.strict() check)', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/override-lockout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          telephoneVerified: true,
          receiverPhone: '+919876543210',
          notes: 'Customer identity verified over telephone call.',
          bypassCheck: true,
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Suite 3: Domain Invariants & State Guards (404 / 400)', () => {
    it('returns 404 when order ID does not exist', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${nonExistentOrderId}/otp/override-lockout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          telephoneVerified: true,
          receiverPhone: '+919876543210',
          notes: 'Customer identity verified over telephone call.',
        });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 400 when order is in RECEIVED status (inactive lifecycle)', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${receivedOrderId}/otp/override-lockout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          telephoneVerified: true,
          receiverPhone: '+919876543210',
          notes: 'Attempting lockout override prior to order dispatch.',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain(
        'OTP lockout override can only be performed for active in-flight or assigned orders'
      );
    });
  });

  describe('Suite 4: Successful Override & Audit Persistence (200 OK)', () => {
    it('returns 200 OK, resets lockout, and appends immutable audit note', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${ongoingOrderId}/otp/override-lockout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          telephoneVerified: true,
          receiverPhone: '+919876543210',
          ticketReference: 'CALL-REC-7788',
          notes: 'Customer confirmed phone number matches shipping manifest. Lockout cleared.',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe(
        'OTP lockout overridden successfully after consignee phone verification.'
      );

      const data = response.body.data;
      expect(data.orderId).toBe(ongoingOrderId);
      expect(data.orderCode).toBe('ORD-OVERRIDE-002');
      expect(data.lockoutOverridden).toBe(true);
      expect(data.telephoneVerified).toBe(true);
      expect(data.receiverPhone).toBe('+919876543210');
      expect(data.ticketReference).toBe('CALL-REC-7788');
      expect(data.overriddenBy).toBe('usr-admin-2');
      expect(data.tripId).toBe(tripId);
      expect(data.tripCode).toBe('TRP-OVERRIDE-002');

      // Verify trip audit note updated in repository
      const updatedOrder = await repository.findOrderDetailsById(ongoingOrderId);
      expect(updatedOrder?.trip?.notes).toContain('OTP lockout emergency override by admin usr-admin-2');
      expect(updatedOrder?.trip?.notes).toContain('Telephone verified: true (+919876543210)');
      expect(updatedOrder?.trip?.notes).toContain('Ticket: CALL-REC-7788');
    });
  });
});
