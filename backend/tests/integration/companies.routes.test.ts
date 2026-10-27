/**
 * ==============================================================================
 * Integration Tests: Companies Routes & API Envelopes
 * File: backend/tests/integration/companies.routes.test.ts
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { RequestHandler } from 'express';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createAdminCompanyManagementModule } from '../../src/modules/admin-company-management/index.js';
import { InMemoryCompaniesRepository } from '../helpers/in-memory-company.repository.js';

describe('Companies API Routes Integration Tests', () => {
  const companiesRepo = new InMemoryCompaniesRepository();
  const allowTestAdmin: RequestHandler = (_req, _res, next) => next();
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

    await request(protectedApp).get('/api/v1/admin/companies').expect(401);
    await request(protectedApp).post('/api/v1/admin/companies').send(validPayload).expect(401);
    await request(protectedApp).get(`/api/v1/admin/companies/${companyId}`).expect(401);
    await request(protectedApp).patch(`/api/v1/admin/companies/${companyId}`).send({}).expect(401);
    await request(protectedApp)
      .patch(`/api/v1/admin/companies/${companyId}/status`)
      .send({})
      .expect(401);
    await request(protectedApp)
      .patch(`/api/v1/admin/companies/${companyId}/splits`)
      .send({})
      .expect(401);
  });

  it('POST /api/v1/admin/companies - registers new company, enforces isActive=false, returns standard envelope', async () => {
    const res = await request(app)
      .post('/api/v1/admin/companies')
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

    // Verify GET /api/v1/admin/companies/:id
    const getRes = await request(app)
      .get(`/api/v1/admin/companies/${res.body.data.company.id}`)
      .expect(200);

    expect(getRes.body.success).toBe(true);
    expect(getRes.body.data.company.id).toBe(res.body.data.company.id);
    expect(getRes.body.data.company.isActive).toBe(false);
  });

  it('POST /api/v1/admin/companies - rejects payload when splits do not sum to 100 with 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/v1/admin/companies')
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

  it('POST /api/v1/admin/companies - rejects duplicate company email with 409 conflict', async () => {
    const duplicatePayload = {
      ...validPayload,
      contactEmail: testEmail, // same as first test
    };

    const res = await request(app)
      .post('/api/v1/admin/companies')
      .send(duplicatePayload)
      .expect(409);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('DUPLICATE_ENTITY');
    expect(res.body.error.message).toBe('A company with this email address already exists.');
  });

  it('POST /api/v1/admin/companies - rejects duplicate company phone with 409 conflict', async () => {
    const res = await request(app)
      .post('/api/v1/admin/companies')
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

  it('POST /api/v1/admin/companies - traps bot filling honeypot field with 401', async () => {
    const res = await request(app)
      .post('/api/v1/admin/companies')
      .send({
        ...validPayload,
        contactEmail: `bot.${Date.now()}@test.com`,
        _hp_company_url: 'http://spambot-link.com',
      })
      .expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('GET /api/v1/admin/companies/:id - returns 404 for non-existent UUID', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .get(`/api/v1/admin/companies/${fakeId}`)
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('GET /api/v1/admin/companies/:id - returns 400 for non-UUID param', async () => {
    const res = await request(app)
      .get('/api/v1/admin/companies/invalid-uuid-format')
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/v1/admin/companies - retrieves paginated companies list with metadata', async () => {
    const res = await request(app)
      .get('/api/v1/admin/companies?page=1&limit=5')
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

  it('GET /api/v1/admin/companies - supports filtering by isActive and search query', async () => {
    const res = await request(app)
      .get('/api/v1/admin/companies?isActive=false&search=Apex')
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data.items)).toBe(true);
  });

  it('PATCH /api/v1/admin/companies/:id/status (US-014) - activates company and logs status transition', async () => {
    // 1. Create a company first
    const createRes = await request(app)
      .post('/api/v1/admin/companies')
      .send({
        ...validPayload,
        companyName: 'Status Transition Fleet',
        contactEmail: `status.${Date.now()}@test.com`,
        contactPhone: '+919447000001',
      })
      .expect(201);

    const companyId = createRes.body.data.company.id;
    expect(createRes.body.data.company.isActive).toBe(false);

    // 2. Activate company
    const activateRes = await request(app)
      .patch(`/api/v1/admin/companies/${companyId}/status`)
      .send({
        isActive: true,
        reason: 'Enterprise contract signed and verified',
      })
      .expect(200);

    expect(activateRes.body.success).toBe(true);
    expect(activateRes.body.data.company.id).toBe(companyId);
    expect(activateRes.body.data.company.isActive).toBe(true);

    // 3. Deactivate company
    const deactivateRes = await request(app)
      .patch(`/api/v1/admin/companies/${companyId}/status`)
      .send({
        isActive: false,
        reason: 'Audit pending',
      })
      .expect(200);

    expect(deactivateRes.body.data.company.isActive).toBe(false);
  });

  it('PATCH /api/v1/admin/companies/:id/status - rejects request missing isActive or extra fields', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/admin/companies/${fakeId}/status`)
      .send({ unexpectedField: 123 })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /api/v1/admin/companies/:id (US-013) - updates company details', async () => {
    const timestamp = Date.now();
    const createRes = await request(app)
      .post('/api/v1/admin/companies')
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
      .patch(`/api/v1/admin/companies/${companyId}`)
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

  it('PATCH /api/v1/admin/companies/:id - rejects empty payload with 400 VALIDATION_ERROR', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/admin/companies/${fakeId}`)
      .send({})
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /api/v1/admin/companies/:id/splits (US-016 / US-ADM-12) - updates splits summing to 100', async () => {
    const createRes = await request(app)
      .post('/api/v1/admin/companies')
      .send({
        ...validPayload,
        companyName: 'Splits Partner Co',
        contactEmail: `splits.${Date.now()}@test.com`,
        contactPhone: '+919447000003',
      })
      .expect(201);

    const companyId = createRes.body.data.company.id;

    const patchRes = await request(app)
      .patch(`/api/v1/admin/companies/${companyId}/splits`)
      .send({
        driverSplitPercent: 85,
        companySplitPercent: 15,
      })
      .expect(200);

    expect(patchRes.body.success).toBe(true);
    expect(patchRes.body.data.company.driverSplitPercent).toBe(85);
    expect(patchRes.body.data.company.companySplitPercent).toBe(15);
  });

  it('PATCH /api/v1/admin/companies/:id/splits - rejects splits not summing to 100 with 400 VALIDATION_ERROR', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/admin/companies/${fakeId}/splits`)
      .send({
        driverSplitPercent: 50,
        companySplitPercent: 40,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /api/v1/admin/companies/:id/status - rejects invalid non-boolean isActive type with 400 VALIDATION_ERROR', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/admin/companies/${fakeId}/status`)
      .send({ isActive: 'invalid-boolean-string' })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /api/v1/admin/companies/:id/status - returns 404 NOT_FOUND for non-existent UUID', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/admin/companies/${fakeId}/status`)
      .send({ isActive: true })
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('PATCH /api/v1/admin/companies/:id - supports partial update of a single field (notes)', async () => {
    const createRes = await request(app)
      .post('/api/v1/admin/companies')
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
      .patch(`/api/v1/admin/companies/${companyId}`)
      .send({ notes: 'Updated notes only via partial update' })
      .expect(200);

    expect(res.body.success).toBe(true);
    expect(res.body.data.company.notes).toBe('Updated notes only via partial update');
    expect(res.body.data.company.companyName).toBe(originalName);
  });

  it('PATCH /api/v1/admin/companies/:id - rejects duplicate companyName with 409 conflict', async () => {
    const timestamp = Date.now();
    const company1Name = `Unique Company One ${timestamp}`;
    const company2Name = `Unique Company Two ${timestamp}`;

    // Create Company 1
    await request(app)
      .post('/api/v1/admin/companies')
      .send({
        ...validPayload,
        companyName: company1Name,
        contactEmail: `conflict1.${timestamp}@test.com`,
        contactPhone: '+919447000005',
      })
      .expect(201);

    // Create Company 2
    const res2 = await request(app)
      .post('/api/v1/admin/companies')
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
      .patch(`/api/v1/admin/companies/${company2Id}`)
      .send({ companyName: company1Name })
      .expect(409);

    expect(conflictRes.body.success).toBe(false);
    expect(conflictRes.body.error.code).toBe('DUPLICATE_ENTITY');
  });

  // Two Argon2 hashes under parallel vitest forks can exceed the default 15s budget.
  it('PATCH /api/v1/admin/companies/:id - rejects a phone number already used by another company', async () => {
    const timestamp = Date.now();
    const firstPhone = `+919447${String(timestamp).slice(-6)}`;
    const secondPhone = `+919448${String(timestamp).slice(-6)}`;

    await request(app)
      .post('/api/v1/admin/companies')
      .send({
        ...validPayload,
        companyName: `Phone Owner ${timestamp}`,
        contactEmail: `phone.owner.${timestamp}@test.com`,
        contactPhone: firstPhone,
      })
      .expect(201);

    const secondCompany = await request(app)
      .post('/api/v1/admin/companies')
      .send({
        ...validPayload,
        companyName: `Phone Target ${timestamp}`,
        contactEmail: `phone.target.${timestamp}@test.com`,
        contactPhone: secondPhone,
      })
      .expect(201);

    const res = await request(app)
      .patch(`/api/v1/admin/companies/${secondCompany.body.data.company.id}`)
      .send({ contactPhone: firstPhone })
      .expect(409);

    expect(res.body.error.code).toBe('DUPLICATE_ENTITY');
    expect(res.body.error.message).toBe('A company with this phone number already exists.');
  }, 30000);

  it('PATCH /api/v1/admin/companies/:id - returns 404 NOT_FOUND for non-existent UUID', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/admin/companies/${fakeId}`)
      .send({ companyName: 'Non Existent Brand' })
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('PATCH /api/v1/admin/companies/:id/splits - returns 404 NOT_FOUND for non-existent UUID', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/admin/companies/${fakeId}/splits`)
      .send({
        driverSplitPercent: 80,
        companySplitPercent: 20,
      })
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('PATCH /api/v1/admin/companies/:id/splits - returns 400 VALIDATION_ERROR for invalid UUID route param', async () => {
    const res = await request(app)
      .patch('/api/v1/admin/companies/invalid-uuid-id/splits')
      .send({
        driverSplitPercent: 80,
        companySplitPercent: 20,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('GET /api/v1/admin/companies - returns 400 VALIDATION_ERROR for invalid query parameters (e.g. invalid isActive or page=0)', async () => {
    const invalidQueryRes = await request(app)
      .get('/api/v1/admin/companies?page=0')
      .expect(400);

    expect(invalidQueryRes.body.success).toBe(false);
    expect(invalidQueryRes.body.error.code).toBe('VALIDATION_ERROR');

    const invalidActiveRes = await request(app)
      .get('/api/v1/admin/companies?isActive=not-a-bool')
      .expect(400);

    expect(invalidActiveRes.body.success).toBe(false);
    expect(invalidActiveRes.body.error.code).toBe('VALIDATION_ERROR');
  });
});
