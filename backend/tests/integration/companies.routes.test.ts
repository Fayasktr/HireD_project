/**
 * ==============================================================================
 * Integration Tests: Companies Routes & API Envelopes
 * File: backend/tests/integration/companies.routes.test.ts
 * ==============================================================================
 */

import { describe, it, expect } from 'vitest';
import type { RequestHandler } from 'express';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createAdminCompanyManagementModule } from '../../src/modules/admin-company-management/index.js';
import { InMemoryCompaniesRepository } from '../helpers/in-memory-company.repository.js';

describe('Companies API Routes Integration Tests', () => {
  const companiesRepo = new InMemoryCompaniesRepository();
  const allowTestAdmin: RequestHandler = (req, res, next) => {
    res.locals.user = { role: req.get('x-test-staff-role') ?? 'SUPER_ADMIN', regionIds: [] };
    next();
  };
  const companyManagementModule = createAdminCompanyManagementModule(
    companiesRepo,
    undefined,
    undefined,
    allowTestAdmin,
  );
  const app = createApp({ customAdminCompanyModule: companyManagementModule });
  const testEmail = `test.company.${Date.now()}@hiredlogistics.com`;

  const validPayload = {
    companyName: 'Apex Logistics Kerala',
    contactPerson: 'Suresh Kumar',
    contactEmail: testEmail,
    contactPhone: '+919447123456',
    address: 'Near Shipyard, MG Road, Ernakulam, Kerala 682015',
    notes: 'Primary freight partner for regional operations',
    driverSplitPercent: 70,
    companySplitPercent: 30,
  };

  it('requires admin authentication for every company management route', async () => {
    const protectedModule = createAdminCompanyManagementModule(new InMemoryCompaniesRepository());
    const protectedApp = createApp({ customAdminCompanyModule: protectedModule });
    const companyId = '00000000-0000-0000-0000-000000000000';

    await request(protectedApp).get('/api/v1/staff/companies').expect(401);
    await request(protectedApp).post('/api/v1/staff/companies').send(validPayload).expect(401);
    await request(protectedApp).get(`/api/v1/staff/companies/${companyId}`).expect(401);
    await request(protectedApp).patch(`/api/v1/staff/companies/${companyId}`).send({}).expect(401);
    await request(protectedApp)
      .patch(`/api/v1/staff/companies/${companyId}/status`)
      .send({})
      .expect(401);
    await request(protectedApp)
      .patch(`/api/v1/staff/companies/${companyId}/splits`)
      .send({})
      .expect(401);
  });

  it('POST /api/v1/staff/companies - registers new company, enforces isActive=false, returns standard envelope', async () => {
    const res = await request(app)
      .post('/api/v1/staff/companies')
      .send(validPayload)
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.statusCode).toBe(201);
    expect(res.body.data).toBeDefined();
    expect(res.body.data.company).toBeDefined();
    expect(res.body.data.company.companyName).toBe(validPayload.companyName);
    expect(res.body.data.company.contactEmail).toBe(testEmail);
    expect(res.body.data.company.isActive).toBe(false);
    expect(res.body.data.company.passwordHash).toBeUndefined();
    expect(typeof res.body.data.emailDispatched).toBe('boolean');
    expect(res.body.data.generatedPassword).toMatch(/^ApexLogisticsKerala@[1-9]\d{3}$/);
    expect(res.body.meta).toBeDefined();

    // Verify GET /api/v1/staff/companies/:id
    const getRes = await request(app)
      .get(`/api/v1/staff/companies/${res.body.data.company.id}`)
      .expect(200);

    expect(getRes.body.success).toBe(true);
    expect(getRes.body.data.company.id).toBe(res.body.data.company.id);
    expect(getRes.body.data.company.isActive).toBe(false);
  });

  it('POST /api/v1/staff/companies - rejects payload when splits do not sum to 100 with 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/v1/staff/companies')
      .send({
        ...validPayload,
        contactEmail: `mismatch.${Date.now()}@test.com`,
        driverSplitPercent: 50,
        companySplitPercent: 40, // 90%
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          field: 'companySplitPercent',
          message: expect.stringContaining('must equal 100.00'),
        }),
      ])
    );
  });

  it('POST /api/v1/staff/companies - rejects duplicate company email with 409 conflict', async () => {
    const duplicatePayload = {
      ...validPayload,
      contactEmail: testEmail, // same as first test
    };

    const res = await request(app)
      .post('/api/v1/staff/companies')
      .send(duplicatePayload)
      .expect(409);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('DUPLICATE_ENTITY');
    expect(res.body.error.message).toBe('A company with this email address already exists.');
  });

  it('POST /api/v1/staff/companies - rejects duplicate company phone with 409 conflict', async () => {
    const res = await request(app)
      .post('/api/v1/staff/companies')
      .send({
        ...validPayload,
        companyName: 'Duplicate Phone Logistics',
        contactEmail: `duplicate.phone.${Date.now()}@test.com`,
      })
      .expect(409);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('DUPLICATE_ENTITY');
    expect(res.body.error.message).toBe('A company with this phone number already exists.');
  });

  it('POST /api/v1/staff/companies - traps bot filling honeypot field with 401', async () => {
    const res = await request(app)
      .post('/api/v1/staff/companies')
      .send({
        ...validPayload,
        contactEmail: `bot.${Date.now()}@test.com`,
        _hp_company_url: 'http://spambot-link.com',
      })
      .expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('GET /api/v1/staff/companies/:id - returns 404 for non-existent UUID', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .get(`/api/v1/staff/companies/${fakeId}`)
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('GET /api/v1/staff/companies/:id - returns 400 for non-UUID param', async () => {
    const res = await request(app)
      .get('/api/v1/staff/companies/invalid-uuid-format')
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/v1/staff/companies - retrieves paginated companies list with metadata', async () => {
    const res = await request(app)
      .get('/api/v1/staff/companies?page=1&limit=5')
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.items).toBeDefined();
    expect(Array.isArray(res.body.data.items)).toBe(true);
    expect(res.body.data.pagination).toBeDefined();
    expect(res.body.data.pagination.page).toBe(1);
    expect(res.body.data.pagination.limit).toBe(5);
    expect(typeof res.body.data.pagination.total).toBe('number');
    expect(typeof res.body.data.pagination.totalPages).toBe('number');
  });

  it('GET /api/v1/staff/companies - supports filtering by isActive and search query', async () => {
    const res = await request(app)
      .get('/api/v1/staff/companies?isActive=false&search=Apex')
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.items)).toBe(true);
  });

  it('PATCH /api/v1/staff/companies/:id/status (US-014) - activates company and logs status transition', async () => {
    // 1. Create a company first
    const createRes = await request(app)
      .post('/api/v1/staff/companies')
      .send({
        ...validPayload,
        companyName: 'Status Transition Fleet',
        contactEmail: `status.${Date.now()}@test.com`,
        contactPhone: '+919447000001',
      })
      .expect(201);

    const companyId = createRes.body.data.company.id;
    expect(createRes.body.data.company.isActive).toBe(false);
    expect(createRes.body.data.company.isSuspended).toBe(false);

    // 2. Activate company
    const activateRes = await request(app)
      .patch(`/api/v1/staff/companies/${companyId}/status`)
      .send({
        isActive: true,
        reason: 'Enterprise contract signed and verified',
      })
      .expect(200);

    expect(activateRes.body.success).toBe(true);
    expect(activateRes.body.data.company.id).toBe(companyId);
    expect(activateRes.body.data.company.isActive).toBe(true);
    expect(activateRes.body.data.company.isSuspended).toBe(false);

    // 3. Deactivate company
    const deactivateRes = await request(app)
      .patch(`/api/v1/staff/companies/${companyId}/status`)
      .send({
        isActive: false,
        reason: 'Audit pending',
      })
      .expect(200);

    expect(deactivateRes.body.data.company.isActive).toBe(false);
    expect(deactivateRes.body.data.company.isSuspended).toBe(true);
  });

  it('PATCH /api/v1/staff/companies/:id/status - rejects request missing isActive or extra fields', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/staff/companies/${fakeId}/status`)
      .send({ unexpectedField: 123 })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /api/v1/staff/companies/:id (US-013) - updates company details', async () => {
    const timestamp = Date.now();
    const createRes = await request(app)
      .post('/api/v1/staff/companies')
      .send({
        ...validPayload,
        companyName: `Details Fleet Original ${timestamp}`,
        contactEmail: `details.${timestamp}@test.com`,
        contactPhone: '+919447000002',
      })
      .expect(201);

    const companyId = createRes.body.data.company.id;
    const updatedName = `Details Fleet Updated ${timestamp}`;

    const patchRes = await request(app)
      .patch(`/api/v1/staff/companies/${companyId}`)
      .send({
        companyName: updatedName,
        contactPerson: 'Arun Varma',
        contactPhone: '+919447999888',
        address: 'New Tech Zone, Kakkanad, Kochi',
        notes: 'Priority vendor account',
      })
      .expect(200);

    expect(patchRes.body.success).toBe(true);
    expect(patchRes.body.data.company.companyName).toBe(updatedName);
    expect(patchRes.body.data.company.contactPerson).toBe('Arun Varma');
    expect(patchRes.body.data.company.contactPhone).toBe('+919447999888');
    expect(patchRes.body.data.company.address).toBe('New Tech Zone, Kakkanad, Kochi');
    expect(patchRes.body.data.company.notes).toBe('Priority vendor account');
  });

  it('PATCH /api/v1/staff/companies/:id - rejects empty payload with 400 VALIDATION_ERROR', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/staff/companies/${fakeId}`)
      .send({})
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /api/v1/staff/companies/:id/splits (US-016 / US-ADM-12) - updates splits summing to 100', async () => {
    const createRes = await request(app)
      .post('/api/v1/staff/companies')
      .send({
        ...validPayload,
        companyName: 'Splits Partner Co',
        contactEmail: `splits.${Date.now()}@test.com`,
        contactPhone: '+919447000003',
      })
      .expect(201);

    const companyId = createRes.body.data.company.id;

    const patchRes = await request(app)
      .patch(`/api/v1/staff/companies/${companyId}/splits`)
      .send({
        driverSplitPercent: 85,
        companySplitPercent: 15,
      })
      .expect(200);

    expect(patchRes.body.success).toBe(true);
    expect(patchRes.body.data.company.driverSplitPercent).toBe(85);
    expect(patchRes.body.data.company.companySplitPercent).toBe(15);
  });

  it('PATCH /api/v1/staff/companies/:id/splits - rejects splits not summing to 100 with 400 VALIDATION_ERROR', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/staff/companies/${fakeId}/splits`)
      .send({
        driverSplitPercent: 50,
        companySplitPercent: 40,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /api/v1/staff/companies/:id/status - rejects invalid non-boolean isActive type with 400 VALIDATION_ERROR', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/staff/companies/${fakeId}/status`)
      .send({ isActive: 'invalid-boolean-string' })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /api/v1/staff/companies/:id/status - returns 404 NOT_FOUND for non-existent UUID', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/staff/companies/${fakeId}/status`)
      .send({ isActive: true })
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('PATCH /api/v1/staff/companies/:id - supports partial update of a single field (notes)', async () => {
    const createRes = await request(app)
      .post('/api/v1/staff/companies')
      .send({
        ...validPayload,
        companyName: `Partial Update Fleet ${Date.now()}`,
        contactEmail: `partial.${Date.now()}@test.com`,
        contactPhone: '+919447000004',
      })
      .expect(201);

    const companyId = createRes.body.data.company.id;
    const originalName = createRes.body.data.company.companyName;

    const res = await request(app)
      .patch(`/api/v1/staff/companies/${companyId}`)
      .send({ notes: 'Updated notes only via partial update' })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.company.notes).toBe('Updated notes only via partial update');
    expect(res.body.data.company.companyName).toBe(originalName);
  });

  it('PATCH /api/v1/staff/companies/:id - rejects duplicate companyName with 409 conflict', async () => {
    const timestamp = Date.now();
    const company1Name = `Unique Company One ${timestamp}`;
    const company2Name = `Unique Company Two ${timestamp}`;

    // Create Company 1
    await request(app)
      .post('/api/v1/staff/companies')
      .send({
        ...validPayload,
        companyName: company1Name,
        contactEmail: `conflict1.${timestamp}@test.com`,
        contactPhone: '+919447000005',
      })
      .expect(201);

    // Create Company 2
    const res2 = await request(app)
      .post('/api/v1/staff/companies')
      .send({
        ...validPayload,
        companyName: company2Name,
        contactEmail: `conflict2.${timestamp}@test.com`,
        contactPhone: '+919447000006',
      })
      .expect(201);

    const company2Id = res2.body.data.company.id;

    // Attempt to rename Company 2 to Company 1's name -> should trigger 409
    const conflictRes = await request(app)
      .patch(`/api/v1/staff/companies/${company2Id}`)
      .send({ companyName: company1Name })
      .expect(409);

    expect(conflictRes.body.success).toBe(false);
    expect(conflictRes.body.error.code).toBe('DUPLICATE_ENTITY');
  });

  // Two Argon2 hashes under parallel vitest forks can exceed the default 15s budget.
  it('PATCH /api/v1/staff/companies/:id - rejects a phone number already used by another company', async () => {
    const timestamp = Date.now();
    const firstPhone = `+919447${String(timestamp).slice(-6)}`;
    const secondPhone = `+919448${String(timestamp).slice(-6)}`;

    await request(app)
      .post('/api/v1/staff/companies')
      .send({
        ...validPayload,
        companyName: `Phone Owner ${timestamp}`,
        contactEmail: `phone.owner.${timestamp}@test.com`,
        contactPhone: firstPhone,
      })
      .expect(201);

    const secondCompany = await request(app)
      .post('/api/v1/staff/companies')
      .send({
        ...validPayload,
        companyName: `Phone Target ${timestamp}`,
        contactEmail: `phone.target.${timestamp}@test.com`,
        contactPhone: secondPhone,
      })
      .expect(201);

    const res = await request(app)
      .patch(`/api/v1/staff/companies/${secondCompany.body.data.company.id}`)
      .send({ contactPhone: firstPhone })
      .expect(409);

    expect(res.body.error.code).toBe('DUPLICATE_ENTITY');
    expect(res.body.error.message).toBe('A company with this phone number already exists.');
  }, 30000);

  it('PATCH /api/v1/staff/companies/:id - returns 404 NOT_FOUND for non-existent UUID', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/staff/companies/${fakeId}`)
      .send({ companyName: 'Non Existent Brand' })
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('PATCH /api/v1/staff/companies/:id/splits - returns 404 NOT_FOUND for non-existent UUID', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/staff/companies/${fakeId}/splits`)
      .send({
        driverSplitPercent: 80,
        companySplitPercent: 20,
      })
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('PATCH /api/v1/staff/companies/:id/splits - returns 400 VALIDATION_ERROR for invalid UUID route param', async () => {
    const res = await request(app)
      .patch('/api/v1/staff/companies/invalid-uuid-id/splits')
      .send({
        driverSplitPercent: 80,
        companySplitPercent: 20,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/v1/staff/companies - returns 400 VALIDATION_ERROR for invalid query parameters (e.g. invalid isActive or page=0)', async () => {
    const invalidQueryRes = await request(app)
      .get('/api/v1/staff/companies?page=0')
      .expect(400);

    expect(invalidQueryRes.body.success).toBe(false);
    expect(invalidQueryRes.body.error.code).toBe('VALIDATION_ERROR');

    const invalidActiveRes = await request(app)
      .get('/api/v1/staff/companies?isActive=not-a-bool')
      .expect(400);

    expect(invalidActiveRes.body.success).toBe(false);
    expect(invalidActiveRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  describe('credit routes', () => {
    const creditPayload = {
      ...validPayload,
      companyName: 'Credit Route Logistics',
      contactEmail: `credit.route.${Date.now()}@hiredlogistics.com`,
      contactPhone: '+919447999001',
    };

    it('creates company with credit limit and exposes it via GET /:id/credit', async () => {
      const created = await request(app)
        .post('/api/v1/staff/companies')
        .send({ ...creditPayload, creditLimit: 150000 })
        .expect(201);
      const id = created.body.data.company.id;
      expect(created.body.data.company.credit.creditLimit).toBe(150000);

      const res = await request(app).get(`/api/v1/staff/companies/${id}/credit`).expect(200);
      expect(res.body.data.credit).toEqual({
        creditLimit: 150000,
        usedCredit: 0,
        reservedCredit: 0,
        availableCredit: 150000,
        isCreditExceeded: false,
      });
    });

    it('rejects negative credit limit on create with 400', async () => {
      const res = await request(app)
        .post('/api/v1/staff/companies')
        .send({ ...creditPayload, contactEmail: `neg.${Date.now()}@test.com`, creditLimit: -10 })
        .expect(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('POST adjustments records ledger and GET history returns it', async () => {
      const created = await request(app)
        .post('/api/v1/staff/companies')
        .send({
          ...creditPayload,
          companyName: 'Adjust Logistics',
          contactEmail: `adjust.${Date.now()}@test.com`,
          contactPhone: '+919447999002',
          creditLimit: 5000,
        })
        .expect(201);
      const id = created.body.data.company.id;

      const adj = await request(app)
        .post(`/api/v1/staff/companies/${id}/credit/adjustments`)
        .send({ type: 'CREDIT_NOTE', amount: 100, reason: 'Disputed trip', referenceId: 'CN-1' })
        .expect(201);
      expect(adj.body.data.credit.usedCredit).toBe(0);

      const history = await request(app).get(`/api/v1/staff/companies/${id}/credit/history`).expect(200);
      expect(history.body.data.pagination.total).toBe(2);
      expect(history.body.data.items[0]).toMatchObject({ type: 'CREDIT_NOTE', amount: 100, referenceId: 'CN-1' });
      expect(history.body.data.items[1]).toMatchObject({ type: 'INITIAL_LIMIT', amount: 5000 });

      const filtered = await request(app)
        .get(`/api/v1/staff/companies/${id}/credit/history?type=INITIAL_LIMIT`)
        .expect(200);
      expect(filtered.body.data.items).toHaveLength(1);
    });

    it('rejects invalid adjustment bodies with 400', async () => {
      const id = '00000000-0000-4000-8000-000000000001';
      const bad = [
        { type: 'REFUND', amount: 0, reason: 'zero amount' },
        { type: 'BOGUS', amount: 10, reason: 'bad type' },
        { type: 'REFUND', amount: 10, reason: 'ok reason', usedCredit: 0 },
      ];
      for (const body of bad) {
        const res = await request(app).post(`/api/v1/staff/companies/${id}/credit/adjustments`).send(body).expect(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('returns 404 for credit endpoints on unknown company', async () => {
      const id = '00000000-0000-4000-8000-000000000002';
      await request(app).get(`/api/v1/staff/companies/${id}/credit`).expect(404);
      await request(app).get(`/api/v1/staff/companies/${id}/credit/history`).expect(404);
      await request(app)
        .post(`/api/v1/staff/companies/${id}/credit/adjustments`)
        .send({ type: 'REFUND', amount: 10, reason: 'ghost company' })
        .expect(404);
    });

    it('denies direct credit access and omits financial fields from the company response', async () => {
      const created = await request(app).post('/api/v1/staff/companies').send({
        ...creditPayload,
        companyName: 'Scoped Finance Partner',
        contactEmail: 'scoped.finance@example.com',
        contactPhone: '+919447999004',
        creditLimit: 5000,
      }).expect(201);
      const url = `/api/v1/staff/companies/${created.body.data.company.id}`;
      await request(app).get(`${url}/credit`).set('x-test-staff-role', 'HR').expect(403);
      await request(app).get(`${url}/credit`).set('x-test-staff-role', 'ACCOUNTS').expect(403);
      const response = await request(app).get(url).set('x-test-staff-role', 'OPERATIONS_EXECUTIVE').expect(200);
      expect(response.body.data.company.companyName).toBe('Scoped Finance Partner');
      expect(response.body.data.company).not.toHaveProperty('credit');
      expect(response.body.data.company).not.toHaveProperty('priceChart');
    });

    it('requires staff authentication on credit routes', async () => {
      const protectedApp = createApp({
        customAdminCompanyModule: createAdminCompanyManagementModule(new InMemoryCompaniesRepository()),
      });
      const id = '00000000-0000-4000-8000-000000000003';
      await request(protectedApp).get(`/api/v1/staff/companies/${id}/credit`).expect(401);
      await request(protectedApp).get(`/api/v1/staff/companies/${id}/credit/history`).expect(401);
      await request(protectedApp)
        .post(`/api/v1/staff/companies/${id}/credit/adjustments`)
        .send({ type: 'REFUND', amount: 10, reason: 'no auth' })
        .expect(401);
    });
  });

  describe('region routes', () => {
    const r1 = '11111111-1111-4111-8111-111111111111';
    const r2 = '22222222-2222-4222-8222-222222222222';

    it('creates company with regionIds, updates regions, and filters by regionId', async () => {
      const created = await request(app)
        .post('/api/v1/staff/companies')
        .send({
          ...validPayload,
          companyName: 'Region Route Logistics',
          contactEmail: `region.route.${Date.now()}@hiredlogistics.com`,
          contactPhone: '+919447999010',
          regionIds: [r1],
        })
        .expect(201);

      const id = created.body.data.company.id;
      expect(created.body.data.company.regionIds).toEqual([r1]);
      expect(created.body.data.company.regions).toEqual([{ id: r1, name: 'Kochi', code: 'COK' }]);

      const updated = await request(app)
        .patch(`/api/v1/staff/companies/${id}`)
        .send({ regionIds: [r2] })
        .expect(200);
      expect(updated.body.data.company.regionIds).toEqual([r2]);

      const listMatch = await request(app).get(`/api/v1/staff/companies?regionId=${r2}`).expect(200);
      expect(listMatch.body.data.items.some((c: any) => c.id === id)).toBe(true);
    });

    it('creates company without split percents (Phase 2 defaults to 70/30)', async () => {
      const { driverSplitPercent: _d, companySplitPercent: _c, ...withoutSplits } = validPayload;
      const created = await request(app)
        .post('/api/v1/staff/companies')
        .send({
          ...withoutSplits,
          companyName: 'Phase2 Splitless Co',
          contactEmail: `phase2.nosplit.${Date.now()}@hiredlogistics.com`,
          contactPhone: '+919447999020',
          creditLimit: 50000,
          regionIds: [r1],
        })
        .expect(201);

      expect(created.body.data.company.driverSplitPercent).toBe(70);
      expect(created.body.data.company.companySplitPercent).toBe(30);
      expect(created.body.data.company.credit.creditLimit).toBe(50000);
      expect(created.body.data.company.regionIds).toEqual([r1]);
    });

    it('rejects invalid UUID or inactive/unknown regionIds with 400', async () => {
      await request(app)
        .post('/api/v1/staff/companies')
        .send({
          ...validPayload,
          contactEmail: `bad.region.${Date.now()}@test.com`,
          contactPhone: '+919447999011',
          regionIds: ['not-a-uuid'],
        })
        .expect(400);

      await request(app)
        .post('/api/v1/staff/companies')
        .send({
          ...validPayload,
          contactEmail: `unknown.region.${Date.now()}@test.com`,
          contactPhone: '+919447999012',
          regionIds: ['99999999-9999-4999-8999-999999999999'],
        })
        .expect(400);
    });
  });

  describe('custom clientPriceChart on create', () => {
    it('creates company with custom clientPriceChart and returns priceChart in response', async () => {
      const { driverSplitPercent: _d, companySplitPercent: _c, ...withoutSplits } = validPayload;
      const res = await request(app)
        .post('/api/v1/staff/companies')
        .send({
          ...withoutSplits,
          companyName: 'Custom Chart Logistics',
          contactEmail: `chart.route.${Date.now()}@hiredlogistics.com`,
          contactPhone: '+919447999030',
          creditLimit: 75000,
          clientPriceChart: {
            name: 'Enterprise Chart',
            bands: [
              { minDistanceKm: 0, maxDistanceKm: 10, ratePerKm: 22, baseFare: 300 },
              { minDistanceKm: 10, maxDistanceKm: null, ratePerKm: 16, baseFare: 450 },
            ],
          },
        })
        .expect(201);

      expect(res.body.data.company.priceChart).toMatchObject({
        name: 'Enterprise Chart',
        bands: [
          expect.objectContaining({ minDistanceKm: 0, maxDistanceKm: 10, ratePerKm: 22, baseFare: 300 }),
          expect.objectContaining({ minDistanceKm: 10, maxDistanceKm: null, ratePerKm: 16, baseFare: 450 }),
        ],
      });
    });

    it('rejects overlapping clientPriceChart bands with 400', async () => {
      const res = await request(app)
        .post('/api/v1/staff/companies')
        .send({
          ...validPayload,
          contactEmail: `bad.chart.${Date.now()}@test.com`,
          contactPhone: '+919447999031',
          clientPriceChart: {
            name: 'Overlapping',
            bands: [
              { minDistanceKm: 0, maxDistanceKm: 15, ratePerKm: 20 },
              { minDistanceKm: 10, maxDistanceKm: null, ratePerKm: 15 },
            ],
          },
        })
        .expect(400);

      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
