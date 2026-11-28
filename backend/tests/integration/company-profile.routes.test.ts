import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createCompanyAuthModule } from '../../src/modules/company-auth/index.js';
import { companyTokenService } from '../../src/modules/company-auth/services/company-token.service.js';
import { createInMemoryCompanyTestHarness } from '../helpers/in-memory-company.repository.js';

describe('Company Profile API Routes Integration Tests (PATCH /api/v1/company/profile)', () => {
  const { store, companyAuthRepo } = createInMemoryCompanyTestHarness();
  const companyAuthModule = createCompanyAuthModule(companyAuthRepo);
  const app = createApp({ customCompanyAuthModule: companyAuthModule });

  const companyId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
  const otherCompanyId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

  store.set(companyId, {
    id: companyId,
    companyName: 'Angamaly Logistics Pvt Ltd',
    contactPerson: 'Initial Contact',
    contactEmail: 'initial@angamaly.com',
    contactPhone: '+919800000001',
    address: 'NH 544, Angamaly, Kerala',
    notes: null,
    passwordHash: 'hashed',
    driverSplitPercent: 70,
    companySplitPercent: 30,
    isActive: true,
    isSuspended: false,
    creditLimit: 100000,
    usedCredit: 0,
    reservedCredit: 0,
    regions: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Angamaly', code: 'ANGAMALY' }],
    priceChart: null,
    mustChangePassword: false,
    currentChallenge: null,
    challengeExpiresAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  });

  store.set(otherCompanyId, {
    id: otherCompanyId,
    companyName: 'Kochi Fleet Corp',
    contactPerson: 'Other Contact',
    contactEmail: 'taken@kochifleet.com',
    contactPhone: '+919800000002',
    address: 'MG Road, Kochi, Kerala',
    notes: null,
    passwordHash: 'hashed',
    driverSplitPercent: 70,
    companySplitPercent: 30,
    isActive: true,
    isSuspended: false,
    creditLimit: 50000,
    usedCredit: 0,
    reservedCredit: 0,
    regions: [],
    priceChart: null,
    mustChangePassword: false,
    currentChallenge: null,
    challengeExpiresAt: null,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  });

  it('returns 401 Unauthorized when unauthenticated', async () => {
    const res = await request(app)
      .patch('/api/v1/company/profile')
      .send({
        contactPerson: 'Venkidesh',
        contactPhone: '+919876543210',
        contactEmail: 'ops@company.com',
      })
      .expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('returns 400 Bad Request when restricted fields are sent (.strict())', async () => {
    const token = await companyTokenService.issueAccessToken(companyId, 'Angamaly Logistics Pvt Ltd');

    const res = await request(app)
      .patch('/api/v1/company/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        contactPerson: 'Venkidesh',
        contactPhone: '+919876543210',
        contactEmail: 'ops@company.com',
        creditLimit: 999999,
        isActive: false,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(400);
  });

  it('returns 409 Conflict (EMAIL_ALREADY_EXISTS) when contactEmail belongs to another company', async () => {
    const token = await companyTokenService.issueAccessToken(companyId, 'Angamaly Logistics Pvt Ltd');

    const res = await request(app)
      .patch('/api/v1/company/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        contactPerson: 'Venkidesh',
        contactPhone: '+919876543210',
        contactEmail: 'taken@kochifleet.com',
      })
      .expect(409);

    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_ALREADY_EXISTS');
  });

  it('returns 200 OK and updates contactPerson, contactPhone, contactEmail', async () => {
    const token = await companyTokenService.issueAccessToken(companyId, 'Angamaly Logistics Pvt Ltd');

    const res = await request(app)
      .patch('/api/v1/company/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        contactPerson: 'Venkidesh',
        contactPhone: '+919876543210',
        contactEmail: 'OPS@COMPANY.COM',
      })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.statusCode).toBe(200);
    expect(res.body.message).toBe('Company profile updated successfully.');
    expect(res.body.data.company).toMatchObject({
      id: companyId,
      companyName: 'Angamaly Logistics Pvt Ltd',
      contactPerson: 'Venkidesh',
      contactEmail: 'ops@company.com',
      contactPhone: '+919876543210',
      address: 'NH 544, Angamaly, Kerala',
      isActive: true,
      regions: [{ id: '11111111-1111-4111-8111-111111111111', name: 'Angamaly', code: 'ANGAMALY' }],
    });

    const saved = store.get(companyId);
    expect(saved?.contactPerson).toBe('Venkidesh');
    expect(saved?.contactEmail).toBe('ops@company.com');
    expect(saved?.contactPhone).toBe('+919876543210');
  });

  it('returns 200 OK when updating contactPerson/contactPhone while keeping the same contactEmail', async () => {
    const token = await companyTokenService.issueAccessToken(companyId, 'Angamaly Logistics Pvt Ltd');

    const res = await request(app)
      .patch('/api/v1/company/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({
        contactPerson: 'Venkidesh R',
        contactPhone: '+919876543211',
        contactEmail: 'ops@company.com',
      })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.company.contactPerson).toBe('Venkidesh R');
    expect(res.body.data.company.contactEmail).toBe('ops@company.com');
  });
});
