/**
 * ==============================================================================
 * Integration Tests: Company Auth API Routes & Multi-Device Passkeys
 * File: backend/tests/integration/company-auth.routes.test.ts
 * ==============================================================================
 */

import { describe, it, expect, vi } from 'vitest';
import type { RequestHandler } from 'express';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createAdminCompanyManagementModule } from '../../src/modules/admin-company-management/index.js';
import { createCompanyAuthModule } from '../../src/modules/company-auth/index.js';
import { emailUtil } from '../../src/shared/utils/email.util.js';
import { createInMemoryCompanyTestHarness } from '../helpers/in-memory-company.repository.js';

describe('Company Auth API Routes Integration Tests', () => {
  const { companiesRepo, companyAuthRepo, prismaMock } = createInMemoryCompanyTestHarness();
  const prisma = prismaMock;
  const allowTestAdmin: RequestHandler = (_req, _res, next) => next();
  const companyManagementModule = createAdminCompanyManagementModule(
    companiesRepo,
    undefined,
    undefined,
    allowTestAdmin,
  );
  const companyAuthModule = createCompanyAuthModule(companyAuthRepo);
  const app = createApp({
    customAdminCompanyModule: companyManagementModule,
    customCompanyAuthModule: companyAuthModule,
  });

  const timestamp = Date.now();
  const testCompanyPayload = {
    companyName: `Delta Freight Logistics ${timestamp}`,
    contactPerson: 'Manoj Pillai',
    contactEmail: `partner.${timestamp}@deltafreight.com`,
    contactPhone: '+919847334455',
    address: 'NH 66 Bypass, Edappally, Kochi, Kerala',
    notes: 'Primary line-haul operator for central Kerala',
    driverSplitPercent: 70,
    companySplitPercent: 30,
  };

  let generatedTempPassword: string;
  let companyId: string;
  let setupToken: string;
  let accessToken: string;
  let refreshCookie: string;
  const newPermanentPassword = 'PermanentSecurePassword@2026!';

  it('1. Step 1: Admin creates company - sets isActive=false, mustChangePassword=true', async () => {
    const res = await request(app)
      .post('/api/v1/staff/companies')
      .send(testCompanyPayload)
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.company.isActive).toBe(false);
    expect(res.body.data.generatedPassword).toBeDefined();

    generatedTempPassword = res.body.data.generatedPassword;
    companyId = res.body.data.company.id;

    // Verify in DB that mustChangePassword is true
    const dbCompany = await prisma.company.findUnique({ where: { id: companyId } });
    expect(dbCompany?.mustChangePassword).toBe(true);
    expect(dbCompany?.isActive).toBe(false);
  });

  it('2. Step 2: First-time login with temporary password - returns setupToken & requiresPasswordChange=true', async () => {
    const res = await request(app)
      .post('/api/v1/company/auth/login')
      .send({
        email: testCompanyPayload.contactEmail,
        password: generatedTempPassword,
      })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.requiresPasswordChange).toBe(true);
    expect(res.body.data.setupToken).toBeDefined();
    expect(res.body.data.company.id).toBe(companyId);

    // Ensure no refresh cookie was set during first-time setup stage
    const cookies = res.headers['set-cookie'];
    const refreshSet = Array.isArray(cookies)
      ? cookies.find((c: string) => c.includes('hired_company_refresh'))
      : undefined;
    expect(refreshSet).toBeUndefined();

    setupToken = res.body.data.setupToken;
  });

  it('3. Security Check: Setup token cannot access regular company endpoints (scope mismatch)', async () => {
    const res = await request(app)
      .get('/api/v1/company/auth/me')
      .set('Authorization', `Bearer ${setupToken}`)
      .expect(401);

    expect(res.body.success).toBe(false);
  });

  it('4. Step 3: Setup permanent password & activate account', async () => {
    const res = await request(app)
      .post('/api/v1/company/auth/setup-password')
      .set('Authorization', `Bearer ${setupToken}`)
      .send({
        currentPassword: generatedTempPassword,
        newPassword: newPermanentPassword,
        confirmPassword: newPermanentPassword,
      })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.requiresPasswordChange).toBe(false);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.suggestPasskeyRegistration).toBe(true);
    expect(res.body.data.company.isActive).toBe(true);
    expect(res.body.data.company.mustChangePassword).toBe(false);

    // Verify HttpOnly cookie was set
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    refreshCookie = (Array.isArray(cookies) ? cookies : [cookies]).find((c: string) =>
      c.includes('hired_company_refresh')
    );
    expect(refreshCookie).toBeDefined();

    accessToken = res.body.data.accessToken;

    // Verify DB updated
    const dbCompany = await prisma.company.findUnique({ where: { id: companyId } });
    expect(dbCompany?.isActive).toBe(true);
    expect(dbCompany?.mustChangePassword).toBe(false);
  });

  it('5. Access authenticated profile GET /api/v1/company/auth/me', async () => {
    const res = await request(app)
      .get('/api/v1/company/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.company.id).toBe(companyId);
    expect(res.body.data.company.companyName).toBe(testCompanyPayload.companyName);
    expect(res.body.data.totalPasskeys).toBe(0);
  });

  it('6. Step 4: Subsequent normal login with permanent password', async () => {
    const res = await request(app)
      .post('/api/v1/company/auth/login')
      .send({
        email: testCompanyPayload.contactEmail,
        password: newPermanentPassword,
      })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual({
      mustChangePassword: false,
      accessToken: expect.any(String),
      id: companyId,
      companyName: testCompanyPayload.companyName,
      contactEmail: testCompanyPayload.contactEmail,
    });
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.refreshToken).toBeUndefined();

    const cookies = res.headers['set-cookie'];
    refreshCookie = (Array.isArray(cookies) ? cookies : [cookies]).find((c: string) =>
      c.includes('hired_company_refresh')
    );
    expect(refreshCookie).toBeDefined();
  });

  it('7. Refresh token rotation via HttpOnly cookie', async () => {
    const res = await request(app)
      .post('/api/v1/company/auth/refresh')
      .set('Cookie', [refreshCookie])
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toBeDefined();

    const newCookies = res.headers['set-cookie'];
    const newRefreshCookie = (Array.isArray(newCookies) ? newCookies : [newCookies]).find(
      (c: string) => c.includes('hired_company_refresh')
    );
    expect(newRefreshCookie).toBeDefined();

    // Replay attack detection: Attempting to use old refresh cookie must be rejected (401)
    const replayRes = await request(app)
      .post('/api/v1/company/auth/refresh')
      .set('Cookie', [refreshCookie])
      .expect(401);

    expect(replayRes.body.success).toBe(false);

    refreshCookie = newRefreshCookie;
  });

  it('8. WebAuthn Passkey Registration Options', async () => {
    const res = await request(app)
      .post('/api/v1/company/auth/passkeys/register-options')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.challenge).toBeDefined();
    expect(res.body.data.rp).toBeDefined();
    expect(res.body.data.user.name).toBe(testCompanyPayload.contactEmail);
  });

  it('9. List Passkey Devices GET /api/v1/company/auth/passkeys', async () => {
    const res = await request(app)
      .get('/api/v1/company/auth/passkeys')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data.length).toBe(0);
  });

  it('10. Logout POST /api/v1/company/auth/logout clears cookie and invalidates session', async () => {
    const res = await request(app)
      .post('/api/v1/company/auth/logout')
      .set('Cookie', [refreshCookie])
      .expect(200);

    expect(res.body.success).toBe(true);

    // Refreshing after logout must fail
    await request(app)
      .post('/api/v1/company/auth/refresh')
      .set('Cookie', [refreshCookie])
      .expect(401);
  });

  let resetTokenFromEmail: string;

  it('11. Forgot Password: Blind 200 response for non-existent email (zero-enumeration)', async () => {
    const res = await request(app)
      .post('/api/v1/company/auth/forgot-password')
      .send({ email: 'nonexistent@nowhere.com' })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain('If an account is associated with this email');
  });

  it('12. Forgot Password: Valid company email dispatches email and creates SHA-256 token', async () => {
    const emailSpy = vi.spyOn(emailUtil, 'sendCompanyPasswordResetEmail');

    const res = await request(app)
      .post('/api/v1/company/auth/forgot-password')
      .send({ email: testCompanyPayload.contactEmail })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain('If an account is associated with this email');

    expect(emailSpy).toHaveBeenCalled();
    const callArg = emailSpy.mock.calls[emailSpy.mock.calls.length - 1][0];
    expect(callArg.toEmail).toBe(testCompanyPayload.contactEmail);
    expect(callArg.companyName).toBe(testCompanyPayload.companyName);

    const url = new URL(callArg.resetUrl);
    expect(url.origin).toBe('http://localhost:5173');
    resetTokenFromEmail = url.searchParams.get('token')!;
    expect(resetTokenFromEmail).toBeDefined();
    expect(resetTokenFromEmail.length).toBe(64);

    // Verify database stores hash and NOT the raw token
    const dbToken = await prisma.companyPasswordResetToken.findFirst({
      where: { companyId, isUsed: false },
    });
    expect(dbToken).toBeDefined();
    expect(dbToken?.tokenHash).not.toBe(resetTokenFromEmail);
  });

  it('13. Verify Reset Token: Validates token without consuming it', async () => {
    // Bad token
    const badRes = await request(app)
      .post('/api/v1/company/auth/verify-reset-token')
      .send({ token: '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef' })
      .expect(200);

    expect(badRes.body.data.valid).toBe(false);

    // Valid token
    const validRes = await request(app)
      .post('/api/v1/company/auth/verify-reset-token')
      .send({ token: resetTokenFromEmail })
      .expect(200);

    expect(validRes.body.success).toBe(true);
    expect(validRes.body.data.valid).toBe(true);
    expect(validRes.body.data.maskedEmail).toBeDefined();
    expect(validRes.body.data.maskedEmail).toContain('@deltafreight.com');
  });

  it('14. Reset Password: Rejects when new password matches previous password', async () => {
    const res = await request(app)
      .post('/api/v1/company/auth/reset-password')
      .send({
        token: resetTokenFromEmail,
        newPassword: newPermanentPassword,
        confirmPassword: newPermanentPassword,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('PASSWORD_REUSED');
    expect(res.body.error.message).toBe('Please choose a password you have not used before.');
  });

  it('15. Reset Password: Consumes token, updates password, and allows login with new password', async () => {
    const freshPassword = 'BrandNewSecurePassword@2027!';

    const res = await request(app)
      .post('/api/v1/company/auth/reset-password')
      .send({
        token: resetTokenFromEmail,
        newPassword: freshPassword,
        confirmPassword: freshPassword,
      })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.message).toContain('Password has been reset successfully');

    // Token cannot be reused
    const reVerify = await request(app)
      .post('/api/v1/company/auth/verify-reset-token')
      .send({ token: resetTokenFromEmail })
      .expect(200);

    expect(reVerify.body.data.valid).toBe(false);

    // Login with old password fails
    await request(app)
      .post('/api/v1/company/auth/login')
      .send({
        email: testCompanyPayload.contactEmail,
        password: newPermanentPassword,
      })
      .expect(401);

    // Login with fresh password succeeds
    const newLoginRes = await request(app)
      .post('/api/v1/company/auth/login')
      .send({
        email: testCompanyPayload.contactEmail,
        password: freshPassword,
      })
      .expect(200);

    expect(newLoginRes.body.success).toBe(true);
    expect(newLoginRes.body.data.mustChangePassword).toBe(false);
    expect(newLoginRes.body.data.accessToken).toBeDefined();
    const changedPassword = 'ChangedSecurePassword@2027!';
    const payload = { currentPassword: freshPassword, newPassword: changedPassword, confirmPassword: changedPassword };
    await request(app).post('/api/v1/company/auth/change-password').send(payload).expect(401);
    await request(app).post('/api/v1/company/auth/change-password')
      .set('Authorization', `Bearer ${newLoginRes.body.data.accessToken}`)
      .send({ ...payload, currentPassword: 'incorrect' }).expect(401);
    const emailSpy = vi.spyOn(emailUtil, 'sendEmail');
    const change = await request(app).post('/api/v1/company/auth/change-password')
      .set('Authorization', `Bearer ${newLoginRes.body.data.accessToken}`).send(payload).expect(200);
    expect(change.body.success).toBe(true);
    expect(emailSpy).not.toHaveBeenCalled();
    emailSpy.mockRestore();
    await request(app).post('/api/v1/company/auth/login')
      .send({ email: testCompanyPayload.contactEmail, password: freshPassword }).expect(401);
    await request(app).post('/api/v1/company/auth/login')
      .send({ email: testCompanyPayload.contactEmail, password: changedPassword }).expect(200);
  });

  it('blocks login with 403 ACCOUNT_SUSPENDED when a pending company is suspended', async () => {
    const email = `suspended.pending.${Date.now()}@test.com`;
    const createRes = await request(app)
      .post('/api/v1/staff/companies')
      .send({
        companyName: 'Suspended Pending Co',
        contactPerson: 'Jane Doe',
        contactEmail: email,
        contactPhone: `+9198${String(Date.now()).slice(-8)}`,
        address: 'Kochi, Kerala',
        driverSplitPercent: 70,
        companySplitPercent: 30,
      })
      .expect(201);

    const createdId = createRes.body.data.company.id;
    const tempPassword = createRes.body.data.generatedPassword;

    await request(app)
      .patch(`/api/v1/staff/companies/${createdId}/status`)
      .send({ isSuspended: true, reason: 'Suspended before first login' })
      .expect(200);

    const res = await request(app)
      .post('/api/v1/company/auth/login')
      .send({ email, password: tempPassword })
      .expect(403);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
  });
});
