/**
 * ==============================================================================
 * Adversarial QA & Bug Bounty Penetration Test Suite
 * Feature: Freeze Commercial Order Amount & Revenue Snapshot for Payroll (ADM-031 / US-068)
 * Endpoint: POST /api/v1/admin/orders/:id/payroll-freeze
 * File: tests/integration/admin-orders.payroll-freeze.adversarial.test.ts
 *
 * Exhaustive attack vector testing covering 4 penetration test suites:
 * - Suite 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 3: Domain Invariants, Financial Integrity & Penny Conservation Stress
 * - Suite 4: HTTP Method Invariants & Malicious Payloads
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

describe('Adversarial QA & Security Penetration Suite: Commercial Order Payroll Freeze (ADM-031 / US-068)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const defaultOrderId = 'a1111111-1111-4111-a111-111111111111';
  const closedOrderId = 'b2222222-2222-4222-a222-222222222222';
  const nonExistentOrderId = '00000000-0000-4000-a000-000000000404';
  const companyId = 'c1111111-1111-4111-a111-111111111111';
  const nonExistentCompanyId = 'c9999999-9999-4999-a999-999999999999';

  const generateToken = (
    payloadOverrides: Record<string, unknown> = {},
    options: jwt.SignOptions = { expiresIn: '15m' },
    secret = jwtSecret
  ): string => {
    return jwt.sign(
      {
        sub: 'usr-admin-payroll-1',
        email: 'payroll.admin@hired.com',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
        ...payloadOverrides,
      },
      secret,
      options
    );
  };

  const adminToken = generateToken();

  const createOrderEntity = (overrides: Partial<ConstructorParameters<typeof AdminOrderEntity>[0]> = {}): AdminOrderEntity => {
    return new AdminOrderEntity({
      id: defaultOrderId,
      code: 'ORD-ADV-DELIVERED-001',
      status: OrderStatus.DELIVERED,
      source: OrderSource.B2B_PORTAL,
      companyId,
      tripType: 'POINT_TO_POINT',
      pickupAddress: 'Sector 62, Noida Hub',
      pickupLatitude: 28.61,
      pickupLongitude: 77.36,
      dropAddress: 'Cyber Hub, DLF Phase 2, Gurgaon',
      dropLatitude: 28.49,
      dropLongitude: 77.09,
      scheduledAt: new Date('2026-10-23T06:00:00.000Z'),
      vehicleNeeded: 'SEDAN',
      automatic: false,
      isElectric: false,
      contactName: 'Warehouse Supervisor',
      contactPhone: '+919876543210',
      notes: 'Initial delivery remarks.',
      distanceKm: 38.5,
      etaMinutes: 55,
      amount: 2500.0,
      fareConfirmedAt: new Date('2026-10-23T06:15:00.000Z'),
      fareConfirmedBy: 'usr-pricing-lead',
      fareAdjustmentNote: null,
      deliveryOtp: '7412',
      rejectionReason: null,
      rejectionNotedAt: null,
      isPayrollFrozen: false,
      payrollFrozenAt: null,
      payrollFrozenBy: null,
      frozenDriverShare: null,
      frozenCompanyShare: null,
      splitPayoutAllocated: false,
      createdAt: new Date('2026-10-23T05:30:00.000Z'),
      updatedAt: new Date('2026-10-23T07:00:00.000Z'),
      ...overrides,
    });
  };

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repository);
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    // Seed baseline corporate client company (70/30 split)
    repository.seedCompany({
      id: companyId,
      companyName: 'Apex Prime Logistics Corp',
      contactPerson: 'David Miller',
      contactEmail: 'billing@apexlogistics.com',
      contactPhone: '+919876543200',
      isActive: true,
      driverSplitPercent: 70,
      companySplitPercent: 30,
    });

    // Seed default DELIVERED order
    repository.seedOrder(createOrderEntity());

    // Seed a CLOSED order
    repository.seedOrder(
      createOrderEntity({
        id: closedOrderId,
        code: 'ORD-ADV-CLOSED-002',
        status: OrderStatus.CLOSED,
        amount: 3200.0,
      })
    );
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
      ['00000000-0000-0000-0000-00000000000Z'], // invalid hex
      ['g1111111-1111-1111-1111-111111111111'], // invalid hex char 'g'
      ['[object Object]'],
      ["' OR '1'='1"],
    ])('rejects non-UUID route param %s with 400 VALIDATION_ERROR', async (malformedId) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${malformedId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: 'Audit review note' });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('detects and blocks body prototype pollution (__proto__) via strict schema validation with 400 rejection', async () => {
      const rawPayload = '{"notes":"testing proto","__proto__":{"polluted":true}}';

      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it('detects and blocks constructor.prototype tampering via strict schema validation with 400 rejection', async () => {
      const rawConstructorPayload = '{"notes":"testing constructor","constructor":{"prototype":{"polluted":true}}}';

      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawConstructorPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it.each([
      ['isPayrollFrozen', false],
      ['frozenDriverShare', 999999],
      ['frozenCompanyShare', 0],
      ['amount', 50000],
      ['adminId', 'malicious-hacker'],
      ['role', 'SUPER_ADMIN'],
      ['orderStatus', 'DELIVERED'],
      ['splitPayoutAllocated', true],
    ])('rejects mass assignment attempt injecting %s with 400 VALIDATION_ERROR', async (field, val) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          notes: 'Attempting mass assignment injection',
          [field]: val,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('accepts notes with boundary length of exactly 1000 characters with 200 OK', async () => {
      const maxNotes = 'M'.repeat(1000);
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: maxNotes });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isPayrollFrozen).toBe(true);
      expect(res.body.data.notes).toContain(maxNotes);
    });

    it('rejects notes exceeding 1000 characters (1001 chars) with 400 VALIDATION_ERROR', async () => {
      const oversizedNotes = 'M'.repeat(1001);
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: oversizedNotes });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it.each([
      ['number', 12345],
      ['boolean', true],
      ['array', ['unauthorized', 'array']],
      ['object', { nested: 'exploit' }],
    ])('rejects type confusion for notes parameter (%s) with 400 VALIDATION_ERROR', async (_type, malformedNotes) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: malformedNotes });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('accepts null notes and freezes successfully with 200 OK', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${closedOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: null });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isPayrollFrozen).toBe(true);
    });
  });

  // ============================================================================
  // SUITE 2: Authentication, Authorization & RBAC Attack Vectors
  // ============================================================================
  describe('Suite 2: Authentication, Authorization & RBAC Attack Vectors', () => {
    it('rejects request with missing Authorization header with 401 UNAUTHORIZED', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .send({ notes: 'Missing auth header' });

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
    ])('rejects malformed auth header (%s) with 401 UNAUTHORIZED', async (_desc, headerValue) => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', headerValue)
        .send({ notes: 'Testing malformed auth header' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects expired JWT token with 401 UNAUTHORIZED', async () => {
      const expiredToken = generateToken({}, { expiresIn: '-10s' });
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${expiredToken}`)
        .send({ notes: 'Expired token attempt' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects forged JWT signed with an untrusted secret with 401 UNAUTHORIZED', async () => {
      const forgedToken = generateToken({}, { expiresIn: '15m' }, 'adversary-forged-secret-key-12345');
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${forgedToken}`)
        .send({ notes: 'Forged token attempt' });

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
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${tamperedToken}`)
        .send({ notes: 'Tampered signature attempt' });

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
      const nonAdminToken = generateToken({ role, isSuperAdmin: false });
      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${nonAdminToken}`)
        .send({ notes: 'Privilege escalation attempt' });

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it.each([
      ['SUPER_ADMIN', { role: 'SUPER_ADMIN' }],
      ['DISPATCHER', { role: 'DISPATCHER' }],
      ['FINANCE_ADMIN', { role: 'FINANCE_ADMIN' }],
      ['isSuperAdmin flag bypass', { role: 'AUDITOR', isSuperAdmin: true }],
    ])('permits authorized administrative identity %s with 200 OK', async (_desc, tokenPayload) => {
      const orderId = `f1111111-1111-4111-a111-${Math.floor(100000000000 + Math.random() * 900000000000)}`;
      repository.seedOrder(createOrderEntity({ id: orderId, code: `ORD-${orderId.slice(-6)}` }));

      const authorizedToken = generateToken(tokenPayload);
      const res = await request(app)
        .post(`/api/v1/admin/orders/${orderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${authorizedToken}`)
        .send({ notes: 'Authorized admin payroll freeze' });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isPayrollFrozen).toBe(true);
    });
  });

  // ============================================================================
  // SUITE 3: Domain Invariants, Financial Integrity & Penny Conservation Stress
  // ============================================================================
  describe('Suite 3: Domain Invariants, Financial Integrity & Penny Conservation Stress', () => {
    it('returns 404 NOT_FOUND when order does not exist', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/orders/${nonExistentOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: 'Attempt on missing order' });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Order not found');
    });

    it('returns 400 BAD_REQUEST when attempting to freeze a CANCELLED order', async () => {
      const cancelledOrderId = 'c4444444-4444-4444-a444-444444444444';
      repository.seedOrder(
        createOrderEntity({
          id: cancelledOrderId,
          status: OrderStatus.CANCELLED,
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/orders/${cancelledOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Cannot freeze payroll for a cancelled order');
    });

    it.each([
      [OrderStatus.DRAFT],
      [OrderStatus.RECEIVED],
      [OrderStatus.ACCEPTED],
      [OrderStatus.ASSIGNED],
      [OrderStatus.ONGOING],
      [OrderStatus.REJECTED],
    ])('returns 400 BAD_REQUEST when order is in non-concluded status %s', async (status) => {
      const testOrderId = `b1111111-1111-4111-a111-${Math.floor(100000000000 + Math.random() * 900000000000)}`;
      repository.seedOrder(
        createOrderEntity({
          id: testOrderId,
          status,
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/orders/${testOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Payroll amount can only be frozen for delivered or closed orders');
    });

    it.each([
      ['zero fare (0.00)', 0],
      ['negative fare (-150.00)', -150.0],
      ['null fare', null],
    ])('returns 400 BAD_REQUEST when order has invalid fare amount (%s)', async (_desc, invalidAmount) => {
      const testOrderId = `b2222222-2222-4222-a222-${Math.floor(100000000000 + Math.random() * 900000000000)}`;
      repository.seedOrder(
        createOrderEntity({
          id: testOrderId,
          amount: invalidAmount as any,
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/orders/${testOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Order does not have a confirmed fare amount');
    });

    it('returns 400 BAD_REQUEST when order is not associated with a corporate client company', async () => {
      const testOrderId = 'b3333333-3333-4333-a333-333333333333';
      repository.seedOrder(
        createOrderEntity({
          id: testOrderId,
          companyId: nonExistentCompanyId, // Company not seeded in repository
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/orders/${testOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Order is not associated with a corporate client company');
    });

    it('returns 400 BAD_REQUEST on double-freeze attempt when calling endpoint twice consecutively', async () => {
      // First freeze: succeeds
      const firstRes = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: 'First valid freeze' });

      expect(firstRes.status).toBe(200);
      expect(firstRes.body.success).toBe(true);

      // Second freeze attempt: rejected
      const secondRes = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: 'Duplicate freeze exploit attempt' });

      expect(secondRes.status).toBe(400);
      expect(secondRes.body.success).toBe(false);
      expect(secondRes.body.error.message).toContain('Order payroll amount has already been frozen');
    });

    describe('Mathematical Penny Conservation Stress Across Diverse Splits & Odd Fares', () => {
      const stressTestCases = [
        { desc: 'Single penny minimum fare (₹0.01) with 70/30 split', amount: 0.01, driverSplit: 70, companySplit: 30 },
        { desc: 'Prime odd fare (₹999.99) with third split (33.33/66.67)', amount: 999.99, driverSplit: 33.33, companySplit: 66.67 },
        { desc: 'High odd fare (₹12345.67) with 70/30 split', amount: 12345.67, driverSplit: 70, companySplit: 30 },
        { desc: 'Boundary 100/0 split (₹12345.67 - 100% driver)', amount: 12345.67, driverSplit: 100, companySplit: 0 },
        { desc: 'Boundary 0/100 split (₹12345.67 - 100% company)', amount: 12345.67, driverSplit: 0, companySplit: 100 },
        { desc: 'Odd cents (₹5432.19) with 50/50 equal split', amount: 5432.19, driverSplit: 50, companySplit: 50 },
        { desc: 'Asymmetric split (85.5/14.5) with repeating decimal fare (₹777.77)', amount: 777.77, driverSplit: 85.5, companySplit: 14.5 },
      ];

      it.each(stressTestCases)(
        'strictly conserves penny equation (driverShare + companyShare === amount) for $desc',
        async ({ amount, driverSplit, companySplit }) => {
          const customCompanyId = `comp-split-${Math.floor(100000 + Math.random() * 900000)}`;
          repository.seedCompany({
            id: customCompanyId,
            companyName: `Split Testing Corp ${amount}`,
            contactPerson: 'Audit Officer',
            contactEmail: 'audit@splittesting.com',
            contactPhone: '+919876500000',
            isActive: true,
            driverSplitPercent: driverSplit,
            companySplitPercent: companySplit,
          });

          const customOrderId = `e1111111-1111-4111-a111-${Math.floor(100000000000 + Math.random() * 900000000000)}`;
          repository.seedOrder(
            createOrderEntity({
              id: customOrderId,
              companyId: customCompanyId,
              amount,
            })
          );

          const res = await request(app)
            .post(`/api/v1/admin/orders/${customOrderId}/payroll-freeze`)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ notes: `Penny conservation verification for fare ${amount}` });

          expect(res.status).toBe(200);
          expect(res.body.success).toBe(true);

          const { frozenDriverShare, frozenCompanyShare, amount: returnedAmount } = res.body.data;

          // 1. Invariant: driver share is non-negative
          expect(frozenDriverShare).toBeGreaterThanOrEqual(0);
          // 2. Invariant: company share is non-negative
          expect(frozenCompanyShare).toBeGreaterThanOrEqual(0);
          // 3. Exact mathematical penny conservation
          const totalShares = Number((frozenDriverShare + frozenCompanyShare).toFixed(2));
          expect(totalShares).toBe(amount);
          expect(totalShares).toBe(returnedAmount);

          // 4. Verify exact expected values based on rounding rules
          const expectedDriverShare = Number((amount * (driverSplit / 100)).toFixed(2));
          const expectedCompanyShare = Number((amount - expectedDriverShare).toFixed(2));
          expect(frozenDriverShare).toBe(expectedDriverShare);
          expect(frozenCompanyShare).toBe(expectedCompanyShare);
        }
      );
    });

    it('enforces Commandment 5 Zero Credential Leakage via deep recursive audit of response payload', async () => {
      // Inject dummy sensitive properties into repository memory for company
      const poisonedCompanyId = 'comp-poisoned-secrets-1111';
      repository.seedCompany({
        id: poisonedCompanyId,
        companyName: 'Poisoned Company',
        contactPerson: 'Corporate Leak',
        contactEmail: 'leak@poisoned.com',
        contactPhone: '+919999900000',
        isActive: true,
        driverSplitPercent: 70,
        companySplitPercent: 30,
      });

      const poisonedOrderId = 'd9999999-9999-4999-a999-999999999999';
      repository.seedOrder(
        createOrderEntity({
          id: poisonedOrderId,
          companyId: poisonedCompanyId,
          amount: 5000.0,
          deliveryOtp: '9876', // Sensitive delivery credential
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/orders/${poisonedOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: 'Zero credential leakage test' });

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
        /9876/, // The order delivery OTP must not leak in payroll response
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
      expect(rawJson).not.toMatch(/"deliveryOtp"/i);
      expect(rawJson).not.toMatch(/"salt"/i);
    });
  });

  // ============================================================================
  // SUITE 4: HTTP Method Invariants & Malicious Payloads
  // ============================================================================
  describe('Suite 4: HTTP Method Invariants & Malicious Payloads', () => {
    it.each(['get', 'put', 'patch', 'delete'])(
      'rejects invalid HTTP method %s on /payroll-freeze with 404/405 without mutating database state',
      async (method) => {
        const orderBefore = await repository.findOrderById(defaultOrderId);
        expect(orderBefore?.isPayrollFrozen).toBe(false);

        const res = await (request(app) as any)
          [method](`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ notes: 'Invalid HTTP method exploit' });

        expect([404, 405]).toContain(res.status);

        // Verify state immutability
        const orderAfter = await repository.findOrderById(defaultOrderId);
        expect(orderAfter?.isPayrollFrozen).toBe(false);
        expect(orderAfter?.payrollFrozenAt).toBeNull();
      }
    );

    it('safely persists SQL injection and XSS payloads verbatim as plain text without crash or execution', async () => {
      const sqliPayload = "Delivered POD approved'; DROP TABLE orders; SELECT * FROM credentials WHERE '1'='1";
      const xssPayload = "<script>alert('pwned')</script><img src=\"x\" onerror=\"eval(atob('ZG9jdW1lbnQuY29va2ll'))\"/>";
      const combinedMaliciousNotes = `${sqliPayload} | ${xssPayload}`;

      const res = await request(app)
        .post(`/api/v1/admin/orders/${defaultOrderId}/payroll-freeze`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: combinedMaliciousNotes });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.isPayrollFrozen).toBe(true);

      // Verify payload is stored safely as plain text in response
      expect(res.body.data.notes).toContain(sqliPayload);
      expect(res.body.data.notes).toContain(xssPayload);

      // Verify repository reflects plain text persistence without execution
      const persistedOrder = await repository.findOrderById(defaultOrderId);
      expect(persistedOrder?.isPayrollFrozen).toBe(true);
      expect(persistedOrder?.notes).toContain(sqliPayload);
      expect(persistedOrder?.notes).toContain(xssPayload);
    });
  });
});
