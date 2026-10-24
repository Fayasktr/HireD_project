/**
 * ==============================================================================
 * Adversarial QA & Bug Bounty Penetration Test Suite
 * Domain: In-Transit Trip Expense Audit & Receipt Approval/Rejection Desk (ADM-023 / US-055)
 * Endpoints:
 *   - GET /api/v1/admin/expenses
 *   - GET /api/v1/admin/expenses/:id
 *   - POST /api/v1/admin/expenses/:id/review
 *   - PATCH /api/v1/admin/expenses/:id/review (alias)
 * File: tests/integration/admin-expenses.adversarial.test.ts
 *
 * Exhaustive attack vector testing covering 4 penetration test suites:
 * - Suite 1: Query & Body Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 3: Domain Invariants, FSM & Financial Decimal Integrity
 * - Suite 4: HTTP Method Invariants, Malicious Strings & Route Aliases
 *
 * Adheres strictly to GEMINI.md, MULTI_AGENT_CONSTITUTION.md, and RFC standards.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminExpensesModule } from '../../src/modules/admin-expenses/index.js';
import { InMemoryAdminExpensesRepository } from '../helpers/in-memory-admin-expenses.repository.js';
import { AdminExpenseEntity } from '../../src/modules/admin-expenses/types/admin-expenses.types.js';
import { env } from '../../src/config/env.config.js';

describe('Adversarial QA & Bug Bounty Suite: Trip Expense Audit & Approval Desk (ADM-023 / US-055)', () => {
  let repository: InMemoryAdminExpensesRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret =
    env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const defaultAdminId = 'a1111111-1111-4111-a111-111111111111';
  const dispatcherAdminId = 'a2222222-2222-4222-a222-222222222222';
  const financeAdminId = 'a3333333-3333-4333-a333-333333333333';
  const customAdminId = 'a4444444-4444-4444-a444-444444444444';
  const driverId = 'd1111111-1111-4111-a111-111111111111';
  const tripId = 't1111111-1111-4111-a111-111111111111';
  const validExpenseId = 'e1111111-1111-4111-a111-111111111111';
  const alreadyApprovedExpenseId = 'e2222222-2222-4222-a222-222222222222';
  const alreadyRejectedExpenseId = 'e3333333-3333-4333-a333-333333333333';
  const nonExistentExpenseId = '00000000-0000-4000-a000-000000000404';
  const poisonedExpenseId = 'e9999999-9999-4999-a999-999999999999';

  const generateToken = (
    payloadOverrides: Record<string, unknown> = {},
    options: jwt.SignOptions = { expiresIn: '15m' },
    secret = jwtSecret
  ): string => {
    return jwt.sign(
      {
        sub: defaultAdminId,
        email: 'ops.audit@hired.com',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
        ...payloadOverrides,
      },
      secret,
      options
    );
  };

  const adminToken = generateToken();

  const createSampleExpense = (
    overrides: Partial<AdminExpenseEntity> = {}
  ): AdminExpenseEntity => ({
    id: validExpenseId,
    tripId,
    driverId,
    type: 'TOLL',
    amount: '350.00',
    description: 'National Highway Fastag Toll at Kundannoor',
    receiptPath: 'receipts/toll_01.jpg',
    status: 'SUBMITTED',
    approvedAmount: null,
    rejectionReason: null,
    reviewedBy: null,
    reviewedAt: null,
    auditNotes: null,
    createdAt: new Date('2026-10-21T09:00:00.000Z'),
    updatedAt: new Date('2026-10-21T09:00:00.000Z'),
    trip: {
      id: tripId,
      code: 'TRP-20261021-001',
      status: 'ONGOING',
      routeShortLabel: 'Ernakulam to Aluva',
      company: 'Speedy Couriers Ltd',
      pickupAddress: 'Ernakulam Wharf, Kochi',
      dropAddress: 'Aluva Industrial Area, Kochi',
      startedAt: new Date('2026-10-21T08:00:00.000Z'),
      completedAt: null,
    },
    driver: {
      id: driverId,
      driverCode: 'DRV-5001',
      fullName: 'Rahul Nair',
      phone: '+919876543210',
      vehicleType: 'VAN',
      vehicleNumber: 'KL-08-BB-2002',
    },
    reviewer: null,
    ...overrides,
  });

  beforeEach(() => {
    repository = new InMemoryAdminExpensesRepository();
    const adminExpensesModule = createAdminExpensesModule(repository);
    app = createApp({
      customAdminExpensesModule: adminExpensesModule,
    });

    // Seed baseline valid submitted expense
    repository.seedExpense(createSampleExpense());

    // Seed terminal APPROVED expense
    repository.seedExpense(
      createSampleExpense({
        id: alreadyApprovedExpenseId,
        status: 'APPROVED',
        approvedAmount: '350.00',
        reviewedBy: defaultAdminId,
        reviewedAt: new Date('2026-10-21T10:00:00.000Z'),
        auditNotes: 'Baseline approved toll expense',
      })
    );

    // Seed terminal REJECTED expense
    repository.seedExpense(
      createSampleExpense({
        id: alreadyRejectedExpenseId,
        status: 'REJECTED',
        rejectionReason: 'Invalid blurry receipt without vehicle registration number',
        reviewedBy: defaultAdminId,
        reviewedAt: new Date('2026-10-21T10:15:00.000Z'),
        auditNotes: 'Baseline rejected toll expense',
      })
    );
  });

  // ============================================================================
  // SUITE 1: Query & Body Parameter Boundary, Type Confusion & Prototype Tampering
  // ============================================================================
  describe('Suite 1: Query & Body Parameter Boundary, Type Confusion & Prototype Tampering', () => {
    it('rejects malformed route param UUIDs on GET /:id with 400 VALIDATION_ERROR', async () => {
      const malformedIds = [
        'not-a-uuid',
        '12345',
        'e1111111-1111-4111-a111',
        'undefined',
        'null',
        'e1111111-1111-4111-a111-11111111111g', // 'g' is non-hex
      ];

      for (const id of malformedIds) {
        const res = await request(app)
          .get(`/api/v1/admin/expenses/${id}`)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(res.body.error.message).toContain('Request path parameters validation failed.');
        expect(JSON.stringify(res.body.error.details)).toContain('Expense ID must be a valid UUID');
      }
    });

    it('rejects malformed route param UUIDs on POST and PATCH /:id/review with 400 VALIDATION_ERROR', async () => {
      const malformedIds = ['invalid-uuid-1', '99999', 'e1111111-zzzz-4111-a111-111111111111'];

      for (const id of malformedIds) {
        const resPost = await request(app)
          .post(`/api/v1/admin/expenses/${id}/review`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ decision: 'APPROVED' });

        expect(resPost.status).toBe(400);
        expect(resPost.body.error.code).toBe('VALIDATION_ERROR');

        const resPatch = await request(app)
          .patch(`/api/v1/admin/expenses/${id}/review`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ decision: 'APPROVED' });

        expect(resPatch.status).toBe(400);
        expect(resPatch.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects URL-encoded whitespace route param with 400 VALIDATION_ERROR', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/expenses/%20%20%20`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects non-UUID tripId and driverId in query parameters with 400 VALIDATION_ERROR', async () => {
      const malformedFilters = [
        '?tripId=not-a-uuid',
        '?tripId=12345',
        '?driverId=not-a-uuid',
        '?driverId=xyz-driver-id',
      ];

      for (const query of malformedFilters) {
        const res = await request(app)
          .get(`/api/v1/admin/expenses${query}`)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects invalid status enum values in query parameters with 400 VALIDATION_ERROR', async () => {
      const invalidStatuses = ['PENDING', 'SUBMIT', 'REJECT', 'IN_REVIEW', 'UNKNOWN', '123'];

      for (const status of invalidStatuses) {
        const res = await request(app)
          .get(`/api/v1/admin/expenses?status=${status}`)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects invalid type enum values in query parameters with 400 VALIDATION_ERROR', async () => {
      const invalidTypes = ['FLIGHT', 'HOTEL', 'BRIBES', 'MISC', 'ENTERTAINMENT'];

      for (const type of invalidTypes) {
        const res = await request(app)
          .get(`/api/v1/admin/expenses?type=${type}`)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects invalid pagination parameters (0, negative, float, non-numeric, > 100 limit) with 400 VALIDATION_ERROR', async () => {
      const invalidPaginationQueries = [
        '?page=0',
        '?page=-1',
        '?page=1.5',
        '?page=abc',
        '?limit=0',
        '?limit=-10',
        '?limit=20.5',
        '?limit=xyz',
        '?limit=101', // Max limit is 100
      ];

      for (const query of invalidPaginationQueries) {
        const res = await request(app)
          .get(`/api/v1/admin/expenses${query}`)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects invalid sortBy and sortOrder query values with 400 VALIDATION_ERROR', async () => {
      const invalidSortingQueries = [
        '?sortBy=driverId',
        '?sortBy=status',
        '?sortBy=id',
        '?sortOrder=ascending',
        '?sortOrder=reverse',
        '?sortOrder=1',
      ];

      for (const query of invalidSortingQueries) {
        const res = await request(app)
          .get(`/api/v1/admin/expenses${query}`)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('strictly rejects unknown query parameters due to schema strictness (.strict()) with 400 VALIDATION_ERROR', async () => {
      const unknownQueries = [
        '?isAdmin=true',
        '?role=SUPER_ADMIN',
        '?evilParam=malicious',
        '?hack=1',
        '?override=yes',
      ];

      for (const query of unknownQueries) {
        const res = await request(app)
          .get(`/api/v1/admin/expenses${query}`)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('strictly rejects mass-assignment and unknown fields in review payload (.strict()) with 400 VALIDATION_ERROR', async () => {
      const massAssignmentPayloads = [
        { decision: 'APPROVED', isAdmin: true },
        { decision: 'APPROVED', role: 'SUPER_ADMIN' },
        { decision: 'APPROVED', status: 'COMPLETED' },
        { decision: 'APPROVED', isSuperAdmin: true },
        { decision: 'APPROVED', reviewerAdminId: 'a1111111-1111-4111-a111-111111111111' },
        { decision: 'APPROVED', reviewedBy: 'a1111111-1111-4111-a111-111111111111' },
        { decision: 'APPROVED', evilPayload: 'hacked' },
        { decision: 'APPROVED', createdAt: '2026-01-01T00:00:00.000Z' },
        { decision: 'APPROVED', amount: 1000 },
      ];

      for (const payload of massAssignmentPayloads) {
        const res = await request(app)
          .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send(payload);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('detects and blocks prototype pollution attempts (__proto__, constructor.prototype) with 400 VALIDATION_ERROR without prototype tampering', async () => {
      const rawProtoPayload = JSON.stringify({
        decision: 'APPROVED',
        extraPollute: 'polluted',
      }).replace('"extraPollute":"polluted"', '"__proto__":{"polluted":true}');

      const resProto = await request(app)
        .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawProtoPayload);

      expect(resProto.status).toBe(400);
      expect(resProto.body.success).toBe(false);
      expect(resProto.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();

      const rawConstructorPayload = JSON.stringify({
        decision: 'APPROVED',
        extraPollute: 'polluted',
      }).replace('"extraPollute":"polluted"', '"constructor":{"prototype":{"polluted":true}}');

      const resConstructor = await request(app)
        .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawConstructorPayload);

      expect(resConstructor.status).toBe(400);
      expect(resConstructor.body.success).toBe(false);
      expect(resConstructor.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it(
      'triggers honeypot tarpit delay and returns 401 INVALID_CREDENTIALS when bot traps are filled (_hp_company_url, _hp_website)',
      async () => {
        const botPayloads = [
          { decision: 'APPROVED', _hp_company_url: 'https://evil-bot-spammer.com' },
          { decision: 'APPROVED', _hp_website: 'https://spam-crawler.net' },
        ];

        const start = Date.now();
        const results = await Promise.all(
          botPayloads.map((payload) =>
            request(app)
              .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
              .set('Authorization', `Bearer ${adminToken}`)
              .send(payload)
          )
        );
        const elapsed = Date.now() - start;

        // Artificial tarpit delay of 2,500ms
        expect(elapsed).toBeGreaterThanOrEqual(2400);

        for (const res of results) {
          expect(res.status).toBe(401);
          expect(res.body.success).toBe(false);
          expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
        }
      },
      10000
    );

    it('cleans empty honeypot fields from legitimate requests without tarpit delay and proceeds to 200 OK', async () => {
      const start = Date.now();
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'APPROVED',
          _hp_company_url: '',
          _hp_website: '',
        });
      const elapsed = Date.now() - start;

      // Must NOT trigger 2,500ms tarpit delay
      expect(elapsed).toBeLessThan(1500);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('APPROVED');
    });
  });

  // ============================================================================
  // SUITE 2: Authentication, Authorization & RBAC Attack Vectors
  // ============================================================================
  describe('Suite 2: Authentication, Authorization & RBAC Attack Vectors', () => {
    it('rejects unauthenticated requests missing Authorization header with 401 UNAUTHORIZED across all endpoints', async () => {
      const endpoints = [
        { method: 'get', path: '/api/v1/admin/expenses' },
        { method: 'get', path: `/api/v1/admin/expenses/${validExpenseId}` },
        { method: 'post', path: `/api/v1/admin/expenses/${validExpenseId}/review`, body: { decision: 'APPROVED' } },
        { method: 'patch', path: `/api/v1/admin/expenses/${validExpenseId}/review`, body: { decision: 'APPROVED' } },
      ];

      for (const ep of endpoints) {
        const req = (request(app) as any)[ep.method](ep.path);
        if (ep.body) req.send(ep.body);
        const res = await req;

        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
        expect(res.body.error.message).toMatch(/sign in|Invalid credntials/i);
      }
    });

    it('rejects malformed Authorization headers (Basic, Token, empty Bearer, corrupted format) with 401 UNAUTHORIZED', async () => {
      const malformedHeaders = [
        'Basic dXNlcjpwYXNzd29yZA==',
        'Token random-token-hash-1234',
        'Bearer',
        'Bearer ',
        'Bearer    ',
        'CustomAuth header-token',
        'Bearer corrupt.jwt.string',
      ];

      for (const header of malformedHeaders) {
        const res = await request(app)
          .get('/api/v1/admin/expenses')
          .set('Authorization', header);

        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    });

    it('rejects expired JWTs with 401 UNAUTHORIZED', async () => {
      const expiredToken = generateToken({}, { expiresIn: '-1s' });
      const res = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects forged JWTs signed with malicious secret with 401 UNAUTHORIZED', async () => {
      const forgedToken = generateToken({}, { expiresIn: '15m' }, 'attacker-forged-secret-key-999');
      const res = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${forgedToken}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects tampered JWT signatures with 401 UNAUTHORIZED', async () => {
      const validJwt = generateToken();
      const tamperedJwt = validJwt.substring(0, validJwt.length - 6) + 'tamper';

      const res = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${tamperedJwt}`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('enforces RBAC privilege escalation defense: rejects DRIVER, COMPANY_ADMIN, USER, CUSTOMER_SUPPORT, GUEST with 403 FORBIDDEN', async () => {
      const unauthorizedRoles = [
        'DRIVER',
        'COMPANY_ADMIN',
        'USER',
        'CUSTOMER_SUPPORT',
        'GUEST',
        'OPERATOR',
        'FLEET_MANAGER',
      ];

      for (const role of unauthorizedRoles) {
        const token = generateToken({ role, isSuperAdmin: false });

        // List endpoint
        const resList = await request(app)
          .get('/api/v1/admin/expenses')
          .set('Authorization', `Bearer ${token}`);

        expect(resList.status).toBe(403);
        expect(resList.body.success).toBe(false);
        expect(resList.body.error.code).toBe('FORBIDDEN');
        expect(resList.body.error.message).toMatch(/permission/i);

        // Review endpoint
        const resReview = await request(app)
          .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
          .set('Authorization', `Bearer ${token}`)
          .send({ decision: 'APPROVED' });

        expect(resReview.status).toBe(403);
        expect(resReview.body.success).toBe(false);
        expect(resReview.body.error.code).toBe('FORBIDDEN');
      }
    });

    it('authorizes legitimate admin roles: SUPER_ADMIN, DISPATCHER, FINANCE_ADMIN, and isSuperAdmin: true with 200 OK', async () => {
      // 1. SUPER_ADMIN
      const superToken = generateToken({ sub: defaultAdminId, role: 'SUPER_ADMIN', isSuperAdmin: true });
      const resSuper = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${superToken}`);
      expect(resSuper.status).toBe(200);
      expect(resSuper.body.success).toBe(true);

      // 2. DISPATCHER
      const dispatcherToken = generateToken({ sub: dispatcherAdminId, role: 'DISPATCHER', isSuperAdmin: false });
      const resDispatcher = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${dispatcherToken}`);
      expect(resDispatcher.status).toBe(200);
      expect(resDispatcher.body.success).toBe(true);

      // 3. FINANCE_ADMIN
      const financeToken = generateToken({ sub: financeAdminId, role: 'FINANCE_ADMIN', isSuperAdmin: false });
      const resFinance = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${financeToken}`);
      expect(resFinance.status).toBe(200);
      expect(resFinance.body.success).toBe(true);

      // 4. Custom role with isSuperAdmin: true
      const customToken = generateToken({ sub: customAdminId, role: 'REGIONAL_DIRECTOR', isSuperAdmin: true });
      const resCustom = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${customToken}`);
      expect(resCustom.status).toBe(200);
      expect(resCustom.body.success).toBe(true);
    });
  });

  // ============================================================================
  // SUITE 3: Domain Invariants, FSM & Financial Decimal Integrity
  // ============================================================================
  describe('Suite 3: Domain Invariants, FSM & Financial Decimal Integrity', () => {
    it('enforces Invariant 1: Expense existence guard returning 404 NOT_FOUND on non-existent ID', async () => {
      // GET non-existent
      const resGet = await request(app)
        .get(`/api/v1/admin/expenses/${nonExistentExpenseId}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resGet.status).toBe(404);
      expect(resGet.body.success).toBe(false);
      expect(resGet.body.error.code).toBe('NOT_FOUND');

      // POST review non-existent
      const resPost = await request(app)
        .post(`/api/v1/admin/expenses/${nonExistentExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ decision: 'APPROVED' });

      expect(resPost.status).toBe(404);
      expect(resPost.body.success).toBe(false);
      expect(resPost.body.error.code).toBe('NOT_FOUND');

      // PATCH review non-existent
      const resPatch = await request(app)
        .patch(`/api/v1/admin/expenses/${nonExistentExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ decision: 'APPROVED' });

      expect(resPatch.status).toBe(404);
      expect(resPatch.body.success).toBe(false);
      expect(resPatch.body.error.code).toBe('NOT_FOUND');
    });

    it('enforces Invariant 2: Review immutability (terminal FSM) returning 409 CONFLICT when reviewing already APPROVED expense', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${alreadyApprovedExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'REJECTED',
          rejectionReason: 'Attempting review on already approved expense item',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CONFLICT');
      expect(res.body.error.message).toMatch(/already been reviewed with status 'APPROVED'/i);

      // Verify repository record was NOT mutated
      const existing = await repository.findById(alreadyApprovedExpenseId);
      expect(existing?.status).toBe('APPROVED');
      expect(existing?.rejectionReason).toBeNull();
    });

    it('enforces Invariant 2: Review immutability (terminal FSM) returning 409 CONFLICT when reviewing already REJECTED expense', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${alreadyRejectedExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'APPROVED',
          approvedAmount: 350.0,
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('CONFLICT');
      expect(res.body.error.message).toMatch(/already been reviewed with status 'REJECTED'/i);

      // Verify repository record was NOT mutated
      const existing = await repository.findById(alreadyRejectedExpenseId);
      expect(existing?.status).toBe('REJECTED');
      expect(existing?.approvedAmount).toBeNull();
    });

    it('enforces Invariant 3: rejects approvedAmount exceeding claimed amount with 400 Bad Request', async () => {
      // Claimed amount is 350.00
      const exceedingAmounts = [350.01, 351.0, 500.0, 10000.0];

      for (const approvedAmount of exceedingAmounts) {
        const res = await request(app)
          .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            decision: 'APPROVED',
            approvedAmount,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('BAD_REQUEST');
        expect(res.body.error.message).toContain('cannot exceed claimed amount');
      }
    });

    it('enforces Invariant 3: rejects non-positive approvedAmount (<= 0) with 400 VALIDATION_ERROR', async () => {
      const nonPositiveAmounts = [0, -0.01, -10.0, -500.0];

      for (const approvedAmount of nonPositiveAmounts) {
        const res = await request(app)
          .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            decision: 'APPROVED',
            approvedAmount,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(res.body.error.message).toContain('Request payload validation failed.');
      }
    });

    it('enforces Invariant 3: rejects approved decision accompanied by rejectionReason with 400 VALIDATION_ERROR', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'APPROVED',
          rejectionReason: 'Contradictory rejection reason with approval',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'rejectionReason',
            message: 'Rejection reason cannot be specified when approving an expense.',
          }),
        ])
      );
    });

    it('enforces Invariant 3: successfully approves with omitted approvedAmount defaulting to full claimed amount', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'APPROVED',
          auditNotes: 'Fully approved Fastag toll fee invoice',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('APPROVED');
      expect(res.body.data.approvedAmount).toBe('350.00'); // Claimed amount
      expect(res.body.data.rejectionReason).toBeNull();
    });

    it('enforces Invariant 3: successfully approves with partial approvedAmount <= claimed amount', async () => {
      // Re-seed fresh submitted expense
      const partialExpenseId = 'e4444444-4444-4444-a444-444444444444';
      repository.seedExpense(
        createSampleExpense({
          id: partialExpenseId,
          amount: '500.00',
          status: 'SUBMITTED',
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/expenses/${partialExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'APPROVED',
          approvedAmount: 320.5,
          auditNotes: 'Approved ₹320.50 based on verified receipt; disallowed remaining.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('APPROVED');
      expect(res.body.data.approvedAmount).toBe('320.50');
      expect(res.body.data.rejectionReason).toBeNull();
    });

    it('enforces Invariant 4: rejects rejection decision with missing, empty, or whitespace rejectionReason with 400 VALIDATION_ERROR', async () => {
      const emptyReasons = [
        {}, // missing rejectionReason
        { rejectionReason: '' },
        { rejectionReason: '    ' },
        { rejectionReason: '\t\n ' },
      ];

      for (const payload of emptyReasons) {
        const res = await request(app)
          .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            decision: 'REJECTED',
            ...payload,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('enforces Invariant 4: rejects rejectionReason shorter than 5 characters or exceeding 1000 characters with 400 VALIDATION_ERROR', async () => {
      const invalidLengthReasons = [
        'a',
        'no',
        'bad',
        'four', // 4 chars (< 5)
        'a'.repeat(1001), // Exceeds 1000
      ];

      for (const rejectionReason of invalidLengthReasons) {
        const res = await request(app)
          .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            decision: 'REJECTED',
            rejectionReason,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('enforces Invariant 4: rejects rejection decision containing approvedAmount with 400 VALIDATION_ERROR', async () => {
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'REJECTED',
          rejectionReason: 'Receipt was illegible and missing tax seal.',
          approvedAmount: 100.0,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'approvedAmount',
            message: 'Approved amount cannot be specified when rejecting an expense.',
          }),
        ])
      );
    });

    it('enforces Invariant 4: successfully rejects expense with valid justification', async () => {
      const freshRejectId = 'e5555555-5555-4555-a555-555555555555';
      repository.seedExpense(
        createSampleExpense({
          id: freshRejectId,
          status: 'SUBMITTED',
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/expenses/${freshRejectId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'REJECTED',
          rejectionReason: 'Receipt photo is corrupted and does not display the transaction reference.',
          auditNotes: 'Driver notified to re-upload clear Fastag statement.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('REJECTED');
      expect(res.body.data.approvedAmount).toBeNull();
      expect(res.body.data.rejectionReason).toBe(
        'Receipt photo is corrupted and does not display the transaction reference.'
      );
      expect(res.body.data.auditNotes).toBe('Driver notified to re-upload clear Fastag statement.');
    });

    it('enforces Invariant 5: tamper-proof reviewer identity derived strictly from token.sub with accurate timestamp and notes', async () => {
      const testExpenseId = 'e6666666-6666-4666-a666-666666666666';
      repository.seedExpense(
        createSampleExpense({
          id: testExpenseId,
          status: 'SUBMITTED',
        })
      );

      const beforeTime = new Date(Date.now() - 1000);

      const res = await request(app)
        .post(`/api/v1/admin/expenses/${testExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'APPROVED',
          auditNotes: 'Verified against Kerala State Toll Gate tariff card.',
        });

      const afterTime = new Date(Date.now() + 1000);

      expect(res.status).toBe(200);
      expect(res.body.data.reviewedBy).toBe(defaultAdminId);
      expect(res.body.data.auditNotes).toBe('Verified against Kerala State Toll Gate tariff card.');

      const reviewedAt = new Date(res.body.data.reviewedAt);
      expect(reviewedAt.getTime()).toBeGreaterThanOrEqual(beforeTime.getTime());
      expect(reviewedAt.getTime()).toBeLessThanOrEqual(afterTime.getTime());
    });

    it('enforces Invariant 6: financial decimal formatting and precision (exactly 2 decimal places, no float drift)', async () => {
      const testPrecisionId = 'e7777777-7777-4777-a777-777777777777';
      repository.seedExpense(
        createSampleExpense({
          id: testPrecisionId,
          amount: '33.33',
          status: 'SUBMITTED',
        })
      );

      // Approve with float 33.33
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${testPrecisionId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'APPROVED',
          approvedAmount: 33.33,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.approvedAmount).toBe('33.33');
      expect(res.body.data.approvedAmount).not.toBe('33.329999999999998');

      // Verify listing formats amounts to 2 decimals
      const resList = await request(app)
        .get(`/api/v1/admin/expenses?status=APPROVED`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resList.status).toBe(200);
      for (const exp of resList.body.data.expenses) {
        expect(exp.amount).toMatch(/^\d+\.\d{2}$/);
        if (exp.approvedAmount) {
          expect(exp.approvedAmount).toMatch(/^\d+\.\d{2}$/);
        }
      }
    });

    it('enforces Invariant 7: Commandment 5 Zero Credential Leakage via deep recursive audit of response payload', async () => {
      const forbiddenKeys = [
        'password',
        'passwordhash',
        'salt',
        'jwtsecret',
        'deliveryotp',
        'refreshtoken',
        'privatekey',
      ];

      const assertNoCredentialLeaks = (node: any, path = ''): void => {
        if (!node || typeof node !== 'object') return;

        if (Array.isArray(node)) {
          node.forEach((item, index) => assertNoCredentialLeaks(item, `${path}[${index}]`));
          return;
        }

        for (const [key, value] of Object.entries(node)) {
          const lowerKey = key.toLowerCase();
          for (const forbidden of forbiddenKeys) {
            expect(lowerKey).not.toContain(forbidden);
          }

          if (typeof value === 'string') {
            expect(value).not.toMatch(/^\$argon2[id]?\$/);
            if (value.length === 64 && /^[0-9a-f]{64}$/i.test(value)) {
              throw new Error(`Potential credential/token hash leak detected in field '${key}': ${value}`);
            }
          } else if (typeof value === 'object') {
            assertNoCredentialLeaks(value, `${path}.${key}`);
          }
        }
      };

      // 1. Audit GET /expenses/:id
      const resGet = await request(app)
        .get(`/api/v1/admin/expenses/${validExpenseId}`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resGet.status).toBe(200);
      assertNoCredentialLeaks(resGet.body);

      // 2. Audit GET /expenses
      const resList = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resList.status).toBe(200);
      assertNoCredentialLeaks(resList.body);

      // 3. Audit POST review response
      const resReview = await request(app)
        .post(`/api/v1/admin/expenses/${validExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ decision: 'APPROVED' });
      expect(resReview.status).toBe(200);
      assertNoCredentialLeaks(resReview.body);

      // 4. Raw JSON serialization audit
      const rawJson = JSON.stringify(resReview.body);
      expect(rawJson).not.toMatch(/\$argon2/i);
      expect(rawJson).not.toMatch(/"password"/i);
      expect(rawJson).not.toMatch(/"passwordHash"/i);
      expect(rawJson).not.toMatch(/"salt"/i);
      expect(rawJson).not.toMatch(/"jwtSecret"/i);
    });
  });

  // ============================================================================
  // SUITE 4: HTTP Method Invariants, Malicious Strings & Route Aliases
  // ============================================================================
  describe('Suite 4: HTTP Method Invariants, Malicious Strings & Route Aliases', () => {
    it('strictly disallows DELETE and PUT on /:id and /:id/review returning 404 or 405 without mutating state', async () => {
      const disallowedCalls = [
        { method: 'delete', path: `/api/v1/admin/expenses/${validExpenseId}` },
        { method: 'put', path: `/api/v1/admin/expenses/${validExpenseId}` },
        { method: 'delete', path: `/api/v1/admin/expenses/${validExpenseId}/review` },
        { method: 'put', path: `/api/v1/admin/expenses/${validExpenseId}/review` },
        { method: 'post', path: '/api/v1/admin/expenses' }, // Collection is GET only
      ];

      for (const call of disallowedCalls) {
        const res = await (request(app) as any)
          [call.method](call.path)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ decision: 'APPROVED' });

        expect([404, 405]).toContain(res.status);
        expect(res.status).not.toBe(500);

        // Assert state did not mutate
        const expense = await repository.findById(validExpenseId);
        expect(expense?.status).toBe('SUBMITTED');
        expect(expense?.approvedAmount).toBeNull();
      }
    });

    it('safely handles SQL Injection payloads in auditNotes and rejectionReason without execution or failure', async () => {
      const sqlInjectionReason = "'; DROP TABLE \"TripExpense\"; SELECT * FROM \"User\" WHERE '1'='1";
      const sqlInjectionNotes = "1'; UPDATE \"TripExpense\" SET \"status\"='APPROVED' WHERE '1'='1; --";

      const freshSqliId = 'e8888888-8888-4888-a888-888888888888';
      repository.seedExpense(
        createSampleExpense({
          id: freshSqliId,
          status: 'SUBMITTED',
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/expenses/${freshSqliId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'REJECTED',
          rejectionReason: sqlInjectionReason,
          auditNotes: sqlInjectionNotes,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.rejectionReason).toBe(sqlInjectionReason);
      expect(res.body.data.auditNotes).toBe(sqlInjectionNotes);

      // Verify saved verbatim in repository
      const saved = await repository.findById(freshSqliId);
      expect(saved?.rejectionReason).toBe(sqlInjectionReason);
      expect(saved?.auditNotes).toBe(sqlInjectionNotes);
    });

    it('safely handles XSS scripts and HTML injection payloads in auditNotes and rejectionReason without execution', async () => {
      const xssReason = '<script>alert("XSS")</script><img src=x onerror=alert(1)> Invalid Receipt';
      const xssNotes = '<svg/onload=alert("pwned")> Verified with audit team';

      const freshXssId = 'e8888888-8888-4888-b888-888888888888';
      repository.seedExpense(
        createSampleExpense({
          id: freshXssId,
          status: 'SUBMITTED',
        })
      );

      const res = await request(app)
        .post(`/api/v1/admin/expenses/${freshXssId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'REJECTED',
          rejectionReason: xssReason,
          auditNotes: xssNotes,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.rejectionReason).toBe(xssReason);
      expect(res.body.data.auditNotes).toBe(xssNotes);
    });

    it('accurately preserves Unicode, multilingual, and emoji inputs in auditNotes and rejectionReason', async () => {
      const malayalamNote = 'ടോൾ ഗേറ്റ് രസീത് പരിശോധിച്ചു. ₹350 അംഗീകരിച്ചു. 🚚✅';
      const hindiReason = 'राष्ट्रीय राजमार्ग टोल प्लाजा चालान अस्पष्ट है 🛣️❌';

      const unicodeApprovalId = 'e8888888-8888-4888-c888-888888888888';
      const unicodeRejectionId = 'e8888888-8888-4888-d888-888888888888';

      repository.seedExpense(
        createSampleExpense({
          id: unicodeApprovalId,
          status: 'SUBMITTED',
        })
      );
      repository.seedExpense(
        createSampleExpense({
          id: unicodeRejectionId,
          status: 'SUBMITTED',
        })
      );

      // Approval with Malayalam + Emoji
      const resApprove = await request(app)
        .post(`/api/v1/admin/expenses/${unicodeApprovalId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'APPROVED',
          auditNotes: malayalamNote,
        });

      expect(resApprove.status).toBe(200);
      expect(resApprove.body.data.auditNotes).toBe(malayalamNote);

      // Rejection with Hindi + Emoji
      const resReject = await request(app)
        .post(`/api/v1/admin/expenses/${unicodeRejectionId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          decision: 'REJECTED',
          rejectionReason: hindiReason,
        });

      expect(resReject.status).toBe(200);
      expect(resReject.body.data.rejectionReason).toBe(hindiReason);
    });

    it('guarantees complete route alias parity between POST /:id/review and PATCH /:id/review', async () => {
      const postExpenseId = 'e8888888-8888-4888-e888-888888888888';
      const patchExpenseId = 'e8888888-8888-4888-f888-888888888888';

      repository.seedExpense(
        createSampleExpense({
          id: postExpenseId,
          amount: '400.00',
          status: 'SUBMITTED',
        })
      );
      repository.seedExpense(
        createSampleExpense({
          id: patchExpenseId,
          amount: '400.00',
          status: 'SUBMITTED',
        })
      );

      const reviewPayload = {
        decision: 'APPROVED' as const,
        approvedAmount: 350.0,
        auditNotes: 'Route alias equivalence verification note',
      };

      // 1. Review via POST
      const resPost = await request(app)
        .post(`/api/v1/admin/expenses/${postExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(reviewPayload);

      // 2. Review via PATCH
      const resPatch = await request(app)
        .patch(`/api/v1/admin/expenses/${patchExpenseId}/review`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send(reviewPayload);

      expect(resPost.status).toBe(200);
      expect(resPatch.status).toBe(200);

      expect(resPost.body.data.status).toBe(resPatch.body.data.status);
      expect(resPost.body.data.approvedAmount).toBe(resPatch.body.data.approvedAmount);
      expect(resPost.body.data.auditNotes).toBe(resPatch.body.data.auditNotes);
      expect(resPost.body.data.reviewedBy).toBe(resPatch.body.data.reviewedBy);
      expect(resPost.body.message).toBe(resPatch.body.message);
    });
  });
});
