/**
 * ==============================================================================
 * Integration Tests: Admin Orders Delivery OTP Invalidation & Re-issuance API
 * File: tests/integration/admin-orders.otp-regenerate.routes.test.ts
 *
 * Validates HTTP transport for POST /api/v1/staff/orders/:id/otp/regenerate:
 * RBAC authentication (401/403), RFC 4122 UUID parameter validation (400),
 * strict payload boundary validation (400), active lifecycle state guards (400),
 * 404 entity handling, successful regeneration, and standard JSON envelopes.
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

describe('Admin Orders OTP Invalidation & Re-issuance Routes Integration Tests (ADM-024 / US-059)', () => {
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

    // 1. Seed ACCEPTED order (valid without trip)
    repository.seedOrder(
      new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-ACCEPTED-001',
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

    // 2. Seed ONGOING order with active linked trip
    repository.seedOrder(
      new AdminOrderEntity({
        id: ongoingOrderId,
        code: 'ORD-ONGOING-002',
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
      code: 'TRP-ONGOING-002',
      status: 'ONGOING',
      driverId,
      driverName: 'Robert California',
      driverPhone: '+919876543210',
      scheduledAt: new Date(),
      notes: 'Initial dispatch note.',
      dropOtp: '5678',
    });

    // 3. Seed RECEIVED order (invalid lifecycle for regeneration)
    repository.seedOrder(
      new AdminOrderEntity({
        id: receivedOrderId,
        code: 'ORD-RECEIVED-003',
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
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .send({ reason: 'Consignee phone compromised' });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 401 Unauthorized when token signature is invalid', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', 'Bearer invalid-token-signature')
        .send({ reason: 'Consignee phone compromised' });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it.each([
      ['DRIVER', driverToken],
      ['COMPANY_ADMIN', companyAdminToken],
    ])('returns 403 Forbidden for non-administrative role %s', async (_, token) => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'Consignee phone compromised' });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it.each([
      ['SUPER_ADMIN', superAdminToken],
      ['ADMIN', adminToken],
    ])('allows authorized administrative role %s', async (_, token) => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${token}`)
        .send({ reason: 'Regular security protocol re-issue' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.deliveryOtp).toMatch(/^\d{4}$/);
    });
  });

  describe('Suite 2: Boundary Validations (400 Bad Request)', () => {
    it('returns 400 when order ID is not a valid UUID', async () => {
      const response = await request(app)
        .post('/api/v1/staff/orders/not-a-valid-uuid/otp/regenerate')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'Consignee phone compromised' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when reason is missing', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when reason is shorter than 5 characters', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'bad' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 when extra unknown fields are supplied (.strict() enforcement)', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${validOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          reason: 'Valid security reason for re-issue',
          maliciousField: 'exploit',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Suite 3: Domain Invariants & State Guards (404 / 400)', () => {
    it('returns 404 when order ID does not exist', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${nonExistentOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'Consignee phone compromised' });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('NOT_FOUND');
      expect(response.body.error.message).toContain('Order not found');
    });

    it('returns 400 when order is in RECEIVED status (inactive lifecycle)', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${receivedOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ reason: 'Early re-issuance attempt before acceptance' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toContain(
        'Delivery OTP can only be regenerated for active in-flight or assigned orders'
      );
    });
  });

  describe('Suite 4: Successful Regeneration & Dual-Sync (200 OK)', () => {
    it('returns 200 OK and regenerates OTP for in-flight ongoing order with trip sync', async () => {
      const response = await request(app)
        .post(`/api/v1/staff/orders/${ongoingOrderId}/otp/regenerate`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Consignee stated driver revealed code prematurely',
          notes: 'Customer support escalated via Zendesk #9921',
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Delivery OTP regenerated and synchronized successfully.');

      const data = response.body.data;
      expect(data.orderId).toBe(ongoingOrderId);
      expect(data.orderCode).toBe('ORD-ONGOING-002');
      expect(data.deliveryOtp).toMatch(/^\d{4}$/);
      expect(data.deliveryOtp).not.toBe('5678');
      expect(data.previousOtpInvalidated).toBe(true);
      expect(data.regeneratedBy).toBe('usr-admin-2');
      expect(data.reason).toBe('Consignee stated driver revealed code prematurely');
      expect(data.tripId).toBe(tripId);
      expect(data.tripCode).toBe('TRP-ONGOING-002');

      // Verify backend state synchronized
      const updatedOrder = await repository.findOrderDetailsById(ongoingOrderId);
      expect(updatedOrder?.deliveryOtp).toBe(data.deliveryOtp);
      expect(updatedOrder?.trip?.dropOtp).toBe(data.deliveryOtp);
      expect(updatedOrder?.trip?.notes).toContain('Delivery OTP regenerated by admin usr-admin-2');
    });
  });
});
