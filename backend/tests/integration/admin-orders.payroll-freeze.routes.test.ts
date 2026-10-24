/**
 * ==============================================================================
 * Integration Tests: Admin Commercial Order Payroll Freeze API (ADM-031 / US-068)
 * File: tests/integration/admin-orders.payroll-freeze.routes.test.ts
 *
 * Validates HTTP transport for POST /api/v1/admin/orders/:id/payroll-freeze:
 * RBAC authentication (401/403), RFC 4122 UUID parameter validation (400),
 * strict payload boundary validation (400), lifecycle state guards (400),
 * 404 entity handling, successful payroll freeze, and standard JSON envelopes.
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

describe('Admin Orders Payroll Freeze Routes Integration Tests (ADM-031 / US-068)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const validOrderId = 'a1111111-1111-1111-1111-111111111111';
  const closedOrderId = 'b2222222-2222-2222-2222-222222222222';
  const ongoingOrderId = 'c3333333-3333-3333-3333-333333333333';
  const cancelledOrderId = 'd4444444-4444-4444-4444-444444444444';
  const alreadyFrozenOrderId = 'e5555555-5555-5555-5555-555555555555';
  const zeroFareOrderId = 'f6666666-6666-6666-6666-666666666666';
  const nonExistentOrderId = '00000000-0000-0000-0000-000000000404';
  const companyId = 'c1111111-1111-1111-1111-111111111111';

  const generateToken = (payload: Record<string, unknown>) => {
    return jwt.sign(payload, jwtSecret, { expiresIn: '15m' });
  };

  const superAdminToken = generateToken({
    sub: 'usr-admin-1',
    role: 'SUPER_ADMIN',
    isSuperAdmin: true,
  });

  const dispatcherToken = generateToken({
    sub: 'usr-dispatcher-1',
    role: 'DISPATCHER',
  });

  const financeAdminToken = generateToken({
    sub: 'usr-finance-1',
    role: 'FINANCE_ADMIN',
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

    // Seed company
    repository.seedCompany({
      id: companyId,
      companyName: 'Apex Logistics Corp',
      contactPerson: 'Apex Contact',
      contactEmail: 'billing@apex.com',
      contactPhone: '+919876543210',
      isActive: true,
      driverSplitPercent: 70,
      companySplitPercent: 30,
    });

    // 1. Seed DELIVERED order
    repository.seedOrder(
      new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-DELIVERED-001',
        status: OrderStatus.DELIVERED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Noida Hub',
        pickupLatitude: 28.57,
        pickupLongitude: 77.32,
        dropAddress: 'Gurgaon Hub',
        dropLatitude: 28.49,
        dropLongitude: 77.08,
        scheduledAt: new Date(),
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Warehouse Lead',
        contactPhone: '+919999999999',
        notes: 'Delivered on time',
        distanceKm: 35.0,
        etaMinutes: 50,
        amount: 2500.0,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: 'admin-pricing',
        fareAdjustmentNote: null,
        deliveryOtp: '4821',
        rejectionReason: null,
        rejectionNotedAt: null,
        isPayrollFrozen: false,
        payrollFrozenAt: null,
        payrollFrozenBy: null,
        frozenDriverShare: null,
        frozenCompanyShare: null,
        splitPayoutAllocated: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    // 2. Seed CLOSED order
    repository.seedOrder(
      new AdminOrderEntity({
        id: closedOrderId,
        code: 'ORD-CLOSED-002',
        status: OrderStatus.CLOSED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Delhi North',
        pickupLatitude: 28.7,
        pickupLongitude: 77.1,
        dropAddress: 'Delhi South',
        dropLatitude: 28.5,
        dropLongitude: 77.2,
        scheduledAt: new Date(),
        vehicleNeeded: 'HATCHBACK',
        automatic: false,
        isElectric: false,
        contactName: 'Ops Desk',
        contactPhone: '+918888888888',
        notes: 'Trip closed by dispatcher',
        distanceKm: 25.0,
        etaMinutes: 40,
        amount: 1800.0,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: 'admin-dispatch',
        fareAdjustmentNote: null,
        deliveryOtp: '1122',
        rejectionReason: null,
        rejectionNotedAt: null,
        isPayrollFrozen: false,
        payrollFrozenAt: null,
        payrollFrozenBy: null,
        frozenDriverShare: null,
        frozenCompanyShare: null,
        splitPayoutAllocated: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    // 3. Seed ONGOING order
    repository.seedOrder(
      new AdminOrderEntity({
        id: ongoingOrderId,
        code: 'ORD-ONGOING-003',
        status: OrderStatus.ONGOING,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Sector 62',
        pickupLatitude: 28.6,
        pickupLongitude: 77.35,
        dropAddress: 'Connaught Place',
        dropLatitude: 28.63,
        dropLongitude: 77.22,
        scheduledAt: new Date(),
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Ravi',
        contactPhone: '+917777777777',
        notes: 'Currently in transit',
        distanceKm: 20.0,
        etaMinutes: 30,
        amount: 1200.0,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: 'admin-dispatch',
        fareAdjustmentNote: null,
        deliveryOtp: '3344',
        rejectionReason: null,
        rejectionNotedAt: null,
        isPayrollFrozen: false,
        payrollFrozenAt: null,
        payrollFrozenBy: null,
        frozenDriverShare: null,
        frozenCompanyShare: null,
        splitPayoutAllocated: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    // 4. Seed CANCELLED order
    repository.seedOrder(
      new AdminOrderEntity({
        id: cancelledOrderId,
        code: 'ORD-CANCELLED-004',
        status: OrderStatus.CANCELLED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Noida',
        pickupLatitude: 28.57,
        pickupLongitude: 77.32,
        dropAddress: 'Gurgaon',
        dropLatitude: 28.49,
        dropLongitude: 77.08,
        scheduledAt: new Date(),
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Client',
        contactPhone: '+919999999999',
        notes: 'Order was cancelled',
        distanceKm: 35.0,
        etaMinutes: 50,
        amount: 2500.0,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: 'admin-pricing',
        fareAdjustmentNote: null,
        deliveryOtp: '9988',
        rejectionReason: null,
        rejectionNotedAt: null,
        isPayrollFrozen: false,
        payrollFrozenAt: null,
        payrollFrozenBy: null,
        frozenDriverShare: null,
        frozenCompanyShare: null,
        splitPayoutAllocated: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    // 5. Seed already frozen order
    repository.seedOrder(
      new AdminOrderEntity({
        id: alreadyFrozenOrderId,
        code: 'ORD-FROZEN-005',
        status: OrderStatus.DELIVERED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Noida',
        pickupLatitude: 28.57,
        pickupLongitude: 77.32,
        dropAddress: 'Gurgaon',
        dropLatitude: 28.49,
        dropLongitude: 77.08,
        scheduledAt: new Date(),
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Client',
        contactPhone: '+919999999999',
        notes: 'Already frozen payroll',
        distanceKm: 35.0,
        etaMinutes: 50,
        amount: 2500.0,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: 'admin-pricing',
        fareAdjustmentNote: null,
        deliveryOtp: '7766',
        rejectionReason: null,
        rejectionNotedAt: null,
        isPayrollFrozen: true,
        payrollFrozenAt: new Date(),
        payrollFrozenBy: 'admin-auditor',
        frozenDriverShare: 1750.0,
        frozenCompanyShare: 750.0,
        splitPayoutAllocated: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    // 6. Seed zero-fare order
    repository.seedOrder(
      new AdminOrderEntity({
        id: zeroFareOrderId,
        code: 'ORD-ZERO-006',
        status: OrderStatus.DELIVERED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Noida',
        pickupLatitude: 28.57,
        pickupLongitude: 77.32,
        dropAddress: 'Gurgaon',
        dropLatitude: 28.49,
        dropLongitude: 77.08,
        scheduledAt: new Date(),
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Client',
        contactPhone: '+919999999999',
        notes: 'Zero fare order',
        distanceKm: 35.0,
        etaMinutes: 50,
        amount: 0,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: 'admin-pricing',
        fareAdjustmentNote: null,
        deliveryOtp: '1234',
        rejectionReason: null,
        rejectionNotedAt: null,
        isPayrollFrozen: false,
        payrollFrozenAt: null,
        payrollFrozenBy: null,
        frozenDriverShare: null,
        frozenCompanyShare: null,
        splitPayoutAllocated: false,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );
  });

  describe('1. Authentication & RBAC Authorization Guards', () => {
    it('returns 401 Unauthorized when Authorization header is absent', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/payroll-freeze`)
        .send({ notes: 'Review passed' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 401 Unauthorized when bearer token is malformed', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/payroll-freeze`)
        .set('Authorization', 'Bearer invalid-token-sig')
        .send({ notes: 'Review passed' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 403 Forbidden for non-admin roles (DRIVER)', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${driverToken}`)
        .send({ notes: 'Review passed' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('returns 403 Forbidden for non-admin roles (COMPANY_ADMIN)', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({ notes: 'Review passed' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('allows SUPER_ADMIN to execute payroll freeze', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ notes: 'Super admin approval' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('allows DISPATCHER to execute payroll freeze', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${closedOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({ notes: 'Dispatcher approval' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('allows FINANCE_ADMIN to execute payroll freeze', async () => {
      // Seed fresh DELIVERED order for finance admin
      const finOrderId = 'f7777777-7777-7777-7777-777777777777';
      repository.seedOrder(
        new AdminOrderEntity({
          id: finOrderId,
          code: 'ORD-FIN-007',
          status: OrderStatus.DELIVERED,
          source: OrderSource.B2B_PORTAL,
          companyId,
          tripType: 'POINT_TO_POINT',
          pickupAddress: 'Noida',
          pickupLatitude: 28.57,
          pickupLongitude: 77.32,
          dropAddress: 'Gurgaon',
          dropLatitude: 28.49,
          dropLongitude: 77.08,
          scheduledAt: new Date(),
          vehicleNeeded: 'SEDAN',
          automatic: false,
          isElectric: false,
          contactName: 'Client',
          contactPhone: '+919999999999',
          notes: 'Finance order',
          distanceKm: 35.0,
          etaMinutes: 50,
          amount: 3000.0,
          fareConfirmedAt: new Date(),
          fareConfirmedBy: 'admin-pricing',
          fareAdjustmentNote: null,
          deliveryOtp: '5566',
          rejectionReason: null,
          rejectionNotedAt: null,
          isPayrollFrozen: false,
          payrollFrozenAt: null,
          payrollFrozenBy: null,
          frozenDriverShare: null,
          frozenCompanyShare: null,
          splitPayoutAllocated: false,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/orders/${finOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${financeAdminToken}`)
        .send({ notes: 'Finance audit completed' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('2. Parameter & Request Body Validation Guards', () => {
    it('returns 400 Bad Request when order id param is not a valid UUID', async () => {
      const res = await request(app)
        .post('/api/v1/admin/orders/not-a-valid-uuid/payroll-freeze')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ notes: 'Test' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 Bad Request when unknown extra properties are supplied in body (.strict() guard)', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          notes: 'Valid note',
          maliciousField: 'exploit_bypass',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 Bad Request when notes exceeds 1000 characters', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          notes: 'x'.repeat(1001),
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('accepts an empty payload {} and freezes successfully', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({});

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isPayrollFrozen).toBe(true);
    });
  });

  describe('3. Domain Error Mapping Guards', () => {
    it('returns 404 Not Found when order does not exist', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${nonExistentOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ notes: 'Non existent' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Order not found');
    });

    it('returns 400 Bad Request when freezing a CANCELLED order', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${cancelledOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Cannot freeze payroll for a cancelled order');
    });

    it('returns 400 Bad Request when freezing an in-flight ONGOING order', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${ongoingOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Payroll amount can only be frozen for delivered or closed orders');
    });

    it('returns 400 Bad Request when order payroll amount is already frozen (idempotency guard)', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${alreadyFrozenOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Order payroll amount has already been frozen');
    });

    it('returns 400 Bad Request when order does not have a confirmed fare amount', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${zeroFareOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Order does not have a confirmed fare amount');
    });
  });

  describe('4. Successful Payroll Freeze Execution & Response Envelope', () => {
    it('successfully freezes delivered order and returns sanitized JSON envelope with message and snapshot', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({ notes: 'POD approved and signature verified' });

      expect(res.status).toBe(200);
      expect(res.body).toMatchObject({
        success: true,
        message: 'Order payroll amount and revenue snapshot frozen successfully.',
        data: {
          orderId: validOrderId,
          orderCode: 'ORD-DELIVERED-001',
          orderStatus: OrderStatus.DELIVERED,
          amount: 2500.0,
          driverSplitPercent: 70,
          companySplitPercent: 30,
          frozenDriverShare: 1750.0,
          frozenCompanyShare: 750.0,
          isPayrollFrozen: true,
          payrollFrozenBy: 'usr-admin-1',
          notes: expect.stringContaining('Payroll frozen by admin usr-admin-1'),
        },
      });

      expect(res.body.data.payrollFrozenAt).toBeDefined();
      expect(res.body.data.frozenDriverShare + res.body.data.frozenCompanyShare).toBe(res.body.data.amount);
    });
  });
});
