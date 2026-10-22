/**
 * ==============================================================================
 * Adversarial Integration & Security Test Suite: Admin Statements (EPIC-16)
 * File: tests/integration/admin-statements.adversarial.test.ts
 *
 * Exhaustive attack vector testing covering:
 * - Suite 1: Query & Body Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 3: Two-Person Verification Security Protocol (INV-4 Bypasses)
 * - Suite 4: Finite State Machine Violations & Invariant Integrity
 * - Suite 5: Double-Billing & Financial Relational Decimals (Penny Conservation)
 * - Suite 6: Brevo Outbound Email Resilience & Network Fault Injection
 * - Suite 7: Zero Information & Credential Leakage
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminStatementsModule } from '../../src/modules/admin-statements/index.js';
import { InMemoryAdminStatementsRepository } from '../helpers/in-memory-admin-statements.repository.js';
import {
  EligibleTripEntity,
  CompanyBillingInfoEntity,
} from '../../src/modules/admin-statements/types/admin-statements.types.js';
import { IEmailService } from '../../src/shared/utils/email.util.js';
import { env } from '../../src/config/env.config.js';

describe('Adversarial & Security Penetration Suite: Admin Statements (EPIC-16)', () => {
  let repository: InMemoryAdminStatementsRepository;
  let mockEmailService: IEmailService;
  let app: any;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const admin1Id = 'a0000000-0000-4000-a000-000000000001';
  const admin2Id = 'a0000000-0000-4000-a000-000000000002';
  const companyId = 'c0000000-0000-4000-a000-000000000001';

  const generateAdminToken = (
    sub: string,
    role = 'SUPER_ADMIN',
    isSuperAdmin = true,
    expiresIn = '15m',
    customSecret?: string
  ) => {
    return jwt.sign(
      {
        sub,
        email: `${sub}@hired.com`,
        role,
        isSuperAdmin,
      },
      customSecret || jwtSecret,
      { expiresIn: expiresIn as any }
    );
  };

  const generateNonAdminToken = (role: string, sub = 'u0000000-0000-4000-a000-000000000001') => {
    return jwt.sign(
      {
        sub,
        email: `${sub}@external.com`,
        role,
        isSuperAdmin: false,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  const sampleCompany: CompanyBillingInfoEntity = {
    id: companyId,
    companyName: 'Apex Intermodal Logistics',
    contactPerson: 'Suresh Kumar',
    contactEmail: 'billing@apexintermodal.com',
    contactPhone: '+919846112233',
    driverSplitPercent: '80.00',
    companySplitPercent: '20.00',
  };

  const sampleTrip: EligibleTripEntity = {
    id: 'b0000000-0000-4000-a000-000000000001',
    code: 'TRP-202610-001',
    driverId: 'd0000000-0000-4000-a000-000000000001',
    driverName: 'Mathew Thomas',
    driverCode: 'DRV-1001',
    tripAmount: '2500.00',
    driverSplitPercent: '80.00',
    companySplitPercent: '20.00',
    companyShareAmount: '500.00',
    walletCreditAmount: '2000.00',
    completedAt: new Date('2026-10-15T10:00:00.000Z'),
  };

  beforeEach(() => {
    repository = new InMemoryAdminStatementsRepository();
    repository.seedCompany(sampleCompany);
    repository.seedTrips([sampleTrip]);

    mockEmailService = {
      sendEmail: vi.fn().mockResolvedValue({ success: true, messageId: 'msg-brevo-adv-001' }),
      sendCompanyWelcomeEmail: vi.fn().mockResolvedValue({ success: true }),
      sendCompanyPasswordResetEmail: vi.fn().mockResolvedValue({ success: true }),
    };

    const statementsModule = createAdminStatementsModule(repository, mockEmailService);
    app = createApp({ customAdminStatementsModule: statementsModule });
  });

  // ============================================================================
  // SUITE 1: Query & Body Parameter Boundary, Type Confusion & Prototype Tampering
  // ============================================================================
  describe('Suite 1: Query & Body Parameter Boundary, Type Confusion & Prototype Tampering', () => {
    it('rejects malformed month formats with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken(admin1Id);
      const malformedMonths = [
        '2026-1',      // Missing leading zero
        '2026-13',     // Invalid month 13
        '2026-00',     // Invalid month 00
        '2026/10',     // Slash delimiter instead of hyphen
        '10-2026',     // Inverted MM-YYYY
        '2026-Oct',    // Named month string
        '',            // Empty string
        '   ',         // Whitespace string
      ];

      for (const invalidMonth of malformedMonths) {
        const res = await request(app)
          .post('/api/v1/admin/statements/generate')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ companyId, month: invalidMonth });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects non-string types for month payload with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken(admin1Id);

      const resNumeric = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ companyId, month: 202610 });

      expect(resNumeric.status).toBe(400);
      expect(resNumeric.body.error.code).toBe('VALIDATION_ERROR');

      const resObject = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ companyId, month: { year: 2026, month: 10 } });

      expect(resObject.status).toBe(400);
      expect(resObject.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects non-UUID formats for companyId and route parameters with 400', async () => {
      const adminToken = generateAdminToken(admin1Id);

      // Non-UUID in body
      const resBody = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ companyId: 'not-a-uuid-12345', month: '2026-10' });
      expect(resBody.status).toBe(400);
      expect(resBody.body.error.code).toBe('VALIDATION_ERROR');

      // Non-UUID in path params across endpoints
      const endpoints = [
        { method: 'get', url: '/api/v1/admin/statements/123-invalid-uuid' },
        { method: 'get', url: '/api/v1/admin/statements/123-invalid-uuid/line-items' },
        { method: 'post', url: '/api/v1/admin/statements/123-invalid-uuid/sign-off' },
        { method: 'post', url: '/api/v1/admin/statements/123-invalid-uuid/verify' },
        { method: 'post', url: '/api/v1/admin/statements/123-invalid-uuid/publish' },
      ];

      for (const ep of endpoints) {
        const res = await (request(app) as any)
          [ep.method](ep.url)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({});
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects pagination limit overflow and underflow on statements and line-items', async () => {
      const adminToken = generateAdminToken(admin1Id);

      // Statements list: limit min=1, max=100
      const invalidStatementLimits = [-5, 0, 101, 9999];
      for (const limit of invalidStatementLimits) {
        const res = await request(app)
          .get(`/api/v1/admin/statements?limit=${limit}`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }

      // Generate a statement to test line-items endpoint
      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = genRes.body.data.id;

      // Line items list: limit min=1, max=200
      const invalidLineItemLimits = [-1, 0, 201, 1000];
      for (const limit of invalidLineItemLimits) {
        const res = await request(app)
          .get(`/api/v1/admin/statements/${stmtId}/line-items?limit=${limit}`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects mass assignment & parameter tampering across all endpoints via Zod .strict()', async () => {
      const adminToken = generateAdminToken(admin1Id);

      // Tampered POST /generate
      const resGen = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          companyId,
          month: '2026-10',
          isAdmin: true,
          role: 'SUPERADMIN',
          status: 'PUBLISHED',
          totalTripAmount: 0,
        });
      expect(resGen.status).toBe(400);
      expect(resGen.body.error.code).toBe('VALIDATION_ERROR');

      // Generate a legitimate statement
      const legitGen = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = legitGen.body.data.id;

      // Tampered POST /:id/sign-off
      const resSignOff = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ notes: 'Note', status: 'VERIFIED', verifierAdminId: admin1Id });
      expect(resSignOff.status).toBe(400);
      expect(resSignOff.body.error.code).toBe('VALIDATION_ERROR');

      // Tampered POST /:id/verify
      const resVerify = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ action: 'APPROVE', bypassAudit: true, status: 'PUBLISHED' });
      expect(resVerify.status).toBe(400);
      expect(resVerify.body.error.code).toBe('VALIDATION_ERROR');

      // Tampered POST /:id/publish
      const resPublish = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/publish`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ emailDispatched: true, forcePublish: true });
      expect(resPublish.status).toBe(400);
      expect(resPublish.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('thwarts prototype pollution attacks via query strings with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken(admin1Id);

      const protoPollutionUrls = [
        '/api/v1/admin/statements?__proto__[polluted]=true',
        '/api/v1/admin/statements?constructor.prototype.isAdmin=true',
        '/api/v1/admin/statements?page=1&__proto__[admin]=1',
      ];

      for (const url of protoPollutionUrls) {
        const res = await request(app)
          .get(url)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(res.body.error.message).toMatch(/prototype tampering/i);
      }
    });
  });

  // ============================================================================
  // SUITE 2: Authentication, Authorization & RBAC Attack Vectors
  // ============================================================================
  describe('Suite 2: Authentication, Authorization & RBAC Attack Vectors', () => {
    it('blocks unauthenticated requests with 401 UNAUTHORIZED across all endpoints', async () => {
      const endpoints = [
        { method: 'post', url: '/api/v1/admin/statements/generate', body: { companyId, month: '2026-10' } },
        { method: 'get', url: '/api/v1/admin/statements' },
        { method: 'get', url: `/api/v1/admin/statements/${sampleTrip.id}` },
        { method: 'get', url: `/api/v1/admin/statements/${sampleTrip.id}/line-items` },
        { method: 'post', url: `/api/v1/admin/statements/${sampleTrip.id}/sign-off`, body: {} },
        { method: 'post', url: `/api/v1/admin/statements/${sampleTrip.id}/verify`, body: { action: 'APPROVE' } },
        { method: 'post', url: `/api/v1/admin/statements/${sampleTrip.id}/publish`, body: {} },
      ];

      for (const ep of endpoints) {
        const req = (request(app) as any)[ep.method](ep.url);
        if (ep.body) req.send(ep.body);
        const res = await req;
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    });

    it('rejects malformed authorization headers with 401 UNAUTHORIZED', async () => {
      const malformedHeaders = [
        'Bearer ',                       // Empty bearer token
        'Bearer   ',                     // Whitespace bearer
        'Basic dXNlcjpwYXNz',            // Basic Auth scheme
        'Token some-token-value',        // Token scheme
        'JWT some-jwt-string',           // JWT scheme without Bearer
        'SomeRandomStringWithoutBearer', // Plain string
      ];

      for (const header of malformedHeaders) {
        const res = await request(app)
          .get('/api/v1/admin/statements')
          .set('Authorization', header);

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    });

    it('rejects expired, forged, and invalid signature JWTs with 401 UNAUTHORIZED', async () => {
      // 1. Expired JWT
      const expiredToken = generateAdminToken(admin1Id, 'SUPER_ADMIN', true, '-10s');
      const resExpired = await request(app)
        .get('/api/v1/admin/statements')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(resExpired.status).toBe(401);
      expect(resExpired.body.error.code).toBe('UNAUTHORIZED');

      // 2. Token signed with wrong secret (forgery attempt)
      const forgedToken = generateAdminToken(admin1Id, 'SUPER_ADMIN', true, '15m', 'malicious-attacker-secret');
      const resForged = await request(app)
        .get('/api/v1/admin/statements')
        .set('Authorization', `Bearer ${forgedToken}`);
      expect(resForged.status).toBe(401);
      expect(resForged.body.error.code).toBe('UNAUTHORIZED');

      // 3. Garbage token
      const resGarbage = await request(app)
        .get('/api/v1/admin/statements')
        .set('Authorization', 'Bearer eyJhbGciOiJIUzI1NiJ9.corrupted.payload');
      expect(resGarbage.status).toBe(401);
      expect(resGarbage.body.error.code).toBe('UNAUTHORIZED');
    });

    it('blocks privilege escalation: non-admin roles (DRIVER, COMPANY_ADMIN, PASSENGER) receive 403 FORBIDDEN', async () => {
      const unauthorizedRoles = ['DRIVER', 'COMPANY_ADMIN', 'PASSENGER', 'GUEST', 'CUSTOMER_SUPPORT'];

      for (const role of unauthorizedRoles) {
        const token = generateNonAdminToken(role);

        const res = await request(app)
          .post('/api/v1/admin/statements/generate')
          .set('Authorization', `Bearer ${token}`)
          .send({ companyId, month: '2026-10' });

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('FORBIDDEN');
      }
    });

    it('permits authorized administrative roles (SUPER_ADMIN, DISPATCHER, FINANCE_ADMIN)', async () => {
      const allowedRoles = [
        { role: 'SUPER_ADMIN', isSuperAdmin: true },
        { role: 'DISPATCHER', isSuperAdmin: false },
        { role: 'FINANCE_ADMIN', isSuperAdmin: false },
      ];

      for (const r of allowedRoles) {
        const token = generateAdminToken(admin1Id, r.role, r.isSuperAdmin);

        const res = await request(app)
          .get('/api/v1/admin/statements')
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      }
    });
  });

  // ============================================================================
  // SUITE 3: Two-Person Verification Security Protocol (INV-4 Bypasses)
  // ============================================================================
  describe('Suite 3: The Two-Person Verification Security Protocol (INV-4 Bypasses)', () => {
    it('strictly forbids self-verification by creator admin with 403 FORBIDDEN', async () => {
      const admin1Token = generateAdminToken(admin1Id);

      // Admin 1 creates and signs off
      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = genRes.body.data.id;

      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ notes: 'Admin 1 signed off' });

      // Admin 1 attempts self-verification
      const selfVerifyRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ action: 'APPROVE', notes: 'Trying to approve my own ledger' });

      expect(selfVerifyRes.status).toBe(403);
      expect(selfVerifyRes.body.error.code).toBe('FORBIDDEN');
      expect(selfVerifyRes.body.error.message).toBe('You do not have permission to do that.');

      // Invariant: Statement remains in PENDING_VERIFICATION
      const checkStmt = await repository.findById(stmtId);
      expect(checkStmt?.status).toBe('PENDING_VERIFICATION');
      expect(checkStmt?.verifierAdminId).toBeNull();
    });

    it('extracts verifierAdminId strictly from authenticated JWT claim, preventing payload identity spoofing', async () => {
      const admin1Token = generateAdminToken(admin1Id);

      // Generate & sign off
      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = genRes.body.data.id;

      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      // Admin 1 attempts to verify by spoofing another admin id in body (blocked by .strict() schema)
      const spoofRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ action: 'APPROVE', verifierAdminId: admin2Id });

      expect(spoofRes.status).toBe(400);
      expect(spoofRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('forbids second verification once statement is already VERIFIED (409 Conflict)', async () => {
      const admin1Token = generateAdminToken(admin1Id);
      const admin2Token = generateAdminToken(admin2Id);
      const admin3Id = 'a0000000-0000-4000-a000-000000000003';
      const admin3Token = generateAdminToken(admin3Id);

      // Step 1: Draft
      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = genRes.body.data.id;

      // Step 2: Sign-off
      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      // Step 3: Admin 2 verifies (transitions to VERIFIED)
      const v2Res = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${admin2Token}`)
        .send({ action: 'APPROVE' });
      expect(v2Res.status).toBe(200);
      expect(v2Res.body.data.status).toBe('VERIFIED');

      // Step 4: Admin 3 attempts duplicate verification -> 409 Conflict
      const v3Res = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${admin3Token}`)
        .send({ action: 'APPROVE' });
      expect(v3Res.status).toBe(409);
      expect(v3Res.body.error.code).toBe('CONFLICT');
    });
  });

  // ============================================================================
  // SUITE 4: Finite State Machine Violations & Invariant Integrity
  // ============================================================================
  describe('Suite 4: Finite State Machine Violations & Invariant Integrity', () => {
    it('disallows state skipping: cannot publish a DRAFT statement (409 Conflict)', async () => {
      const admin1Token = generateAdminToken(admin1Id);

      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = genRes.body.data.id;

      const pubRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/publish`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      expect(pubRes.status).toBe(409);
      expect(pubRes.body.error.code).toBe('CONFLICT');
    });

    it('disallows state skipping: cannot publish a PENDING_VERIFICATION statement (409 Conflict)', async () => {
      const admin1Token = generateAdminToken(admin1Id);

      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = genRes.body.data.id;

      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      const pubRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/publish`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      expect(pubRes.status).toBe(409);
      expect(pubRes.body.error.code).toBe('CONFLICT');
    });

    it('disallows signing off already VERIFIED or PUBLISHED statements (409 Conflict)', async () => {
      const admin1Token = generateAdminToken(admin1Id);
      const admin2Token = generateAdminToken(admin2Id);

      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = genRes.body.data.id;

      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${admin2Token}`)
        .send({ action: 'APPROVE' });

      // Attempt sign-off on VERIFIED statement
      const signOffVerified = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});
      expect(signOffVerified.status).toBe(409);
      expect(signOffVerified.body.error.code).toBe('CONFLICT');

      // Publish it
      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/publish`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      // Attempt sign-off on PUBLISHED statement
      const signOffPublished = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});
      expect(signOffPublished.status).toBe(409);
      expect(signOffPublished.body.error.code).toBe('CONFLICT');
    });

    it('fuzzes verification action with invalid strings, asserting 400 VALIDATION_ERROR', async () => {
      const admin1Token = generateAdminToken(admin1Id);
      const admin2Token = generateAdminToken(admin2Id);

      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = genRes.body.data.id;

      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      const fuzzedActions = ['MAYBE', 'DELETE', 'approve', 'reject', 'PENDING', '123', null, {}];

      for (const action of fuzzedActions) {
        const res = await request(app)
          .post(`/api/v1/admin/statements/${stmtId}/verify`)
          .set('Authorization', `Bearer ${admin2Token}`)
          .send({ action });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('handles REJECT action properly: resets statement to DRAFT and allows full re-approval cycle', async () => {
      const admin1Token = generateAdminToken(admin1Id);
      const admin2Token = generateAdminToken(admin2Id);

      // 1. Generate Draft
      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = genRes.body.data.id;

      // 2. Sign off
      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      // 3. Admin 2 rejects statement
      const rejectRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${admin2Token}`)
        .send({ action: 'REJECT', notes: 'Disputed commission calculation' });

      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.data.status).toBe('DRAFT');
      expect(rejectRes.body.data.firstVerifiedAt).toBeNull();
      expect(rejectRes.body.data.verifierAdminId).toBeNull();

      // 4. Admin 1 re-signs off statement
      const resignRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ notes: 'Commission dispute resolved' });
      expect(resignRes.status).toBe(200);
      expect(resignRes.body.data.status).toBe('PENDING_VERIFICATION');

      // 5. Admin 2 now approves statement
      const approveRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${admin2Token}`)
        .send({ action: 'APPROVE', notes: 'Audit verified' });
      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.status).toBe('VERIFIED');
    });
  });

  // ============================================================================
  // SUITE 5: Double-Billing & Financial Relational Decimals (Penny Conservation)
  // ============================================================================
  describe('Suite 5: Double-Billing & Financial Relational Decimals (Penny Conservation)', () => {
    it('enforces INV-1: duplicate statement for same (companyId, month) throws 409 Conflict', async () => {
      const adminToken = generateAdminToken(admin1Id);

      // First generation succeeds
      const firstRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ companyId, month: '2026-10' });
      expect(firstRes.status).toBe(201);

      // Second generation attempt for exact same month throws Conflict
      const secondRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ companyId, month: '2026-10' });

      expect(secondRes.status).toBe(409);
      expect(secondRes.body.error.code).toBe('DUPLICATE_ENTITY');
    });

    it('enforces INV-2 & INV-3: billed trips are excluded from future statements, preventing double billing', async () => {
      const adminToken = generateAdminToken(admin1Id);

      // Generate October statement (consumes sampleTrip)
      const octRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ companyId, month: '2026-10' });
      expect(octRes.status).toBe(201);

      // Attempting to generate another statement for November with no new trips fails with 400
      const novRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ companyId, month: '2026-11' });

      expect(novRes.status).toBe(400);
      expect(novRes.body.error.code).toBe('BAD_REQUEST');
    });

    it('enforces INV-6: exact penny conservation across 100 trips with non-integer splits', async () => {
      const adminToken = generateAdminToken(admin1Id);
      const multiCompanyId = 'c0000000-0000-4000-a000-000000000099';

      repository.clear();
      repository.seedCompany({
        id: multiCompanyId,
        companyName: 'High Volume Fleet',
        contactPerson: 'Fleet Master',
        contactEmail: 'fleet@highvolume.com',
        contactPhone: '+919999988888',
        driverSplitPercent: '73.50',
        companySplitPercent: '26.50',
      });

      // Seed 100 trips with odd pricing (cents like .33, .67, .49, .99)
      const testTrips: EligibleTripEntity[] = [];
      let expectedTotalCents = 0;
      let expectedDriverCents = 0;
      let expectedCompanyCents = 0;

      for (let i = 1; i <= 100; i++) {
        // Varying trip amounts from 10.33 to 500.99
        const cents = 1000 + (i * 177) % 49000;
        const tripAmount = (cents / 100).toFixed(2);
        const tripCents = Math.round(Number(tripAmount) * 100);

        const driverSplit = 73.5;
        const driverShareCents = Math.round((tripCents * driverSplit) / 100);
        const companyShareCents = tripCents - driverShareCents; // Penny conservation

        expectedTotalCents += tripCents;
        expectedDriverCents += driverShareCents;
        expectedCompanyCents += companyShareCents;

        testTrips.push({
          id: `b0000000-0000-4000-b000-${String(i).padStart(12, '0')}`,
          code: `TRP-HV-${i}`,
          driverId: 'd0000000-0000-4000-a000-000000000001',
          driverName: 'Driver X',
          driverCode: 'DRV-X',
          tripAmount,
          driverSplitPercent: '73.50',
          companySplitPercent: '26.50',
          companyShareAmount: (companyShareCents / 100).toFixed(2),
          walletCreditAmount: (driverShareCents / 100).toFixed(2),
          completedAt: new Date('2026-10-20T12:00:00.000Z'),
        });
      }

      repository.seedTrips(testTrips);

      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ companyId: multiCompanyId, month: '2026-10' });

      expect(genRes.status).toBe(201);
      const data = genRes.body.data;

      // 1. Verify trip count
      expect(data.tripsCount).toBe(100);

      // 2. Exact sum of totals down to the cent
      const totalAmountCents = Math.round(data.totalTripAmount * 100);
      const totalDriverCents = Math.round(data.totalDriverShare * 100);
      const totalCompanyCents = Math.round(data.totalCompanyShare * 100);

      expect(totalAmountCents).toBe(expectedTotalCents);
      expect(totalDriverCents).toBe(expectedDriverCents);
      expect(totalCompanyCents).toBe(expectedCompanyCents);

      // Invariant: totalTripAmount MUST equal totalDriverShare + totalCompanyShare
      expect(totalDriverCents + totalCompanyCents).toBe(totalAmountCents);

      // 3. Verify each individual line item satisfies penny conservation
      for (const lineItem of data.lineItems) {
        const itemTripCents = Math.round(lineItem.tripAmount * 100);
        const itemDriverCents = Math.round(lineItem.driverShare * 100);
        const itemCompanyCents = Math.round(lineItem.companyShare * 100);
        expect(itemDriverCents + itemCompanyCents).toBe(itemTripCents);
      }
    });
  });

  // ============================================================================
  // SUITE 6: Brevo Outbound Email Resilience & Network Fault Injection
  // ============================================================================
  describe('Suite 6: Brevo Outbound Email Resilience & Network Fault Injection', () => {
    it('remains PUBLISHED with 200 OK even when Brevo throws a network timeout (INV-7)', async () => {
      const admin1Token = generateAdminToken(admin1Id);
      const admin2Token = generateAdminToken(admin2Id);

      // Simulate Brevo network timeout
      mockEmailService.sendEmail = vi.fn().mockRejectedValue(new Error('Brevo REST API Connection Timeout: ETIMEDOUT'));

      // 1. Generate & sign off & verify
      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = genRes.body.data.id;

      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${admin2Token}`)
        .send({ action: 'APPROVE' });

      // 2. Publish statement under network outage
      const pubRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/publish`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      // Invariant: Publication does NOT fail, status 200 OK is returned
      expect(pubRes.status).toBe(200);
      expect(pubRes.body.success).toBe(true);
      expect(pubRes.body.data.status).toBe('PUBLISHED');
      expect(pubRes.body.data.emailDispatched).toBe(false);

      // Database status is definitely PUBLISHED
      const dbRecord = await repository.findById(stmtId);
      expect(dbRecord?.status).toBe('PUBLISHED');
      expect(dbRecord?.publishedAt).toBeDefined();
    });

    it('handles Brevo 500 error gracefully without rolling back PUBLISHED state', async () => {
      const admin1Token = generateAdminToken(admin1Id);
      const admin2Token = generateAdminToken(admin2Id);

      mockEmailService.sendEmail = vi.fn().mockRejectedValue(new Error('Brevo HTTP 500 Internal Server Error'));

      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2026-10' });
      const stmtId = genRes.body.data.id;

      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${admin2Token}`)
        .send({ action: 'APPROVE' });

      const pubRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/publish`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      expect(pubRes.status).toBe(200);
      expect(pubRes.body.data.status).toBe('PUBLISHED');
      expect(pubRes.body.data.emailDispatched).toBe(false);
    });
  });

  // ============================================================================
  // SUITE 7: Zero Information & Credential Leakage
  // ============================================================================
  describe('Suite 7: Zero Information & Credential Leakage', () => {
    function assertNoCredentialLeakage(obj: any): void {
      if (!obj || typeof obj !== 'object') return;

      const forbiddenKeys = [
        'password',
        'passwordhash',
        'tokenhash',
        'resettoken',
        'salt',
        'secret',
        'privatekey',
        'accesssecret',
        'refreshtoken',
      ];

      for (const [key, value] of Object.entries(obj)) {
        const lowerKey = key.toLowerCase();
        for (const forbidden of forbiddenKeys) {
          expect(lowerKey).not.toContain(forbidden);
        }

        if (typeof value === 'string') {
          // Check for Argon2 hash patterns
          expect(value).not.toMatch(/^\$argon2[id]?\$/);
          // Check for long hex/base64 token hashes
          if (value.length >= 64 && /^[0-9a-f]{64}$/i.test(value)) {
            throw new Error(`Potential credential/token hash leak detected in field '${key}': ${value}`);
          }
        } else if (typeof value === 'object') {
          assertNoCredentialLeakage(value);
        }
      }
    }

    it('ensures zero credential or internal hash leakage across all endpoints responses', async () => {
      const admin1Token = generateAdminToken(admin1Id);
      const admin2Token = generateAdminToken(admin2Id);

      // 1. Generate Draft
      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2026-10' });
      expect(genRes.status).toBe(201);
      assertNoCredentialLeakage(genRes.body);

      const stmtId = genRes.body.data.id;

      // 2. List statements
      const listRes = await request(app)
        .get('/api/v1/admin/statements')
        .set('Authorization', `Bearer ${admin1Token}`);
      expect(listRes.status).toBe(200);
      assertNoCredentialLeakage(listRes.body);

      // 3. Get statement by ID
      const getRes = await request(app)
        .get(`/api/v1/admin/statements/${stmtId}`)
        .set('Authorization', `Bearer ${admin1Token}`);
      expect(getRes.status).toBe(200);
      assertNoCredentialLeakage(getRes.body);

      // 4. Get line items
      const linesRes = await request(app)
        .get(`/api/v1/admin/statements/${stmtId}/line-items`)
        .set('Authorization', `Bearer ${admin1Token}`);
      expect(linesRes.status).toBe(200);
      assertNoCredentialLeakage(linesRes.body);

      // 5. Sign off
      const signRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});
      expect(signRes.status).toBe(200);
      assertNoCredentialLeakage(signRes.body);

      // 6. Verify
      const verifyRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${admin2Token}`)
        .send({ action: 'APPROVE' });
      expect(verifyRes.status).toBe(200);
      assertNoCredentialLeakage(verifyRes.body);

      // 7. Publish
      const pubRes = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/publish`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});
      expect(pubRes.status).toBe(200);
      assertNoCredentialLeakage(pubRes.body);
    });
  });
});
