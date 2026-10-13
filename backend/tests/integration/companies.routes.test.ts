/**
 * ==============================================================================
 * Integration Tests: Companies Routes & API Envelopes
 * File: backend/tests/integration/companies.routes.test.ts
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { prisma } from '../../src/shared/database/prisma.js';

describe('Companies API Routes Integration Tests', () => {
  const app = createApp();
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

  it('POST /api/v1/companies - registers new company, enforces isActive=false, returns standard envelope', async () => {
    const res = await request(app)
      .post('/api/v1/companies')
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

    // Verify GET /api/v1/companies/:id
    const getRes = await request(app)
      .get(`/api/v1/companies/${res.body.data.company.id}`)
      .expect(200);

    expect(getRes.body.success).toBe(true);
    expect(getRes.body.data.company.id).toBe(res.body.data.company.id);
    expect(getRes.body.data.company.isActive).toBe(false);
  });

  it('POST /api/v1/companies - rejects payload when splits do not sum to 100 with 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .post('/api/v1/companies')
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

  it('POST /api/v1/companies - rejects duplicate company email with 409 conflict', async () => {
    const duplicatePayload = {
      ...validPayload,
      contactEmail: testEmail, // same as first test
    };

    const res = await request(app)
      .post('/api/v1/companies')
      .send(duplicatePayload)
      .expect(409);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('DUPLICATE_ENTITY');
  });

  it('POST /api/v1/companies - traps bot filling honeypot field with 401', async () => {
    const res = await request(app)
      .post('/api/v1/companies')
      .send({
        ...validPayload,
        contactEmail: `bot.${Date.now()}@test.com`,
        _hp_company_url: 'http://spambot-link.com',
      })
      .expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('GET /api/v1/companies/:id - returns 404 for non-existent UUID', async () => {
    const fakeId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .get(`/api/v1/companies/${fakeId}`)
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});
