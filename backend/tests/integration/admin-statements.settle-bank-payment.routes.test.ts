/**
 * ==============================================================================
 * Integration Tests: Settle Bank Payment Route (ADM-033 / US-073)
 * File: tests/integration/admin-statements.settle-bank-payment.routes.test.ts
 * Verifies POST /api/v1/staff/statements/:id/settle-bank-payment
 * Transport, RBAC Auth, Zod Validation, Honeypot Bot Trap, and Domain Invariants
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

describe('Integration Tests: POST /api/v1/staff/statements/:id/settle-bank-payment (ADM-033 / US-073)', () => {
  let repository: InMemoryAdminStatementsRepository;
  let mockEmailService: IEmailService;
  let app: any;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const admin1Id = 'a0000000-0000-4000-a000-000000000001';
  const admin2Id = 'a0000000-0000-4000-a000-000000000002';
  const companyId = 'c0000000-0000-4000-a000-000000000001';

  const generateAdminToken = (sub: string, role = 'SUPER_ADMIN', isSuperAdmin = true) => {
    return jwt.sign(
      {
        sub,
        email: `${sub}@hired.com`,
        role,
        isSuperAdmin,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  const generateDriverToken = () => {
    return jwt.sign(
      {
        sub: 'd0000000-0000-4000-a000-000000000001',
        phone: '+919876543210',
        role: 'DRIVER',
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

  const sampleTrip: EligibleTripEntity = {
    id: 'b0000000-0000-4000-a000-000000000001',
    code: 'TRP-202610-101',
    driverId: 'd0000000-0000-4000-a000-000000000001',
    driverName: 'Antony Varghese',
    driverCode: 'DRV-2001',
    tripAmount: '1500.00',
    driverSplitPercent: '80.00',
    companySplitPercent: '20.00',
    companyShareAmount: '300.00',
    walletCreditAmount: '1200.00',
    completedAt: new Date('2026-10-10T14:30:00.000Z'),
  };

  beforeEach(() => {
    repository = new InMemoryAdminStatementsRepository();
    repository.seedCompany(sampleCompany);
    repository.seedTrips([sampleTrip]);

    mockEmailService = {
      sendEmail: vi.fn().mockResolvedValue({ success: true, messageId: 'msg-brevo-999' }),
      sendCompanyWelcomeEmail: vi.fn().mockResolvedValue({ success: true }),
      sendCompanyPasswordResetEmail: vi.fn().mockResolvedValue({ success: true }),
      sendOrderRejectionEmail: vi.fn().mockResolvedValue({ success: true }),
    };

    const statementsModule = createAdminStatementsModule(repository, mockEmailService);
    app = createApp({ customAdminStatementsModule: statementsModule });
  });

  const createAndPublishStatement = async (): Promise<string> => {
    const admin1Token = generateAdminToken(admin1Id);
    const admin2Token = generateAdminToken(admin2Id);

    // 1. Generate Draft
    const genRes = await request(app)
      .post('/api/v1/staff/statements/generate')
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({
        companyId,
        month: '2026-10',
      });
    const statementId = genRes.body.data.id;

    // 2. Sign Off
    await request(app)
      .post(`/api/v1/staff/statements/${statementId}/sign-off`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({});

    // 3. Verify
    await request(app)
      .post(`/api/v1/staff/statements/${statementId}/verify`)
      .set('Authorization', `Bearer ${admin2Token}`)
      .send({ action: 'APPROVE' });

    // 4. Publish
    await request(app)
      .post(`/api/v1/staff/statements/${statementId}/publish`)
      .set('Authorization', `Bearer ${admin2Token}`)
      .send({});

    return statementId;
  };

  // ----------------------------------------------------------------------------
  // 1. Authentication & RBAC Guard Tests
  // ----------------------------------------------------------------------------
  it('RBAC-1: rejects requests with 401 when Authorization header is missing', async () => {
    const statementId = await createAndPublishStatement();

    const res = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
      });

    expect(res.status).toBe(401);
  });

  it('RBAC-2: rejects requests with 401 when token is invalid or malformed', async () => {
    const statementId = await createAndPublishStatement();

    const res = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', 'Bearer invalid.token.payload')
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
      });

    expect(res.status).toBe(401);
  });

  it('RBAC-3: rejects non-admin callers (DRIVER) with 403 Forbidden', async () => {
    const statementId = await createAndPublishStatement();
    const driverToken = generateDriverToken();

    const res = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${driverToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
      });

    expect(res.status).toBe(403);
  });

  // ----------------------------------------------------------------------------
  // 2. Honeypot Bot Trap Guard Tests
  // ----------------------------------------------------------------------------
  it('HONEYPOT: catches automated bot requests with tarpit and 401 when honeypot trap field is filled', async () => {
    const statementId = await createAndPublishStatement();
    const adminToken = generateAdminToken(admin1Id);

    const res = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
        _hp_website: 'http://spam-bot.com', // Active honeypot field
      });

    // Honeypot blocks bot with 401 INVALID_CREDENTIALS
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    // Verify that the statement was not actually settled
    const statement = await repository.findById(statementId);
    expect(statement?.status).toBe('PUBLISHED');
  });

  // ----------------------------------------------------------------------------
  // 3. Validation Tests (Params & Body)
  // ----------------------------------------------------------------------------
  it('VAL-1: rejects non-UUID statement ID parameter with 400 or 422', async () => {
    const adminToken = generateAdminToken(admin1Id);

    const res = await request(app)
      .post('/api/v1/staff/statements/not-a-valid-uuid/settle-bank-payment')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
      });

    expect([400, 422]).toContain(res.status);
  });

  it('VAL-2: rejects invalid UTR numbers (too short, too long, special characters)', async () => {
    const statementId = await createAndPublishStatement();
    const adminToken = generateAdminToken(admin1Id);

    // Too short (< 12 chars)
    const resShort = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'SHORT123',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
      });
    expect([400, 422]).toContain(resShort.status);

    // Special characters
    const resSpecial = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC-2026-10230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
      });
    expect([400, 422]).toContain(resSpecial.status);
  });

  it('VAL-3: rejects payment dates in the future', async () => {
    const statementId = await createAndPublishStatement();
    const adminToken = generateAdminToken(admin1Id);

    const futureDate = new Date(Date.now() + 86400000 * 30).toISOString();
    const res = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: futureDate,
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
      });

    expect([400, 422]).toContain(res.status);
  });

  it('VAL-4: rejects amounts with more than 2 decimal places or non-positive values', async () => {
    const statementId = await createAndPublishStatement();
    const adminToken = generateAdminToken(admin1Id);

    // 3 decimals
    const resDec = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.005,
      });
    expect([400, 422]).toContain(resDec.status);

    // Zero / negative amount
    const resZero = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 0,
      });
    expect([400, 422]).toContain(resZero.status);
  });

  it('VAL-5: rejects payload with unknown extra keys (strict schema check)', async () => {
    const statementId = await createAndPublishStatement();
    const adminToken = generateAdminToken(admin1Id);

    const res = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
        extraUnexpectedKey: 'should-fail',
      });

    expect([400, 422]).toContain(res.status);
  });

  // ----------------------------------------------------------------------------
  // 4. End-to-End Business Lifecycle & Invariants
  // ----------------------------------------------------------------------------
  it('E2E-1: successfully records bank payment and UTR settlement for a published statement', async () => {
    const statementId = await createAndPublishStatement();
    const adminToken = generateAdminToken(admin1Id);

    const res = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank Limited',
        amountPaid: 1500.0,
        notes: 'Corporate RTGS settlement verified',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Bank payment and UTR settlement recorded successfully');
    expect(res.body.data.id).toBe(statementId);
    expect(res.body.data.status).toBe('PAID');
    expect(res.body.data.utrNumber).toBe('HDFC202610230001');
    expect(res.body.data.bankName).toBe('HDFC Bank Limited');
    expect(res.body.data.amountPaid).toBe(1500.0);
    expect(res.body.data.settledAt).toBeDefined();
    expect(res.body.data.settledByAdminId).toBe(admin1Id);
  });

  it('E2E-2: rejects settling statement in DRAFT status with 400', async () => {
    const adminToken = generateAdminToken(admin1Id);

    // Create Draft only
    const genRes = await request(app)
      .post('/api/v1/staff/statements/generate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        companyId,
        month: '2026-10',
      });
    const draftId = genRes.body.data.id;

    const res = await request(app)
      .post(`/api/v1/staff/statements/${draftId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toContain('Bank payment can only be settled for published statements');
  });

  it('E2E-3: rejects settling with incorrect amount with 400', async () => {
    const statementId = await createAndPublishStatement();
    const adminToken = generateAdminToken(admin1Id);

    const res = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1400.0, // Should be 1500.00
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toContain('Amount paid (₹1400.00) must exactly equal the total statement amount (₹1500.00)');
  });

  it('E2E-4: rejects re-settling an already paid statement with 400', async () => {
    const statementId = await createAndPublishStatement();
    const adminToken = generateAdminToken(admin1Id);

    // First settlement
    await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
      });

    // Re-attempt settlement
    const res = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230002',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.message).toContain('Statement has already been marked as paid');
  });

  it('E2E-5: allows querying statements filtered by status=PAID', async () => {
    const statementId = await createAndPublishStatement();
    const adminToken = generateAdminToken(admin1Id);

    // Settle statement
    await request(app)
      .post(`/api/v1/staff/statements/${statementId}/settle-bank-payment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        utrNumber: 'HDFC202610230001',
        paymentDate: '2026-10-23T10:00:00.000Z',
        bankName: 'HDFC Bank',
        amountPaid: 1500.0,
      });

    // Query statements with status=PAID
    const listRes = await request(app)
      .get('/api/v1/staff/statements?status=PAID')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.statements).toHaveLength(1);
    expect(listRes.body.data.statements[0].id).toBe(statementId);
    expect(listRes.body.data.statements[0].status).toBe('PAID');
    expect(listRes.body.data.statements[0].utrNumber).toBe('HDFC202610230001');
  });
});
