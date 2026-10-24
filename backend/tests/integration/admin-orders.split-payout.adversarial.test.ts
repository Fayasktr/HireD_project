/**
 * ==============================================================================
 * Adversarial QA & Security Penetration Test Suite
 * Feature: Multi-Driver Interrupted Trip Payout Pool Allocation Desk (ADM-032 / US-071)
 * Endpoint: POST /api/v1/admin/orders/:id/split-payout
 * File: tests/integration/admin-orders.split-payout.adversarial.test.ts
 *
 * Exhaustive attack vector testing covering 4 penetration test suites:
 * - Suite 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 3: Domain Invariants, Financial Integrity & Penny Conservation Stress
 * - Suite 4: HTTP Method Invariants & Malicious Payloads
 *
 * Operating Standard: GEMINI.md & MULTI_AGENT_CONSTITUTION.md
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

describe('Adversarial QA & Security Penetration Suite: Multi-Driver Split Payout Desk (ADM-032 / US-071)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const defaultOrderId = 'a1111111-1111-4111-a111-111111111111';
  const nonExistentOrderId = '00000000-0000-4000-a000-000000000404';

  const driver1Id = 'b1111111-1111-4111-a111-111111111111';
  const driver2Id = 'b2222222-2222-4222-a222-222222222222';
  const driver3Id = 'b3333333-3333-4333-a333-333333333333';

  const trip1Id = 'c1111111-1111-4111-a111-111111111111';
  const trip2Id = 'c2222222-2222-4222-a222-222222222222';
  const trip3Id = 'c3333333-3333-4333-a333-333333333333';

  const generateToken = (
    payloadOverrides: Record<string, unknown> = {},
    options: jwt.SignOptions = { expiresIn: '15m' },
    secret = jwtSecret
  ): string => {
    return jwt.sign(
      {
        sub: 'usr-admin-payout-1',
        email: 'payout.admin@hired.com',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
        ...payloadOverrides,
      },
      secret,
      options
    );
  };

  const adminToken = generateToken();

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
      id: defaultOrderId,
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

    // Seed baseline valid order with 3-trip recovery chain and frozen driver pool of ₹2100.00
    repository.seedOrderSplitPayout(createSeededRecord());
  });

  // ============================================================================
  // SUITE 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering
  // ============================================================================
  describe('Suite 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering', () => {
    it.each([
      ['not-a-uuid'],
      ['12345'],
      ['   '],
      ['null'],
      ['undefined'],
      ['00000000-0000-0000-0000-00000000000Z'], // invalid hex character 'Z'
      ['g1111111-1111-1111-1111-111111111111'], // invalid hex character 'g'
      ['[object Object]'],
      ["' OR '1'='1"],
      ['; DROP TABLE orders; --'],
    ])('rejects non-RFC-4122 UUID path param (%s) with 400 VALIDATION_ERROR', async (malformedId) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${encodeURIComponent(malformedId)}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('detects and blocks root body prototype pollution (__proto__) via strict schema with 400 rejection', async () => {
      const rawPayload = `{"allocations":[{"driverId":"${driver1Id}","tripId":"${trip1Id}","amount":1050.0},{"driverId":"${driver2Id}","tripId":"${trip2Id}","amount":1050.0}],"__proto__":{"polluted":true}}`;

      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it('detects and blocks constructor.prototype tampering via strict schema validation with 400 rejection', async () => {
      const rawConstructorPayload = `{"allocations":[{"driverId":"${driver1Id}","tripId":"${trip1Id}","amount":1050.0},{"driverId":"${driver2Id}","tripId":"${trip2Id}","amount":1050.0}],"constructor":{"prototype":{"polluted":true}}}`;

      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawConstructorPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it('detects and blocks allocation element prototype pollution (__proto__) via strict schema with 400 rejection', async () => {
      const rawPayload = `{"allocations":[{"driverId":"${driver1Id}","tripId":"${trip1Id}","amount":1050.0,"__proto__":{"polluted":true}},{"driverId":"${driver2Id}","tripId":"${trip2Id}","amount":1050.0}]}`;

      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it.each([
      ['isPayrollFrozen', false],
      ['splitPayoutAllocated', false],
      ['walletCreditAmount', 999999],
      ['frozenDriverShare', 50000],
      ['adminId', 'malicious-hacker'],
      ['allocatedBy', 'adversary'],
      ['role', 'SUPER_ADMIN'],
      ['orderStatus', 'DELIVERED'],
    ])('rejects mass assignment attempt injecting root key %s with 400 VALIDATION_ERROR', async (field, val) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
          [field]: val,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['walletCreditAmount', 999999],
      ['payoutStatus', 'PAID'],
      ['driverCode', 'HACK-999'],
      ['driverName', 'Injected Infiltrator'],
      ['tripCode', 'TRP-HACK'],
      ['isCompleted', true],
    ])('rejects mass assignment attempt injecting allocation item key %s with 400 VALIDATION_ERROR', async (field, val) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            {
              driverId: driver1Id,
              tripId: trip1Id,
              amount: 1050.0,
              [field]: val,
            },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects empty allocations array with 400 VALIDATION_ERROR via .min(1)', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ allocations: [] });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects missing allocations property with 400 VALIDATION_ERROR', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: 'Allocation notes without allocations array' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('accepts root notes with boundary length of exactly 1000 characters with 200 OK', async () => {
      const maxNotes = 'N'.repeat(1000);
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          notes: maxNotes,
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.splitPayoutAllocated).toBe(true);
      expect(res.body.data.notes).toContain(maxNotes);
    });

    it('rejects root notes exceeding 1000 characters (1001 chars) with 400 VALIDATION_ERROR', async () => {
      const oversizedNotes = 'N'.repeat(1001);
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          notes: oversizedNotes,
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('accepts allocation item notes with boundary length of exactly 1000 characters with 200 OK', async () => {
      const maxItemNotes = 'I'.repeat(1000);
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0, notes: maxItemNotes },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.allocations[0].notes).toBe(maxItemNotes);
    });

    it('rejects allocation item notes exceeding 1000 characters (1001 chars) with 400 VALIDATION_ERROR', async () => {
      const oversizedItemNotes = 'I'.repeat(1001);
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0, notes: oversizedItemNotes },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['driverId as number', { driverId: 12345, tripId: trip1Id, amount: 1050.0 }],
      ['driverId as boolean', { driverId: true, tripId: trip1Id, amount: 1050.0 }],
      ['driverId as non-UUID string', { driverId: 'invalid-driver', tripId: trip1Id, amount: 1050.0 }],
      ['tripId as number', { driverId: driver1Id, tripId: 9876, amount: 1050.0 }],
      ['tripId as boolean', { driverId: driver1Id, tripId: false, amount: 1050.0 }],
      ['tripId as non-UUID string', { driverId: driver1Id, tripId: 'invalid-trip', amount: 1050.0 }],
      ['amount as string', { driverId: driver1Id, tripId: trip1Id, amount: '1050.00' }],
      ['amount as boolean', { driverId: driver1Id, tripId: trip1Id, amount: true }],
      ['amount as object', { driverId: driver1Id, tripId: trip1Id, amount: { val: 1050 } }],
      ['notes as number', { driverId: driver1Id, tripId: trip1Id, amount: 1050.0, notes: 12345 }],
      ['notes as array', { driverId: driver1Id, tripId: trip1Id, amount: 1050.0, notes: ['exploit'] }],
    ])('rejects type confusion in allocation element (%s) with 400 VALIDATION_ERROR', async (_desc, malformedItem) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            malformedItem,
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['allocations as string', 'not-an-array'],
      ['allocations as number', 42],
      ['allocations as object', { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 }],
      ['allocations as boolean', true],
    ])('rejects type confusion for root allocations property (%s) with 400 VALIDATION_ERROR', async (_desc, val) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ allocations: val });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // ============================================================================
  // SUITE 2: Authentication, Authorization & RBAC Attack Vectors
  // ============================================================================
  describe('Suite 2: Authentication, Authorization & RBAC Attack Vectors', () => {
    it('rejects request with missing Authorization header with 401 UNAUTHORIZED', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it.each([
      ['Basic auth scheme', 'Basic dXNlcjpwYXNz'],
      ['Empty bearer', 'Bearer'],
      ['Bearer with only whitespace', 'Bearer    '],
      ['Corrupted bearer token', 'Bearer corrupted.token.value'],
      ['Unknown token scheme', 'Token abc12345xyz'],
      ['Malformed header string', 'BearerInvalidFormatToken'],
    ])('rejects malformed auth header (%s) with 401 UNAUTHORIZED', async (_desc, headerValue) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', headerValue)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects expired JWT token with 401 UNAUTHORIZED', async () => {
      const expiredToken = generateToken({}, { expiresIn: '-1s' });
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${expiredToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects forged JWT signed with an untrusted adversary secret with 401 UNAUTHORIZED', async () => {
      const forgedToken = generateToken({}, { expiresIn: '15m' }, 'adversary-untrusted-secret-key-12345');
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${forgedToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects tampered JWT signature with 401 UNAUTHORIZED', async () => {
      const validToken = generateToken();
      const parts = validToken.split('.');
      const tamperedSignature = parts[2].slice(0, -6) + 'ABCDEF';
      const tamperedToken = `${parts[0]}.${parts[1]}.${tamperedSignature}`;

      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${tamperedToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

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
    ])('rejects unauthorized role %s with 403 FORBIDDEN', async (role) => {
      const nonAdminToken = generateToken({ role, isSuperAdmin: false });
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${nonAdminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it.each([
      ['SUPER_ADMIN', { role: 'SUPER_ADMIN' }],
      ['DISPATCHER', { role: 'DISPATCHER' }],
      ['FINANCE_ADMIN', { role: 'FINANCE_ADMIN' }],
      ['isSuperAdmin flag bypass on arbitrary role', { role: 'AUDITOR', isSuperAdmin: true }],
    ])('permits authorized administrative identity %s with 200 OK', async (_desc, tokenPayload) => {
      const orderId = `d1111111-1111-4111-a111-${Math.floor(100000000000 + Math.random() * 900000000000)}`;
      repository.seedOrderSplitPayout(createSeededRecord({ id: orderId, code: `ORD-${orderId.slice(-6)}` }));

      const authorizedToken = generateToken(tokenPayload);
      const res = await request(app)
        .post(`/api/v1/admin/orders/${orderId}/split-payout`)
        .set('Authorization', `Bearer ${authorizedToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.splitPayoutAllocated).toBe(true);
    });
  });

  // ============================================================================
  // SUITE 3: Domain Invariants, Financial Integrity & Penny Conservation Stress
  // ============================================================================
  describe('Suite 3: Domain Invariants, Financial Integrity & Penny Conservation Stress', () => {
    it('returns 404 NOT_FOUND when order does not exist', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${nonExistentOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe('Order not found');
    });

    it('returns 400 BAD_REQUEST when order payroll is not frozen (isPayrollFrozen === false)', async () => {
      const unfrozenOrderId = 'e1111111-1111-4111-a111-111111111111';
      repository.seedOrderSplitPayout(createSeededRecord({ id: unfrozenOrderId, isPayrollFrozen: false }));

      const res = await request(app)
        .post(`/api/v1/admin/orders/${unfrozenOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe('Order payroll must be frozen before allocating split payouts');
    });

    it('returns 400 BAD_REQUEST on double allocation / replay attempt when splitPayoutAllocated === true', async () => {
      const alreadyAllocatedOrderId = 'e2222222-2222-4222-a222-222222222222';
      repository.seedOrderSplitPayout(createSeededRecord({ id: alreadyAllocatedOrderId, splitPayoutAllocated: true }));

      const res = await request(app)
        .post(`/api/v1/admin/orders/${alreadyAllocatedOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe('Split payout pool has already been allocated for this order');
    });

    it('returns 400 BAD_REQUEST on consecutive duplicate split-payout attempt (idempotency defense)', async () => {
      // First call succeeds
      const res1 = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });
      expect(res1.status).toBe(200);
      expect(res1.body.success).toBe(true);

      // Second consecutive call is rejected
      const res2 = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });
      expect(res2.status).toBe(400);
      expect(res2.body.success).toBe(false);
      expect(res2.body.error.message).toBe('Split payout pool has already been allocated for this order');
    });

    it.each([
      ['zero pool', 0],
      ['negative pool', -2100.0],
      ['null pool', null],
    ])('returns 400 BAD_REQUEST when order has non-positive frozen driver share pool (%s)', async (_desc, invalidPool) => {
      const testOrderId = `e3333333-3333-4333-a333-${Math.floor(100000000000 + Math.random() * 900000000000)}`;
      repository.seedOrderSplitPayout(
        createSeededRecord({
          id: testOrderId,
          frozenDriverShare: invalidPool as any,
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/orders/${testOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe('Order does not have a positive frozen driver share pool');
    });

    it('returns 400 BAD_REQUEST when under-allocated by 1 paisa (₹2099.99 vs ₹2100.00)', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1049.99 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe(
        'Total allocated amount (₹2099.99) must exactly equal the frozen driver share pool (₹2100.00)'
      );
    });

    it('returns 400 BAD_REQUEST when over-allocated by 1 paisa (₹2100.01 vs ₹2100.00)', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.01 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe(
        'Total allocated amount (₹2100.01) must exactly equal the frozen driver share pool (₹2100.00)'
      );
    });

    it.each([
      ['sub-cent precision 700.005', 700.005],
      ['sub-cent precision 1049.999', 1049.999],
      ['four decimal places 500.1234', 500.1234],
    ])('rejects sub-cent precision tampering (%s) with 400 VALIDATION_ERROR', async (_desc, invalidAmount) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: invalidAmount },
            { driverId: driver2Id, tripId: trip2Id, amount: 2100 - invalidAmount },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toMatch(/amount must have at most 2 decimal places/i);
    });

    it.each([
      ['zero amount (0)', 0],
      ['negative amount (-100)', -100.0],
      ['negative cent (-0.01)', -0.01],
    ])('rejects non-positive allocation amount (%s) with 400 VALIDATION_ERROR', async (_desc, invalidAmount) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: invalidAmount },
            { driverId: driver2Id, tripId: trip2Id, amount: 2100.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toMatch(/amount must be positive/i);
    });

    it('returns 400 BAD_REQUEST when duplicate tripId is detected in allocations', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip1Id, amount: 1050.0 }, // Duplicate tripId
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe('Duplicate tripId detected in payout allocations');
    });

    it('returns 400 BAD_REQUEST when duplicate driverId is detected in allocations', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver1Id, tripId: trip2Id, amount: 1050.0 }, // Duplicate driverId
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe('Duplicate driverId detected in payout allocations');
    });

    it('returns 400 BAD_REQUEST when tripId does not belong to the order recovery tree', async () => {
      const foreignTripId = 'c8888888-8888-4888-a888-888888888888';
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: foreignTripId, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe(`Trip ${foreignTripId} does not belong to the order recovery tree`);
    });

    it('returns 400 BAD_REQUEST when driverId is not assigned to the specified tripId', async () => {
      // Driver 3 is assigned to trip 3, but we pass trip 2 (which is assigned to driver 2)
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver3Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe(`Driver ${driver3Id} is not assigned to trip ${trip2Id}`);
    });

    it('successfully processes penny-perfect 3-way split (₹333.33 + ₹333.33 + ₹333.34 = ₹1000.00) with 200 OK', async () => {
      const oddPoolOrderId = 'e4444444-4444-4444-a444-444444444444';
      repository.seedOrderSplitPayout(
        createSeededRecord({
          id: oddPoolOrderId,
          code: 'ORD-ODD-SPLIT-3WAY',
          frozenDriverShare: 1000.0,
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/orders/${oddPoolOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          notes: 'Penny-perfect 3-way split allocation',
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 333.33, notes: 'First leg' },
            { driverId: driver2Id, tripId: trip2Id, amount: 333.33, notes: 'Second leg' },
            { driverId: driver3Id, tripId: trip3Id, amount: 333.34, notes: 'Final delivery leg with remainder cent' },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.orderId).toBe(oddPoolOrderId);
      expect(res.body.data.frozenDriverShare).toBe(1000.0);
      expect(res.body.data.totalAllocated).toBe(1000.0);
      expect(res.body.data.allocations).toHaveLength(3);
      expect(res.body.data.allocations[0].amount).toBe(333.33);
      expect(res.body.data.allocations[1].amount).toBe(333.33);
      expect(res.body.data.allocations[2].amount).toBe(333.34);
    });

    it('successfully processes uneven 2-way split with odd cents (₹700.01 + ₹1399.99 = ₹2100.00) with 200 OK', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          notes: 'Uneven 2-way split with odd cents',
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 700.01 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1399.99 },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalAllocated).toBe(2100.0);
      expect(res.body.data.allocations[0].amount).toBe(700.01);
      expect(res.body.data.allocations[1].amount).toBe(1399.99);
    });

    it('enforces Commandment 5 Zero Credential Leakage via deep recursive audit of split-payout response payload', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          notes: 'Zero credential leakage verification',
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const forbiddenKeyPatterns = [
        /^password$/i,
        /^passwordhash$/i,
        /^hash$/i,
        /^salt$/i,
        /^jwtsecret$/i,
        /^refreshtoken$/i,
        /^token$/i,
        /^deliveryotp$/i,
        /^secret$/i,
        /^apikey$/i,
        /^privatekey$/i,
        /^authsecret$/i,
      ];

      const forbiddenValuePatterns = [
        /\$argon2/i,
        /\$2[aby]\$/i,
        /supersecret/i,
      ];

      const leaks: Array<{ path: string; leak: string }> = [];

      const assertNoLeaksRecursively = (node: any, path = ''): void => {
        if (node === null || node === undefined) return;

        if (typeof node === 'string') {
          for (const pattern of forbiddenValuePatterns) {
            if (pattern.test(node)) {
              leaks.push({ path, leak: `Value matched pattern ${pattern}: ${node}` });
            }
          }
          return;
        }

        if (Array.isArray(node)) {
          node.forEach((item, index) => assertNoLeaksRecursively(item, `${path}[${index}]`));
          return;
        }

        if (typeof node === 'object') {
          for (const [key, value] of Object.entries(node)) {
            const currentPath = path ? `${path}.${key}` : key;
            for (const keyPattern of forbiddenKeyPatterns) {
              if (keyPattern.test(key)) {
                leaks.push({ path: currentPath, leak: `Key matched forbidden pattern ${keyPattern}` });
              }
            }
            assertNoLeaksRecursively(value, currentPath);
          }
        }
      };

      assertNoLeaksRecursively(res.body);
      expect(leaks).toHaveLength(0);

      // Raw JSON string assertions
      const rawJson = JSON.stringify(res.body);
      expect(rawJson).not.toMatch(/\$argon2/i);
      expect(rawJson).not.toMatch(/"passwordHash"/i);
      expect(rawJson).not.toMatch(/"salt"/i);
      expect(rawJson).not.toMatch(/"authSecret"/i);
    });
  });

  // ============================================================================
  // SUITE 4: HTTP Method Invariants & Malicious Payloads
  // ============================================================================
  describe('Suite 4: HTTP Method Invariants & Malicious Payloads', () => {
    it.each(['get', 'put', 'patch', 'delete'])(
      'rejects invalid HTTP method %s on /split-payout with 404/405 without mutating database state',
      async (method) => {
        const orderBefore = await repository.findOrderForSplitPayout(defaultOrderId);
        expect(orderBefore?.splitPayoutAllocated).toBe(false);

        const res = await (request(app) as any)
          [method](`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            allocations: [
              { driverId: driver1Id, tripId: trip1Id, amount: 1050.0 },
              { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
            ],
          });

        expect([404, 405]).toContain(res.status);

        // Verify state immutability
        const orderAfter = await repository.findOrderForSplitPayout(defaultOrderId);
        expect(orderAfter?.splitPayoutAllocated).toBe(false);
      }
    );

    it('safely persists SQL injection and XSS payloads verbatim as plain text without crash or execution', async () => {
      const sqliPayload = "Approved'; DROP TABLE trips; SELECT * FROM credentials WHERE '1'='1";
      const xssPayload = "<script>alert('pwned')</script><img src=\"x\" onerror=\"eval(atob('ZG9jdW1lbnQuY29va2ll'))\"/>";
      const combinedMaliciousNotes = `${sqliPayload} | ${xssPayload}`;
      const itemNotesMalicious = `Driver compensation note: <svg/onload=alert('driver_xss')> -- ' OR 1=1;`;

      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/split-payout`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          notes: combinedMaliciousNotes,
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 1050.0, notes: itemNotesMalicious },
            { driverId: driver2Id, tripId: trip2Id, amount: 1050.0 },
          ],
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.splitPayoutAllocated).toBe(true);

      // Verify payload is stored safely as plain text in response
      expect(res.body.data.notes).toContain(sqliPayload);
      expect(res.body.data.notes).toContain(xssPayload);
      expect(res.body.data.allocations[0].notes).toBe(itemNotesMalicious);

      // Verify repository reflects plain text persistence without execution
      const persistedRecord = await repository.findOrderForSplitPayout(defaultOrderId);
      expect(persistedRecord?.splitPayoutAllocated).toBe(true);
      expect(persistedRecord?.notes).toContain(sqliPayload);
      expect(persistedRecord?.notes).toContain(xssPayload);
    });
  });
});
