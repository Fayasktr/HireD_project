/**
 * ==============================================================================
 * Integration Tests: Company Auth API Routes & Multi-Device Passkeys
 * File: backend/tests/integration/company-auth.routes.test.ts
 * ==============================================================================
 */

import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/shared/database/prisma.js';

describe('Company Auth API Routes Integration Tests', () => {
  const app = createApp();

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
      .post('/api/v1/companies')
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
    expect(res.body.data.requiresPasswordChange).toBe(false);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.company.isActive).toBe(true);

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
});
