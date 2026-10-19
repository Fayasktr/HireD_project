/**
 * ==============================================================================
 * Integration Tests: Admin Orders API Routes (ADM-012 / US-032)
 * File: tests/integration/admin-orders.routes.test.ts
 *
 * Validates HTTP transport, route integration, status codes (201, 400, 401, 404),
 * payload validation, bot traps, and response envelope matching.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createAdminOrdersModule } from '../../src/modules/admin-orders/index.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import { OrderSource } from '../../src/modules/admin-orders/types/admin-orders.types.js';

describe('Admin Orders API Routes Integration Tests (ADM-012 / US-032)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const activeCompanyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const inactiveCompanyId = 'c1234567-89ab-cdef-0123-456789abcdef';

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repo);
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    repo.seedCompany({
      id: activeCompanyId,
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactEmail: 'jane@acmefleet.com',
      contactPhone: '+919876543210',
      isActive: true,
    });

    repo.seedCompany({
      id: inactiveCompanyId,
      companyName: 'Suspended Cargo Ltd',
      contactPerson: 'John Suspended',
      contactEmail: 'john@suspended.com',
      contactPhone: '+919123456789',
      isActive: false,
    });
  });

  const getValidOrderPayload = () => ({
    companyId: activeCompanyId,
    source: OrderSource.PHONE_WHATSAPP,
    pickupAddress: 'Cochin Port Trust, Willingdon Island, Kochi',
    pickupLatitude: 9.961234,
    pickupLongitude: 76.265432,
    dropAddress: 'Industrial Estate, Kalamassery, Kochi',
    dropLatitude: 10.045678,
    dropLongitude: 76.321098,
    scheduledAt: '2026-10-21T06:00:00.000Z',
    vehicleNeeded: 'Eicher Pro 2049 (2.5T)',
    automatic: false,
    isElectric: false,
    contactName: 'Suresh Babu (Port Agent)',
    contactPhone: '+919447123456',
    notes: 'Container seal #8912. Urgent clearance.',
    tripType: 'POINT_TO_POINT',
    amount: 3500.0,
  });

  it('POST /api/v1/admin/orders - creates order with upfront amount, returns 201 with ACCEPTED and OTP', async () => {
    const payload = getValidOrderPayload();

    const res = await request(app)
      .post('/api/v1/admin/orders')
      .send(payload)
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data).toBeDefined();

    const order = res.body.data;
    expect(order.id).toBeDefined();
    expect(order.code).toMatch(/^ORD-\d{8}-\d{4}$/);
    expect(order.status).toBe('ACCEPTED');
    expect(order.source).toBe('PHONE_WHATSAPP');
    expect(order.companyId).toBe(activeCompanyId);
    expect(order.pickupAddress).toBe(payload.pickupAddress);
    expect(order.dropAddress).toBe(payload.dropAddress);
    expect(order.amount).toBe(3500.0);
    expect(order.deliveryOtp).toMatch(/^\d{4}$/);
    expect(order.fareConfirmedAt).toBeDefined();
    expect(order.distanceKm).toBeGreaterThan(10);
    expect(order.etaMinutes).toBeGreaterThan(15);
  });

  it('POST /api/v1/admin/orders - creates order without amount, returns 201 with RECEIVED and null OTP', async () => {
    const payload = {
      ...getValidOrderPayload(),
      amount: null,
    };

    const res = await request(app)
      .post('/api/v1/admin/orders')
      .send(payload)
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data).toBeDefined();

    const order = res.body.data;
    expect(order.status).toBe('RECEIVED');
    expect(order.amount).toBeNull();
    expect(order.deliveryOtp).toBeNull();
    expect(order.fareConfirmedAt).toBeNull();
  });

  it('POST /api/v1/admin/orders - returns 400 Bad Request when company is inactive', async () => {
    const payload = {
      ...getValidOrderPayload(),
      companyId: inactiveCompanyId,
    };

    const res = await request(app)
      .post('/api/v1/admin/orders')
      .send(payload)
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('inactive');
  });

  it('POST /api/v1/admin/orders - returns 404 Not Found when company does not exist', async () => {
    const payload = {
      ...getValidOrderPayload(),
      companyId: '00000000-0000-0000-0000-000000000000',
    };

    const res = await request(app)
      .post('/api/v1/admin/orders')
      .send(payload)
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toContain('Corporate company not found');
  });

  it('POST /api/v1/admin/orders - returns 400 Bad Request on invalid payload (missing pickupAddress)', async () => {
    const payload = getValidOrderPayload();
    delete (payload as any).pickupAddress;

    const res = await request(app)
      .post('/api/v1/admin/orders')
      .send(payload)
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toBeDefined();
  });

  it('POST /api/v1/admin/orders - returns 400 Bad Request on unknown extra fields (strict schema)', async () => {
    const payload = {
      ...getValidOrderPayload(),
      unauthorizedField: 'injected_content',
    };

    const res = await request(app)
      .post('/api/v1/admin/orders')
      .send(payload)
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/admin/orders - triggers honeypot bot trap with 401 when bot fields are present', async () => {
    const payload = {
      ...getValidOrderPayload(),
      _hp_website: 'http://malicious-bot-crawler.com',
    };

    const res = await request(app)
      .post('/api/v1/admin/orders')
      .send(payload)
      .expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});
