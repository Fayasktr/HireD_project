/**
 * ==============================================================================
 * Integration Tests: Admin Statements Routes (EPIC-16: ADM-035 to ADM-039)
 * File: tests/integration/admin-statements.routes.test.ts
 * Verifies HTTP transport, RBAC auth, Zod validation, and end-to-end lifecycle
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

describe('Admin Statements API Routes Integration Tests (EPIC-16: ADM-035 to ADM-039)', () => {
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

  it('enforces partner region scope across generation, line items, export and mutations', async () => {
    repository.companyRegions.set(companyId, ['kochi', 'calicut']);
    const allowed = jwt.sign({ sub: admin1Id, role: 'ACCOUNTS', regionIds: ['calicut'] }, jwtSecret);
    const denied = jwt.sign({ sub: admin2Id, role: 'ACCOUNTS', regionIds: ['trivandrum'] }, jwtSecret);
    const prefix = '/api/v1/staff/statements';
    const draft = { companyId, month: '2026-10' };

    await request(app).post(prefix + '/generate').set('Authorization', 'Bearer ' + denied).send(draft).expect(403);
    const generated = await request(app).post(prefix + '/generate').set('Authorization', 'Bearer ' + allowed).send(draft).expect(201);
    const statementUrl = prefix + '/' + generated.body.data.id;

    await request(app).get(statementUrl + '/line-items').set('Authorization', 'Bearer ' + allowed).expect(200);
    await request(app).get(statementUrl + '/line-items').set('Authorization', 'Bearer ' + denied).expect(403);
    await request(app).get(statementUrl + '/export/csv').set('Authorization', 'Bearer ' + denied).expect(403);
    await request(app).post(statementUrl + '/verify').set('Authorization', 'Bearer ' + denied).send({ action: 'APPROVE' }).expect(403);
    await request(app).post(statementUrl + '/settle-bank-payment').set('Authorization', 'Bearer ' + denied)
      .send({ utrNumber: 'HDFC202610101', paymentDate: '2026-10-10T00:00:00Z', bankName: 'HDFC', amountPaid: 1500 }).expect(403);
    const list = await request(app).get(prefix).set('Authorization', 'Bearer ' + denied).expect(200);
    expect(list.body.data.total).toBe(0);
    const exported = await request(app).get(prefix + '/export?format=csv').set('Authorization', 'Bearer ' + denied).expect(200);
    expect(exported.text).not.toContain(generated.body.data.statementNumber);
  });

  // ----------------------------------------------------------------------------
  // IT-STMT-001: Missing Bearer Token -> 401 Unauthorized
  // ----------------------------------------------------------------------------
  it('IT-STMT-001: rejects request with 401 Unauthorized when Bearer token is missing', async () => {
    const res = await request(app)
      .post('/api/v1/staff/statements/generate')
      .send({ companyId, month: '2026-10' });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  // ----------------------------------------------------------------------------
  // IT-STMT-002: Non-Admin Token -> 403 Forbidden
  // ----------------------------------------------------------------------------
  it('IT-STMT-002: rejects request with 403 Forbidden when caller is non-admin (DRIVER role)', async () => {
    const driverToken = generateDriverToken();

    const res = await request(app)
      .post('/api/v1/staff/statements/generate')
      .set('Authorization', `Bearer ${driverToken}`)
      .send({ companyId, month: '2026-10' });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  // ----------------------------------------------------------------------------
  // IT-STMT-003: Invalid Month Format -> 400 Bad Request
  // ----------------------------------------------------------------------------
  it('IT-STMT-003: rejects request with 400 Bad Request when month format is invalid', async () => {
    const adminToken = generateAdminToken(admin1Id);

    const res = await request(app)
      .post('/api/v1/staff/statements/generate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ companyId, month: 'invalid-month' });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  // ----------------------------------------------------------------------------
  // IT-STMT-004: Unknown Injection Field -> 400 Bad Request (Zod .strict())
  // ----------------------------------------------------------------------------
  it('IT-STMT-004: rejects request with 400 Bad Request when body contains unauthorized extra fields (.strict())', async () => {
    const adminToken = generateAdminToken(admin1Id);

    const res = await request(app)
      .post('/api/v1/staff/statements/generate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        companyId,
        month: '2026-10',
        unauthorizedField: 'malicious_payload',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  // ----------------------------------------------------------------------------
  // IT-STMT-005: Valid Generation -> 201 Created
  // ----------------------------------------------------------------------------
  it('IT-STMT-005: successfully creates draft statement with 201 Created and standard envelope', async () => {
    const adminToken = generateAdminToken(admin1Id);

    const res = await request(app)
      .post('/api/v1/staff/statements/generate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ companyId, month: '2026-10', notes: 'October corporate billing' });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('DRAFT');
    expect(res.body.data.statementNumber).toMatch(/^STMT-202610-[A-F0-9]{8}$/);
    expect(res.body.data.totalTripAmount).toBe(1500);
    expect(res.body.data.totalDriverShare).toBe(1200);
    expect(res.body.data.totalCompanyShare).toBe(300);
    expect(res.body.data.tripsCount).toBe(1);
    expect(res.body.data.creatorAdminId).toBe(admin1Id);
    expect(res.body.data.lineItems.length).toBe(1);
  });

  // ----------------------------------------------------------------------------
  // IT-STMT-006: Query Pagination Boundary Validation -> 400 Bad Request
  // ----------------------------------------------------------------------------
  it('IT-STMT-006: rejects query with 400 Bad Request when page or limit are out of bounds', async () => {
    const adminToken = generateAdminToken(admin1Id);

    const resPage0 = await request(app)
      .get('/api/v1/staff/statements?page=0')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resPage0.status).toBe(400);

    const resLimit500 = await request(app)
      .get('/api/v1/staff/statements?limit=500')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(resLimit500.status).toBe(400);
  });

  // ----------------------------------------------------------------------------
  // IT-STMT-007: Param UUID Validation -> 400 Bad Request
  // ----------------------------------------------------------------------------
  it('IT-STMT-007: rejects request with 400 Bad Request when statement ID is not a valid UUID', async () => {
    const adminToken = generateAdminToken(admin1Id);

    const res = await request(app)
      .get('/api/v1/staff/statements/not-a-uuid')
      .set('Authorization', `Bearer ${adminToken}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  // ----------------------------------------------------------------------------
  // IT-STMT-008 to IT-STMT-011: Complete Dual-Admin Lifecycle
  // ----------------------------------------------------------------------------
  it('executes full dual-admin lifecycle: DRAFT -> PENDING_VERIFICATION -> PUBLISHED', async () => {
    const admin1Token = generateAdminToken(admin1Id);
    const admin2Token = generateAdminToken(admin2Id);

    // 1. Admin 1 generates draft
    const genRes = await request(app)
      .post('/api/v1/staff/statements/generate')
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({ companyId, month: '2026-10' });
    expect(genRes.status).toBe(201);
    const statementId = genRes.body.data.id;

    // 2. Query statement by ID and line items
    const getRes = await request(app)
      .get(`/api/v1/staff/statements/${statementId}`)
      .set('Authorization', `Bearer ${admin1Token}`);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.id).toBe(statementId);

    const lineItemsRes = await request(app)
      .get(`/api/v1/staff/statements/${statementId}/line-items?page=1&limit=10`)
      .set('Authorization', `Bearer ${admin1Token}`);
    expect(lineItemsRes.status).toBe(200);
    expect(lineItemsRes.body.data.lineItems.length).toBe(1);

    // 3. Admin 1 signs off statement (IT-STMT-008)
    const signOffRes = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/sign-off`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({ notes: 'Admin 1 signed off' });
    expect(signOffRes.status).toBe(200);
    expect(signOffRes.body.data.status).toBe('PENDING_VERIFICATION');
    expect(signOffRes.body.data.firstVerifiedAt).toBeDefined();

    // 4. Admin 1 attempts self-approval (IT-STMT-009) -> 403 Forbidden!
    const selfApproveRes = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/verify`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({ action: 'APPROVE', notes: 'Self approval attempt' });
    expect(selfApproveRes.status).toBe(403);
    expect(selfApproveRes.body.error.code).toBe('FORBIDDEN');

    // 5. Admin 2 approves statement (IT-STMT-010) -> 200 OK
    const approveRes = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/verify`)
      .set('Authorization', `Bearer ${admin2Token}`)
      .send({ action: 'APPROVE', notes: 'Admin 2 verified ledger' });
    expect(approveRes.status).toBe(200);
    expect(approveRes.body.data.status).toBe('PUBLISHED');
    expect(approveRes.body.data.verifierAdminId).toBe(admin2Id);
    expect(approveRes.body.data.secondVerifiedAt).toBeDefined();

    // 6. Publish verified statement (IT-STMT-011) -> 200 OK & Brevo email
    const publishRes = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/publish`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({ notes: 'Publishing statement to B2B portal' });
    expect(publishRes.status).toBe(200);
    expect(publishRes.body.data.status).toBe('PUBLISHED');
    expect(publishRes.body.data.publishedAt).toBeDefined();
    expect(publishRes.body.data.emailDispatched).toBe(false);
    expect(publishRes.body.data.emailRecipient).toBe(sampleCompany.contactEmail);
    expect(mockEmailService.sendEmail).toHaveBeenCalledTimes(1);
  });

  it('allows second admin to reject verification, reverting state to DRAFT', async () => {
    const admin1Token = generateAdminToken(admin1Id);
    const admin2Token = generateAdminToken(admin2Id);

    // Draft & Sign-off
    const genRes = await request(app)
      .post('/api/v1/staff/statements/generate')
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({ companyId, month: '2026-10' });
    const statementId = genRes.body.data.id;

    await request(app)
      .post(`/api/v1/staff/statements/${statementId}/sign-off`)
      .set('Authorization', `Bearer ${admin1Token}`)
      .send({});

    // Admin 2 rejects
    const rejectRes = await request(app)
      .post(`/api/v1/staff/statements/${statementId}/verify`)
      .set('Authorization', `Bearer ${admin2Token}`)
      .send({ action: 'REJECT', notes: 'Trip #1 needs fare audit' });

    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.status).toBe('DRAFT');
    expect(rejectRes.body.data.firstVerifiedAt).toBeNull();
  });

  // ----------------------------------------------------------------------------
  // Honeypot Bot Trap Test
  // ----------------------------------------------------------------------------
  it('catches malicious automated bots via honeypot field', async () => {
    const adminToken = generateAdminToken(admin1Id);

    const res = await request(app)
      .post('/api/v1/staff/statements/generate')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        companyId,
        month: '2026-10',
        _h_pot: 'bot_value_filled',
      });

    // Honeypot traps bots and returns 200 or 400 without executing handler
    // Per honeypot middleware: silent success (200) to deceive bots
    expect([200, 400]).toContain(res.status);
    // Verify no statement was created in repo
    const list = await repository.list({});
    expect(list.total).toBe(0);
  });
});
