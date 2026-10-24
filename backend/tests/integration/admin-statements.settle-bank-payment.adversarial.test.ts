/**
 * ==============================================================================
 * Adversarial Integration & Security Test Suite: Settle Bank Payment Desk (ADM-033 / US-073)
 * File: tests/integration/admin-statements.settle-bank-payment.adversarial.test.ts
 *
 * Exhaustive attack vector testing covering:
 * - Suite 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 3: Domain Invariants, Financial Integrity & UTR Uniqueness Stress
 * - Suite 4: HTTP Method Invariants & Malicious Strings
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../src/app.js';
import { createAdminStatementsModule } from '../../src/modules/admin-statements/index.js';
import { InMemoryAdminStatementsRepository } from '../helpers/in-memory-admin-statements.repository.js';
import {
  EligibleTripEntity,
  CompanyBillingInfoEntity,
} from '../../src/modules/admin-statements/types/admin-statements.types.js';
import { IEmailService } from '../../src/shared/utils/email.util.js';
import { env } from '../../src/config/env.config.js';

describe('Adversarial & Security Penetration Suite: Settle Bank Payment Desk (ADM-033 / US-073)', () => {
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
    companyName: 'Kochi Express Logistics',
    contactPerson: 'Manoj Pillai',
    contactEmail: 'manoj@kochiepxress.com',
    contactPhone: '+919846001122',
    driverSplitPercent: '80.00',
    companySplitPercent: '20.00',
  };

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
        expect(value).not.toMatch(/^\$argon2[id]?\$/);
        if (value.length >= 64 && /^[0-9a-f]{64}$/i.test(value)) {
          throw new Error(`Potential credential/token hash leak detected in field '${key}': ${value}`);
        }
      } else if (typeof value === 'object') {
        assertNoCredentialLeakage(value);
      }
    }
  }

  beforeEach(() => {
    repository = new InMemoryAdminStatementsRepository();
    repository.seedCompany(sampleCompany);

    mockEmailService = {
      sendEmail: vi.fn().mockResolvedValue({ success: true, messageId: 'msg-brevo-999' }),
      sendCompanyWelcomeEmail: vi.fn().mockResolvedValue({ success: true }),
      sendCompanyPasswordResetEmail: vi.fn().mockResolvedValue({ success: true }),
    };

    const statementsModule = createAdminStatementsModule(repository, mockEmailService);
    app = createApp({ customAdminStatementsModule: statementsModule });
  });

  const createAndPublishStatement = async (
    month = '2026-01',
    tripAmount = '1500.00',
    tripCode = `TRP-${month}-${Math.floor(Math.random() * 9000 + 1000)}`
  ): Promise<{ statementId: string; amount: number }> => {
    const trip: EligibleTripEntity = {
      id: randomUUID(),
      code: tripCode,
      driverId: 'd0000000-0000-4000-a000-000000000001',
      driverName: 'Antony Varghese',
      driverCode: 'DRV-2001',
      tripAmount,
      driverSplitPercent: '80.00',
      companySplitPercent: '20.00',
      companyShareAmount: (Number(tripAmount) * 0.2).toFixed(2),
      walletCreditAmount: (Number(tripAmount) * 0.8).toFixed(2),
      completedAt: new Date(`${month}-10T14:30:00.000Z`),
    };
    repository.seedTrips([trip]);

    const admin1Token = generateAdminToken(admin1Id);
    const admin2Token = generateAdminToken(admin2Id);

    // 1. Generate Draft
    const genRes = await request(app)
      .post('/api/v1/admin/statements/generate')
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({
        companyId,
        month,
      });
    const statementId = genRes.body.data.id;

    // 2. Sign Off
    await request(app)
      .post(`/api/v1/admin/statements/${statementId}/sign-off`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({});

    // 3. Verify
    await request(app)
      .post(`/api/v1/admin/statements/${statementId}/verify`)
      .set('Authorization', `Bearer ${admin2Token}`)
      .send({ action: 'APPROVE' });

    // 4. Publish
    await request(app)
      .post(`/api/v1/admin/statements/${statementId}/publish`)
      .set('Authorization', `Bearer ${admin2Token}`)
      .send({});

    return { statementId, amount: Number(tripAmount) };
  };

  // ============================================================================
  // SUITE 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering
  // ============================================================================
  describe('Suite 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering', () => {
    it('rejects non-RFC-4122 UUID path params with 400 VALIDATION_ERROR', async () => {
      const adminToken = generateAdminToken(admin1Id);
      const invalidPathParams = [
        'not-a-valid-uuid',
        '12345',
        '   ',
        'g0000000-0000-4000-a000-000000000001', // Invalid hex 'g'
        '1 OR 1=1',
        "1; DROP TABLE statements--",
      ];

      for (const invalidId of invalidPathParams) {
        const res = await request(app)
          .post(`/api/v1/admin/statements/${encodeURIComponent(invalidId)}/settle-bank-payment`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            utrNumber: 'HDFC1234567890',
            paymentDate: '2026-01-23T10:00:00.000Z',
            bankName: 'HDFC Bank',
            amountPaid: 1500.0,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects raw JSON prototype pollution attempts via Zod .strict() without polluting Object.prototype', async () => {
      const { statementId, amount } = await createAndPublishStatement('2026-01');
      const adminToken = generateAdminToken(admin1Id);

      const rawPayload = `{"utrNumber":"HDFC1234567890","paymentDate":"2026-01-23T10:00:00.000Z","bankName":"HDFC Bank","amountPaid":${amount},"__proto__":{"polluted":true}}`;

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it('rejects constructor prototype tampering via Zod .strict()', async () => {
      const { statementId, amount } = await createAndPublishStatement('2026-02');
      const adminToken = generateAdminToken(admin1Id);

      const rawPayload = `{"utrNumber":"HDFC1234567890","paymentDate":"2026-02-23T10:00:00.000Z","bankName":"HDFC Bank","amountPaid":${amount},"constructor":{"prototype":{"isAdmin":true}}}`;

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).isAdmin).toBeUndefined();
    });

    it('rejects mass assignment and unknown property injection via Zod .strict()', async () => {
      const { statementId, amount } = await createAndPublishStatement('2026-03');
      const adminToken = generateAdminToken(admin1Id);

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2026-03-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
          status: 'PAID',
          settledAt: '2020-01-01T00:00:00.000Z',
          settledByAdminId: admin1Id,
          totalTripAmount: 0,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message.toLowerCase()).toContain('unrecognized');
    });

    it('catches automated bots filling honeypot trap with 401 INVALID_CREDENTIALS', async () => {
      const { statementId, amount } = await createAndPublishStatement('2026-04');
      const adminToken = generateAdminToken(admin1Id);

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2026-04-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
          _hp_company_url: 'https://spam-bot.net',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');

      // Ensure statement state remains untouched
      const dbRecord = await repository.findById(statementId);
      expect(dbRecord?.status).toBe('PUBLISHED');
    });

    it('permits benign requests sending clean empty _hp_company_url honeypot field', async () => {
      const { statementId, amount } = await createAndPublishStatement('2026-05');
      const adminToken = generateAdminToken(admin1Id);

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202605230001',
          paymentDate: '2026-05-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
          _hp_company_url: '',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('PAID');
    });

    it('enforces string length boundaries on bankName (min 2, max 100)', async () => {
      const { statementId, amount } = await createAndPublishStatement('2026-06');
      const adminToken = generateAdminToken(admin1Id);

      // 1 char -> 400
      const res1 = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2026-06-23T10:00:00.000Z',
          bankName: 'A',
          amountPaid: amount,
        });
      expect(res1.status).toBe(400);
      expect(res1.body.error.code).toBe('VALIDATION_ERROR');

      // 101 chars -> 400
      const res101 = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2026-06-23T10:00:00.000Z',
          bankName: 'A'.repeat(101),
          amountPaid: amount,
        });
      expect(res101.status).toBe(400);
      expect(res101.body.error.code).toBe('VALIDATION_ERROR');

      // 2 chars -> 200 OK
      const res2 = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202606230001',
          paymentDate: '2026-06-23T10:00:00.000Z',
          bankName: 'AB',
          amountPaid: amount,
        });
      expect(res2.status).toBe(200);
      expect(res2.body.data.bankName).toBe('AB');

      // 100 chars -> 200 OK (tested on a fresh statement)
      const fresh = await createAndPublishStatement('2026-07');
      const res100 = await request(app)
        .post(`/api/v1/admin/statements/${fresh.statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202607230001',
          paymentDate: '2026-07-23T10:00:00.000Z',
          bankName: 'A'.repeat(100),
          amountPaid: fresh.amount,
        });
      expect(res100.status).toBe(200);
      expect(res100.body.data.bankName).toBe('A'.repeat(100));
    });

    it('enforces string length boundaries on notes (max 1000)', async () => {
      const { statementId, amount } = await createAndPublishStatement('2026-08');
      const adminToken = generateAdminToken(admin1Id);

      // 1001 chars -> 400
      const res1001 = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2026-08-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
          notes: 'A'.repeat(1001),
        });
      expect(res1001.status).toBe(400);
      expect(res1001.body.error.code).toBe('VALIDATION_ERROR');

      // 1000 chars -> 200 OK
      const res1000 = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202608230001',
          paymentDate: '2026-08-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
          notes: 'A'.repeat(1000),
        });
      expect(res1000.status).toBe(200);
      expect(res1000.body.data.status).toBe('PAID');
    });

    it('enforces UTR regex boundaries (alphanumeric, 12 to 22 characters)', async () => {
      const { statementId, amount } = await createAndPublishStatement('2026-09');
      const adminToken = generateAdminToken(admin1Id);

      const invalidUtrs = [
        'HDFC1234567', // 11 chars (< 12)
        'HDFC1234567890123456789', // 23 chars (> 22)
        'HDFC-2026-1023', // Hyphens disallowed
        'HDFC@12345678', // Special character @
        'HDFC 12345678', // Spaces disallowed
        'HDFC_12345678', // Underscore disallowed
        '', // Empty string
      ];

      for (const utr of invalidUtrs) {
        const res = await request(app)
          .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            utrNumber: utr,
            paymentDate: '2026-09-23T10:00:00.000Z',
            bankName: 'HDFC Bank',
            amountPaid: amount,
          });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }

      // Exactly 12 chars -> 200 OK
      const res12 = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC12345678', // 12 chars
          paymentDate: '2026-09-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
        });
      expect(res12.status).toBe(200);
      expect(res12.body.data.utrNumber).toBe('HDFC12345678');

      // Exactly 22 chars -> 200 OK (on fresh statement)
      const fresh = await createAndPublishStatement('2025-01');
      const res22 = await request(app)
        .post(`/api/v1/admin/statements/${fresh.statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC123456789012345678', // 22 chars
          paymentDate: '2025-01-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: fresh.amount,
        });
      expect(res22.status).toBe(200);
      expect(res22.body.data.utrNumber).toBe('HDFC123456789012345678');
    });

    it('rejects future payment dates and malformed date strings with 400 VALIDATION_ERROR', async () => {
      const { statementId, amount } = await createAndPublishStatement('2025-02');
      const adminToken = generateAdminToken(admin1Id);

      const invalidDates = [
        new Date(Date.now() + 86400000).toISOString(), // Tomorrow
        new Date(Date.now() + 86400000 * 30).toISOString(), // 30 days future
        'not-a-date',
        '2026-13-45',
        'invalid-format-date',
        '',
      ];

      for (const d of invalidDates) {
        const res = await request(app)
          .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            utrNumber: 'HDFC1234567890',
            paymentDate: d,
            bankName: 'HDFC Bank',
            amountPaid: amount,
          });

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects invalid amounts (negative, zero, non-numeric, 3+ decimal places) with 400', async () => {
      const { statementId } = await createAndPublishStatement('2025-03');
      const adminToken = generateAdminToken(admin1Id);

      // Negative
      const resNeg = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2025-03-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: -100,
        });
      expect(resNeg.status).toBe(400);

      // Zero
      const resZero = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2025-03-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: 0,
        });
      expect(resZero.status).toBe(400);

      // 3 decimals
      const res3Dec = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2025-03-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: 1500.005,
        });
      expect(res3Dec.status).toBe(400);

      // 4 decimals
      const res4Dec = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2025-03-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: 1500.1234,
        });
      expect(res4Dec.status).toBe(400);

      // String amount (type confusion)
      const resString = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2025-03-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: '1500.00',
        });
      expect(resString.status).toBe(400);
    });
  });

  // ============================================================================
  // SUITE 2: Authentication, Authorization & RBAC Attack Vectors
  // ============================================================================
  describe('Suite 2: Authentication, Authorization & RBAC Attack Vectors', () => {
    it('blocks requests missing the Authorization header with 401 UNAUTHORIZED', async () => {
      const { statementId, amount } = await createAndPublishStatement('2025-04');

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2025-04-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('blocks malformed Authorization headers with 401 UNAUTHORIZED', async () => {
      const { statementId, amount } = await createAndPublishStatement('2025-05');
      const malformedHeaders = [
        'Basic dXNlcjpwYXNz',
        'Bearer',
        'Bearer ',
        'Bearer corrupted.jwt.signature',
        'Token eyJhbGciOi...',
      ];

      for (const header of malformedHeaders) {
        const res = await request(app)
          .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
          .set('Authorization', header)
          .send({
            utrNumber: 'HDFC1234567890',
            paymentDate: '2025-05-23T10:00:00.000Z',
            bankName: 'HDFC Bank',
            amountPaid: amount,
          });

        expect(res.status).toBe(401);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    });

    it('blocks expired, forged secret, and signature-tampered JWT tokens with 401 UNAUTHORIZED', async () => {
      const { statementId, amount } = await createAndPublishStatement('2025-06');

      // 1. Expired token
      const expiredToken = generateAdminToken(admin1Id, 'SUPER_ADMIN', true, '-1s');
      const resExpired = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${expiredToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2025-06-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
        });
      expect(resExpired.status).toBe(401);
      expect(resExpired.body.error.code).toBe('UNAUTHORIZED');

      // 2. Forged secret
      const forgedToken = generateAdminToken(
        admin1Id,
        'SUPER_ADMIN',
        true,
        '15m',
        'malicious-intruder-secret-key-2026'
      );
      const resForged = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${forgedToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2025-06-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
        });
      expect(resForged.status).toBe(401);
      expect(resForged.body.error.code).toBe('UNAUTHORIZED');

      // 3. Tampered signature
      const validToken = generateAdminToken(admin1Id);
      const tamperedToken = validToken.slice(0, -6) + 'abc123';
      const resTampered = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${tamperedToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2025-06-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
        });
      expect(resTampered.status).toBe(401);
      expect(resTampered.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects privilege escalation attempts from non-admin roles with 403 FORBIDDEN', async () => {
      const { statementId, amount } = await createAndPublishStatement('2025-07');
      const nonAdminRoles = ['DRIVER', 'COMPANY_ADMIN', 'USER', 'CUSTOMER_SUPPORT', 'GUEST'];

      for (const role of nonAdminRoles) {
        const token = generateNonAdminToken(role);
        const res = await request(app)
          .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
          .set('Authorization', `Bearer ${token}`)
          .send({
            utrNumber: 'HDFC1234567890',
            paymentDate: '2025-07-23T10:00:00.000Z',
            bankName: 'HDFC Bank',
            amountPaid: amount,
          });

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('FORBIDDEN');
      }
    });

    it('grants settlement authorization to legitimate administrative roles (SUPER_ADMIN, DISPATCHER, FINANCE_ADMIN, isSuperAdmin: true)', async () => {
      const legitimateRoles = [
        { role: 'SUPER_ADMIN', isSuperAdmin: false },
        { role: 'DISPATCHER', isSuperAdmin: false },
        { role: 'FINANCE_ADMIN', isSuperAdmin: false },
        { role: 'FLEET_AUDITOR', isSuperAdmin: true },
      ];

      let monthCounter = 8;
      for (const authConfig of legitimateRoles) {
        const monthStr = `2025-${String(monthCounter++).padStart(2, '0')}`;
        const { statementId, amount } = await createAndPublishStatement(monthStr);
        const token = generateAdminToken(admin1Id, authConfig.role, authConfig.isSuperAdmin);

        const res = await request(app)
          .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
          .set('Authorization', `Bearer ${token}`)
          .send({
            utrNumber: `HDFC2025${monthStr.replace('-', '')}001`,
            paymentDate: `${monthStr}-20T10:00:00.000Z`,
            bankName: 'HDFC Bank',
            amountPaid: amount,
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.status).toBe('PAID');
      }
    });
  });

  // ============================================================================
  // SUITE 3: Domain Invariants, Financial Integrity & UTR Uniqueness Stress
  // ============================================================================
  describe('Suite 3: Domain Invariants, Financial Integrity & UTR Uniqueness Stress', () => {
    it('returns 404 NOT_FOUND when attempting to settle a non-existent statement UUID', async () => {
      const nonExistentId = randomUUID();
      const adminToken = generateAdminToken(admin1Id);

      const res = await request(app)
        .post(`/api/v1/admin/statements/${nonExistentId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2025-01-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: 1500.0,
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('rejects settling statements in non-PUBLISHED states (DRAFT, PENDING_VERIFICATION, VERIFIED) with 400 BAD_REQUEST', async () => {
      const admin1Token = generateAdminToken(admin1Id);
      const admin2Token = generateAdminToken(admin2Id);

      const trip: EligibleTripEntity = {
        id: randomUUID(),
        code: 'TRP-FSM-001',
        driverId: 'd0000000-0000-4000-a000-000000000001',
        driverName: 'Antony Varghese',
        driverCode: 'DRV-2001',
        tripAmount: '1500.00',
        driverSplitPercent: '80.00',
        companySplitPercent: '20.00',
        companyShareAmount: '300.00',
        walletCreditAmount: '1200.00',
        completedAt: new Date('2024-01-10T14:30:00.000Z'),
      };
      repository.seedTrips([trip]);

      // State 1: DRAFT
      const genRes = await request(app)
        .post('/api/v1/admin/statements/generate')
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({ companyId, month: '2024-01' });
      const stmtId = genRes.body.data.id;

      const resDraft = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2024-01-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: 1500.0,
        });
      expect(resDraft.status).toBe(400);
      expect(resDraft.body.error.message).toContain('Bank payment can only be settled for published statements');

      // State 2: PENDING_VERIFICATION
      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/sign-off`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({});

      const resPending = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2024-01-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: 1500.0,
        });
      expect(resPending.status).toBe(400);
      expect(resPending.body.error.message).toContain('Bank payment can only be settled for published statements');

      // State 3: VERIFIED
      await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/verify`)
        .set('Authorization', `Bearer ${admin2Token}`)
        .send({ action: 'APPROVE' });

      const resVerified = await request(app)
        .post(`/api/v1/admin/statements/${stmtId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${admin1Token}`)
        .send({
          utrNumber: 'HDFC1234567890',
          paymentDate: '2024-01-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: 1500.0,
        });
      expect(resVerified.status).toBe(400);
      expect(resVerified.body.error.message).toContain('Bank payment can only be settled for published statements');
    });

    it('rejects double settlement replay attacks on already PAID statements with 400 BAD_REQUEST', async () => {
      const { statementId, amount } = await createAndPublishStatement('2024-02');
      const adminToken = generateAdminToken(admin1Id);

      // First legitimate settlement
      const firstSettle = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202402230001',
          paymentDate: '2024-02-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
        });
      expect(firstSettle.status).toBe(200);

      // Replay attempt with same UTR
      const replaySameUtr = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202402230001',
          paymentDate: '2024-02-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
        });
      expect(replaySameUtr.status).toBe(400);
      expect(replaySameUtr.body.error.message).toContain('Statement has already been marked as paid');

      // Replay attempt with different UTR
      const replayDiffUtr = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'ICIC202402239999',
          paymentDate: '2024-02-23T10:00:00.000Z',
          bankName: 'ICICI Bank',
          amountPaid: amount,
        });
      expect(replayDiffUtr.status).toBe(400);
      expect(replayDiffUtr.body.error.message).toContain('Statement has already been marked as paid');
    });

    it('enforces exact penny conservation: rejects underpayment by 1 paisa (₹1499.99 vs ₹1500.00)', async () => {
      const { statementId } = await createAndPublishStatement('2024-03', '1500.00');
      const adminToken = generateAdminToken(admin1Id);

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202403230001',
          paymentDate: '2024-03-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: 1499.99,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain(
        'Amount paid (₹1499.99) must exactly equal the total statement amount (₹1500.00)'
      );
    });

    it('enforces exact penny conservation: rejects overpayment by 1 paisa (₹1500.01 vs ₹1500.00)', async () => {
      const { statementId } = await createAndPublishStatement('2024-04', '1500.00');
      const adminToken = generateAdminToken(admin1Id);

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202404230001',
          paymentDate: '2024-04-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: 1500.01,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain(
        'Amount paid (₹1500.01) must exactly equal the total statement amount (₹1500.00)'
      );
    });

    it('detects duplicate UTR collisions across different statements with case-insensitive 409 CONFLICT', async () => {
      const adminToken = generateAdminToken(admin1Id);

      // Statement A (e.g. ₹1500.00 in 2024-05)
      const stmtA = await createAndPublishStatement('2024-05', '1500.00');
      // Statement B (e.g. ₹2000.00 in 2024-06)
      const stmtB = await createAndPublishStatement('2024-06', '2000.00');

      // Settle Statement A with lowercase UTR
      const settleA = await request(app)
        .post(`/api/v1/admin/statements/${stmtA.statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'hdfc202405230001',
          paymentDate: '2024-05-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: stmtA.amount,
        });
      expect(settleA.status).toBe(200);

      // Attempt to settle Statement B with UPPERCASE duplicate UTR
      const settleB = await request(app)
        .post(`/api/v1/admin/statements/${stmtB.statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202405230001',
          paymentDate: '2024-06-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: stmtB.amount,
        });

      expect(settleB.status).toBe(409);
      expect(settleB.body.success).toBe(false);
      expect(settleB.body.error.code).toBe('CONFLICT');
      expect(settleB.body.error.message).toContain(
        'UTR number HDFC202405230001 has already been recorded for another statement'
      );
    });

    it('normalizes submitted lower-case UTRs to UPPERCASE in database and API response', async () => {
      const { statementId, amount } = await createAndPublishStatement('2024-07', '1800.00');
      const adminToken = generateAdminToken(admin1Id);

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'axis202407230099',
          paymentDate: '2024-07-23T10:00:00.000Z',
          bankName: 'Axis Bank',
          amountPaid: amount,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.utrNumber).toBe('AXIS202407230099');

      const dbRecord = await repository.findById(statementId);
      expect(dbRecord?.utrNumber).toBe('AXIS202407230099');
    });

    it('formats immutable audit trail stamp inside notes preserving previous content', async () => {
      const { statementId, amount } = await createAndPublishStatement('2024-08', '1900.00');
      const adminToken = generateAdminToken(admin1Id);

      const customNotes = 'Corporate RTGS transaction approved by finance director';
      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'SBIN202408230055',
          paymentDate: '2024-08-23T10:00:00.000Z',
          bankName: 'State Bank of India',
          amountPaid: amount,
          notes: customNotes,
        });

      expect(res.status).toBe(200);
      expect(res.body.data.notes).toContain('[SETTLED |');
      expect(res.body.data.notes).toContain(`Admin: ${admin1Id}`);
      expect(res.body.data.notes).toContain('Bank: State Bank of India');
      expect(res.body.data.notes).toContain('UTR: SBIN202408230055');
      expect(res.body.data.notes).toContain(`Notes: ${customNotes}`);
    });

    it('Commandment 5 Zero Credential Leakage: verifies no passwords, hashes, tokens, salts, or secrets in response', async () => {
      const { statementId, amount } = await createAndPublishStatement('2024-09', '2100.00');
      const adminToken = generateAdminToken(admin1Id);

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202409230001',
          paymentDate: '2024-09-23T10:00:00.000Z',
          bankName: 'HDFC Bank',
          amountPaid: amount,
          notes: 'Zero leakage verification probe',
        });

      expect(res.status).toBe(200);
      assertNoCredentialLeakage(res.body);
    });
  });

  // ============================================================================
  // SUITE 4: HTTP Method Invariants & Malicious Strings
  // ============================================================================
  describe('Suite 4: HTTP Method Invariants & Malicious Strings', () => {
    it('disallows non-POST HTTP methods (GET, PUT, PATCH, DELETE) without mutating statement status', async () => {
      const { statementId } = await createAndPublishStatement('2024-10', '1500.00');
      const adminToken = generateAdminToken(admin1Id);

      const methods = ['get', 'put', 'patch', 'delete'] as const;
      for (const m of methods) {
        const res = await (request(app) as any)
          [m](`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({});

        // Non-configured methods on route return 404 or 405
        expect([404, 405]).toContain(res.status);

        // Invariant: Status must remain PUBLISHED, never mutated
        const dbRecord = await repository.findById(statementId);
        expect(dbRecord?.status).toBe('PUBLISHED');
      }
    });

    it('safely handles SQL injection payloads in notes and bankName without execution or server crash', async () => {
      const { statementId, amount } = await createAndPublishStatement('2024-11', '1600.00');
      const adminToken = generateAdminToken(admin1Id);

      const sqliBankName = "HDFC' OR '1'='1";
      const sqliNotes = "'; DROP TABLE statements; DROP TABLE users; --";

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202411230001',
          paymentDate: '2024-11-23T10:00:00.000Z',
          bankName: sqliBankName,
          amountPaid: amount,
          notes: sqliNotes,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.bankName).toBe(sqliBankName);
      expect(res.body.data.notes).toContain(sqliNotes);

      // Verify repo persisted safely
      const dbRecord = await repository.findById(statementId);
      expect(dbRecord?.status).toBe('PAID');
      expect(dbRecord?.bankName).toBe(sqliBankName);
    });

    it('safely handles XSS attack payloads in notes and bankName without script execution or sanitization corruption', async () => {
      const { statementId, amount } = await createAndPublishStatement('2024-12', '1700.00');
      const adminToken = generateAdminToken(admin1Id);

      const xssBankName = 'HDFC <script>alert(1)</script>';
      const xssNotes = '<img src="x" onerror="document.cookie=leak" /><b>bold</b>';

      const res = await request(app)
        .post(`/api/v1/admin/statements/${statementId}/settle-bank-payment`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          utrNumber: 'HDFC202412230001',
          paymentDate: '2024-12-23T10:00:00.000Z',
          bankName: xssBankName,
          amountPaid: amount,
          notes: xssNotes,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.bankName).toBe(xssBankName);
      expect(res.body.data.notes).toContain(xssNotes);

      // Verify stored record
      const dbRecord = await repository.findById(statementId);
      expect(dbRecord?.status).toBe('PAID');
      expect(dbRecord?.bankName).toBe(xssBankName);
    });
  });
});
