/**
 * ==============================================================================
 * Integration Tests: Admin Multi-Driver Interrupted Trip Payout Pool Allocation API
 * (ADM-032 / US-071)
 * File: tests/integration/admin-orders.split-payout.routes.test.ts
 *
 * Validates HTTP transport for POST /api/v1/admin/orders/:id/split-payout:
 * 1. RBAC authentication (401) and role authorization (403/200)
 * 2. RFC 4122 UUID path parameter validation (400)
 * 3. Strict Zod body schema validation with .strict() (400)
 * 4. Domain invariant error handling (404 / 400)
 * 5. Successful split payout allocation and standardized JSON response envelope
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminOrdersModule } from '../../src/modules/admin-orders/index.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import {
  OrderStatus,
  OrderSplitPayoutDbRecord,
  OrderSplitPayoutTripDbRecord,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { env } from '../../src/config/env.config.js';

describe('Admin Orders Split Payout Routes Integration Tests (ADM-032 / US-071)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const validOrderId = 'a1111111-1111-1111-1111-111111111111';
  const nonExistentOrderId = '00000000-0000-0000-0000-000000000404';

  const driver1Id = 'b1111111-1111-1111-1111-111111111111';
  const driver2Id = 'b2222222-2222-2222-2222-222222222222';
  const driver3Id = 'b3333333-3333-3333-3333-333333333333';

  const trip1Id = 'c1111111-1111-1111-1111-111111111111';
  const trip2Id = 'c2222222-2222-2222-2222-222222222222';
  const trip3Id = 'c3333333-3333-3333-3333-333333333333';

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

  const createTripRecord = (
    id: string,
    code: string,
    driverId: string,
    driverCode: string,
    fullName: string,
    parentTripId: string | null = null,
    status: string = 'INTERRUPTED'
  ): OrderSplitPayoutTripDbRecord => ({
    id,
    code,
    driverId,
    parentTripId,
    status,
    completedAt: status === 'CLOSED' ? new Date('2026-10-23T10:00:00Z') : null,
    walletCreditAmount: null,
    payoutStatus: null,
    notes: null,
    closureNote: null,
    driver: {
      id: driverId,
      driverCode,
      fullName,
    },
  });

  const createSeededRecord = (
    overrides?: Partial<OrderSplitPayoutDbRecord>
  ): OrderSplitPayoutDbRecord => {
    const rootTrip = createTripRecord(trip1Id, 'TRP-ROOT-101', driver1Id, 'DRV-101', 'Sunil Verma', null, 'INTERRUPTED');
    const rescueTrip1 = createTripRecord(trip2Id, 'TRP-RESCUE-102', driver2Id, 'DRV-102', 'Deepak Joshi', trip1Id, 'INTERRUPTED');
    const rescueTrip2 = createTripRecord(trip3Id, 'TRP-RESCUE-103', driver3Id, 'DRV-103', 'Rajesh Patel', trip2Id, 'CLOSED');

    return {
      id: validOrderId,
      code: 'ORD-20261023-9001',
      status: OrderStatus.DELIVERED,
      isPayrollFrozen: true,
      splitPayoutAllocated: false,
      frozenDriverShare: 2100.0,
      frozenCompanyShare: 900.0,
      notes: '[2026-10-23T08:00:00Z] Payroll frozen by finance admin',
      fareAdjustmentNote: null,
      rootTrip,
      allTrips: [rootTrip, rescueTrip1, rescueTrip2],
      ...overrides,
    };
  };

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repository);
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    // Seed valid order with multi-driver tree
    repository.seedOrderSplitPayout(createSeededRecord());
  });

  describe('1. RBAC Authentication & Authorization', () => {
    it('returns 401 Unauthorized when Authorization header is missing', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 403 Forbidden when authenticated as DRIVER', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${driverToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('returns 403 Forbidden when authenticated as COMPANY_ADMIN', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('FORBIDDEN');
    });

    it('allows SUPER_ADMIN to allocate split payout', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.splitPayoutAllocated).toBe(true);
    });

    it('allows DISPATCHER to allocate split payout', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${dispatcherToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.splitPayoutAllocated).toBe(true);
    });

    it('allows FINANCE_ADMIN to allocate split payout', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${financeAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.splitPayoutAllocated).toBe(true);
    });
  });

  describe('2. Path Parameter Validation', () => {
    it('returns 400 Bad Request when orderId is not a valid RFC 4122 UUID', async () => {
      const response = await request(app)
        .post('/api/v1/admin/orders/invalid-uuid-format/split-payout')
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(response.body.error.details)).toMatch(/Invalid order ID format/i);
    });
  });

  describe('3. Strict Body Validation with .strict()', () => {
    it('returns 400 Bad Request when unrecognized extra keys are sent in root payload', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
          maliciousField: 'exploit_value',
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(response.body.error.details)).toMatch(/unrecognized key/i);
    });

    it('returns 400 Bad Request when unrecognized extra keys are sent in an allocation item', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            {
              driverId: driver1Id,
              tripId: trip1Id,
              amount: 1050.0,
              unrecognizedNestedKey: 123,
            },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(response.body.error.details)).toMatch(/unrecognized key/i);
    });

    it('returns 400 Bad Request when allocations is missing or empty array', async () => {
      const emptyResponse = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [],
        });

      expect(emptyResponse.status).toBe(400);
      expect(emptyResponse.body.success).toBe(false);
      expect(emptyResponse.body.error.code).toBe('VALIDATION_ERROR');

      const missingResponse = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({});

      expect(missingResponse.status).toBe(400);
      expect(missingResponse.body.success).toBe(false);
      expect(missingResponse.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('returns 400 Bad Request when allocation driverId is not a valid UUID', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: 'invalid-driver-uuid', tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(response.body.error.details)).toMatch(/driverId must be a valid UUID/i);
    });

    it('returns 400 Bad Request when allocation amount has more than 2 decimal places', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.123 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1049.877 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(response.body.error.details)).toMatch(/amount must have at most 2 decimal places/i);
    });

    it('returns 400 Bad Request when allocation amount is negative or zero', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 2100.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(response.body.error.details)).toMatch(/amount must be positive/i);
    });

    it('returns 400 Bad Request when notes exceed 1000 characters', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          notes: 'A'.repeat(1001),
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(response.body.error.details)).toMatch(/notes must not exceed 1000 characters/i);
    });
  });

  describe('4. Domain Error Mapping', () => {
    it('returns 404 Not Found when order does not exist', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${nonExistentOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe('Order not found');
    });

    it('returns 400 Bad Request when order payroll is not frozen', async () => {
      repository.seedOrderSplitPayout(createSeededRecord({ isPayrollFrozen: false }));

      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe('Order payroll must be frozen before allocating split payouts');
    });

    it('returns 400 Bad Request when split payout has already been allocated', async () => {
      repository.seedOrderSplitPayout(createSeededRecord({ splitPayoutAllocated: true }));

      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe('Split payout pool has already been allocated for this order');
    });

    it('returns 400 Bad Request when total allocated does not match frozen driver share', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1000.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1000.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe(
        'Total allocated amount (₹2000.00) must exactly equal the frozen driver share pool (₹2100.00)'
      );
    });

    it('returns 400 Bad Request when duplicate tripId is sent', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip1Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe('Duplicate tripId detected in payout allocations');
    });

    it('returns 400 Bad Request when duplicate driverId is sent', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver1Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe('Duplicate driverId detected in payout allocations');
    });

    it('returns 400 Bad Request when trip does not belong to recovery tree', async () => {
      const foreignTripId = 'c9999999-9999-9999-9999-999999999999';
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: foreignTripId, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe(`Trip ${foreignTripId} does not belong to the order recovery tree`);
    });

    it('returns 400 Bad Request when driver is not assigned to the trip', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver3Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.error.message).toBe(`Driver ${driver3Id} is not assigned to trip ${trip2Id}`);
    });
  });

  describe('5. Successful Pool Allocation & Standardized Response Envelope', () => {
    it('successfully allocates split payout and returns 200 with standard envelope', async () => {
      const response = await request(app)
        .post(`/api/v1/admin/orders/${validOrderId}/split-payout`)
        .set('Authorization', `Bearer ${superAdminToken}`)
        .send({
          notes: 'Payout allocation settled for multi-driver recovery mission',
          allocations: [
            {
              driverId: driver1Id,
              tripId: trip1Id,
              amount: 600.0,
              notes: 'Initial trip breakdown at km 20',
            },
            {
              driverId: driver2Id,
              tripId: trip2Id,
              amount: 500.0,
              notes: 'Secondary rescue vehicle flat tire at km 35',
            },
            {
              driverId: driver3Id,
              tripId: trip3Id,
              amount: 1000.0,
              notes: 'Final rescue delivery completed',
            },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Multi-driver split payout pool allocated successfully.');

      const data = response.body.data;
      expect(data.orderId).toBe(validOrderId);
      expect(data.orderCode).toBe('ORD-20261023-9001');
      expect(data.orderStatus).toBe(OrderStatus.DELIVERED);
      expect(data.frozenDriverShare).toBe(2100.0);
      expect(data.totalAllocated).toBe(2100.0);
      expect(data.splitPayoutAllocated).toBe(true);
      expect(data.allocatedBy).toBe('usr-admin-1');
      expect(new Date(data.allocatedAt).getTime()).not.toBeNaN();

      expect(data.allocations).toHaveLength(3);
      expect(data.allocations[0]).toEqual({
        driverId: driver1Id,
        driverCode: 'DRV-101',
        driverName: 'Sunil Verma',
        tripId: trip1Id,
        tripCode: 'TRP-ROOT-101',
        amount: 600.0,
        payoutStatus: 'DECIDED_BY_ADMIN',
        payoutCreditedAt: data.allocatedAt,
        notes: 'Initial trip breakdown at km 20',
      });
      expect(data.allocations[1]).toEqual({
        driverId: driver2Id,
        driverCode: 'DRV-102',
        driverName: 'Deepak Joshi',
        tripId: trip2Id,
        tripCode: 'TRP-RESCUE-102',
        amount: 500.0,
        payoutStatus: 'DECIDED_BY_ADMIN',
        payoutCreditedAt: data.allocatedAt,
        notes: 'Secondary rescue vehicle flat tire at km 35',
      });
      expect(data.allocations[2]).toEqual({
        driverId: driver3Id,
        driverCode: 'DRV-103',
        driverName: 'Rajesh Patel',
        tripId: trip3Id,
        tripCode: 'TRP-RESCUE-103',
        amount: 1000.0,
        payoutStatus: 'DECIDED_BY_ADMIN',
        payoutCreditedAt: data.allocatedAt,
        notes: 'Final rescue delivery completed',
      });

      expect(data.notes).toContain('Split payout pool allocated by admin usr-admin-1');
      expect(data.notes).toContain('Total: ₹2100.00 across 3 drivers');
    });
  });
});
