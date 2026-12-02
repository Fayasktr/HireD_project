/**
 * ==============================================================================
 * Integration Tests: Admin Orders API Routes (ADM-012 / US-032)
 * File: tests/integration/admin-orders.routes.test.ts
 *
 * Validates HTTP transport, route integration, status codes (201, 400, 401, 404),
 * payload validation, bot traps, and response envelope matching.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { env } from '@config/env.config';
import { createApp } from '../../src/app';
import { createAdminOrdersModule } from '../../src/modules/admin-orders/index';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository';
import {
  AdminOrderEntity,
  OrderSource,
  OrderStatus,
  TriageOrderEntity,
} from '../../src/modules/admin-orders/types/admin-orders.types';
import { IEmailService } from '../../src/shared/utils/email.util';

describe('Admin Orders API Routes Integration Tests (ADM-012 / US-032)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const activeCompanyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const inactiveCompanyId = 'c1234567-89ab-cdef-0123-456789abcdef';

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repo, undefined, (_req, _res, next) => next());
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
    amount: 3500.0,
  });

  it('POST /api/v1/staff/orders - creates order with upfront amount, returns 201 with ACCEPTED and OTP', async () => {
    const payload = getValidOrderPayload();

    const res = await request(app)
      .post('/api/v1/staff/orders')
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
    expect(order.deliveryOtp).toMatch(/^\d{6}$/);
    expect(order.fareConfirmedAt).toBeDefined();
    expect(order.distanceKm).toBeGreaterThan(10);
    expect(order.etaMinutes).toBeGreaterThan(15);
  });

  it('POST /api/v1/staff/orders - creates order without amount, returns 201 with RECEIVED and null OTP', async () => {
    const payload = {
      ...getValidOrderPayload(),
      amount: null,
    };

    const res = await request(app)
      .post('/api/v1/staff/orders')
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

  it('POST /api/v1/staff/orders - returns 400 Bad Request when company is inactive', async () => {
    const payload = {
      ...getValidOrderPayload(),
      companyId: inactiveCompanyId,
    };

    const res = await request(app)
      .post('/api/v1/staff/orders')
      .send(payload)
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('inactive');
  });

  it('POST /api/v1/staff/orders - returns 404 Not Found when company does not exist', async () => {
    const payload = {
      ...getValidOrderPayload(),
      companyId: '00000000-0000-0000-0000-000000000000',
    };

    const res = await request(app)
      .post('/api/v1/staff/orders')
      .send(payload)
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toContain('Corporate company not found');
  });

  it('POST /api/v1/staff/orders - returns 400 Bad Request on invalid payload (missing pickupAddress)', async () => {
    const payload = getValidOrderPayload();
    delete (payload as any).pickupAddress;

    const res = await request(app)
      .post('/api/v1/staff/orders')
      .send(payload)
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toBeDefined();
  });

  it('POST /api/v1/staff/orders - returns 400 Bad Request on unknown extra fields (strict schema)', async () => {
    const payload = {
      ...getValidOrderPayload(),
      unauthorizedField: 'injected_content',
    };

    const res = await request(app)
      .post('/api/v1/staff/orders')
      .send(payload)
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders - triggers honeypot bot trap with 401 when bot fields are present', async () => {
    const payload = {
      ...getValidOrderPayload(),
      _hp_website: 'http://malicious-bot-crawler.com',
    };

    const res = await request(app)
      .post('/api/v1/staff/orders')
      .send(payload)
      .expect(401);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });
});

describe('Central Orders Triage Inbox API Integration Tests (ADM-013 / US-033)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const companyAId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const companyBId = 'd2345678-89ab-cdef-0123-456789abcdef';

  const orderUrgentId = 'ord-urgent-001';
  const orderNormalId = 'ord-normal-002';
  const orderAdvanceId = 'ord-advance-003';
  const orderAssignedId = 'ord-assigned-004';
  const orderCancelledTripId = 'ord-canceltrip-005';
  const orderCancelledStatusId = 'ord-cancelstat-006';

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repo, undefined, (_req, _res, next) => next());
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    repo.seedCompany({
      id: companyAId,
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactEmail: 'jane@acmefleet.com',
      contactPhone: '+919876543210',
      isActive: true,
    });

    repo.seedCompany({
      id: companyBId,
      companyName: 'Apex Logistics Corp',
      contactPerson: 'Bob Builder',
      contactEmail: 'bob@apexlogistics.com',
      contactPhone: '+919811223344',
      isActive: true,
    });

    const now = new Date();

    // 1. Urgent order: scheduled 1 hour in future, status: RECEIVED, vehicle: 'Tata Ace (1.5T)'
    repo.seedOrder(
      new TriageOrderEntity({
        id: orderUrgentId,
        code: 'ORD-20261021-0001',
        status: OrderStatus.RECEIVED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId: companyAId,
        company: {
          id: companyAId,
          companyName: 'Acme Fleet Solutions',
          contactPerson: 'Jane Doe',
          contactPhone: '+919876543210',
        },
        pickupAddress: 'Cochin Port Trust',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date(now.getTime() + 1 * 60 * 60 * 1000), // 1h in future
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Ramesh Port Officer',
        contactPhone: '+919447111111',
        notes: 'Priority cargo seal #1',
        distanceKm: 18.5,
        etaMinutes: 45,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
        updatedAt: new Date(now.getTime() - 2 * 60 * 60 * 1000),
      })
    );

    // 2. Normal order: scheduled 6 hours in future, status: ACCEPTED, vehicle: 'Eicher Pro 2049 (2.5T)'
    repo.seedOrder(
      new TriageOrderEntity({
        id: orderNormalId,
        code: 'ORD-20261021-0002',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId: companyAId,
        company: {
          id: companyAId,
          companyName: 'Acme Fleet Solutions',
          contactPerson: 'Jane Doe',
          contactPhone: '+919876543210',
        },
        pickupAddress: 'Edapally Toll Gate',
        pickupLatitude: 10.02,
        pickupLongitude: 76.31,
        dropAddress: 'Vyttila Mobility Hub',
        dropLatitude: 9.97,
        dropLongitude: 76.32,
        scheduledAt: new Date(now.getTime() + 6 * 60 * 60 * 1000), // 6h in future
        vehicleNeeded: 'Eicher Pro 2049 (2.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Babu',
        contactPhone: '+919447222222',
        notes: null,
        distanceKm: 12.0,
        etaMinutes: 30,
        amount: 2800.0,
        fareConfirmedAt: new Date(now.getTime() - 1 * 60 * 60 * 1000),
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '7890',
        createdAt: new Date(now.getTime() - 1 * 60 * 60 * 1000),
        updatedAt: new Date(now.getTime() - 1 * 60 * 60 * 1000),
      })
    );

    // 3. Advance order: scheduled 48 hours in future, status: RECEIVED, vehicle: 'BharatBenz 16T'
    repo.seedOrder(
      new TriageOrderEntity({
        id: orderAdvanceId,
        code: 'ORD-20261021-0003',
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        companyId: companyBId,
        company: {
          id: companyBId,
          companyName: 'Apex Logistics Corp',
          contactPerson: 'Bob Builder',
          contactPhone: '+919811223344',
        },
        pickupAddress: 'Willingdon Island Wharf 4',
        pickupLatitude: 9.95,
        pickupLongitude: 76.27,
        dropAddress: 'Aluva Industrial Corridor',
        dropLatitude: 10.11,
        dropLongitude: 76.35,
        scheduledAt: new Date(now.getTime() + 48 * 60 * 60 * 1000), // 48h in future
        vehicleNeeded: 'BharatBenz 16T',
        automatic: false,
        isElectric: false,
        contactName: 'Anil Freight Agent',
        contactPhone: '+919447333333',
        notes: 'Bulk shipment',
        distanceKm: 28.0,
        etaMinutes: 65,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(now.getTime() - 30 * 60 * 1000),
        updatedAt: new Date(now.getTime() - 30 * 60 * 1000),
      })
    );

    // 4. Assigned order with an active trip
    repo.seedOrder(
      new TriageOrderEntity({
        id: orderAssignedId,
        code: 'ORD-20261021-0004',
        status: OrderStatus.ASSIGNED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId: companyAId,
        company: {
          id: companyAId,
          companyName: 'Acme Fleet Solutions',
          contactPerson: 'Jane Doe',
          contactPhone: '+919876543210',
        },
        pickupAddress: 'Infopark Phase 1',
        pickupLatitude: 10.01,
        pickupLongitude: 76.36,
        dropAddress: 'Airport Cargo Terminal',
        dropLatitude: 10.15,
        dropLongitude: 76.40,
        scheduledAt: new Date(now.getTime() + 2 * 60 * 60 * 1000),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Assigned Contact',
        contactPhone: '+919447444444',
        notes: null,
        distanceKm: 22.0,
        etaMinutes: 40,
        amount: 3200.0,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '1122',
        createdAt: new Date(now.getTime() - 20 * 60 * 1000),
        updatedAt: new Date(),
      })
    );
    repo.assignTrip(orderAssignedId, 'ASSIGNED');

    // 5. Cancelled trip order: Trip was cancelled -> MUST BE INCLUDED IN TRIAGE
    repo.seedOrder(
      new TriageOrderEntity({
        id: orderCancelledTripId,
        code: 'ORD-20261021-0005',
        status: OrderStatus.RECEIVED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId: companyAId,
        company: {
          id: companyAId,
          companyName: 'Acme Fleet Solutions',
          contactPerson: 'Jane Doe',
          contactPhone: '+919876543210',
        },
        pickupAddress: 'Marine Drive Jetty',
        pickupLatitude: 9.98,
        pickupLongitude: 76.28,
        dropAddress: 'Fort Kochi Boat Jetty',
        dropLatitude: 9.96,
        dropLongitude: 76.24,
        scheduledAt: new Date(now.getTime() + 3 * 60 * 60 * 1000),
        vehicleNeeded: 'Mahindra Bolero Maxi Truck',
        automatic: false,
        isElectric: false,
        contactName: 'Driver Dropped Contact',
        contactPhone: '+919447555555',
        notes: 'Re-dispatch needed',
        distanceKm: 14.0,
        etaMinutes: 35,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(now.getTime() - 10 * 60 * 1000),
        updatedAt: new Date(),
      })
    );
    repo.assignTrip(orderCancelledTripId, 'CANCELLED');

    // 6. Cancelled order is included in the all-status listing
    repo.seedOrder(
      new TriageOrderEntity({
        id: orderCancelledStatusId,
        code: 'ORD-20261021-0006',
        status: OrderStatus.CANCELLED,
        source: OrderSource.B2B_PORTAL,
        companyId: companyAId,
        company: {
          id: companyAId,
          companyName: 'Acme Fleet Solutions',
          contactPerson: 'Jane Doe',
          contactPhone: '+919876543210',
        },
        pickupAddress: 'Palarivattom Bypass',
        pickupLatitude: 10.00,
        pickupLongitude: 76.31,
        dropAddress: 'Kaloor Stadium',
        dropLatitude: 9.99,
        dropLongitude: 76.30,
        scheduledAt: new Date(now.getTime() + 4 * 60 * 60 * 1000),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Cancelled Contact',
        contactPhone: '+919447666666',
        notes: null,
        distanceKm: 5.0,
        etaMinutes: 15,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(now.getTime() - 5 * 60 * 1000),
        updatedAt: new Date(),
      })
    );
  });

  it('GET /api/v1/staff/orders/triage - returns newest created orders first with SLA badges', async () => {
    const res = await request(app).get('/api/v1/staff/orders/triage').expect(200);
    expect(res.body.status).toBe('success');
    const { items, pagination } = res.body.data;
    expect(pagination).toMatchObject({ page: 1, limit: 20, total: 6, totalPages: 1 });
    expect(items.map((item: any) => item.id)).toEqual([
      orderCancelledStatusId, orderCancelledTripId, orderAssignedId,
      orderAdvanceId, orderNormalId, orderUrgentId,
    ]);
    expect(items[3].slaBadge).toBe('ADVANCE');
    expect(items[3].company.companyName).toBe('Apex Logistics Corp');
    expect(items[4].slaBadge).toBe('NORMAL');
    expect(items[5].slaBadge).toBe('URGENT');
    expect(items[5].company.companyName).toBe('Acme Fleet Solutions');
  });

  it('GET /api/v1/staff/orders/triage - includes active assigned and cancelled orders', async () => {
    const res = await request(app)
      .get('/api/v1/staff/orders/triage')
      .expect(200);

    const ids = res.body.data.items.map((i: any) => i.id);
    expect(ids).toContain(orderAssignedId);
    expect(ids).toContain(orderCancelledTripId);
    expect(ids).toContain(orderCancelledStatusId);
  });

  it('GET /api/v1/staff/orders/triage - paginates across all statuses', async () => {
    const res = await request(app).get('/api/v1/staff/orders/triage?page=2&limit=2').expect(200);
    expect(res.body.data.pagination).toMatchObject({ page: 2, limit: 2, total: 6, totalPages: 3 });
    expect(res.body.data.items.map((item: any) => item.id)).toEqual([orderAssignedId, orderAdvanceId]);
  });

  it('GET /api/v1/staff/orders/triage - filters by status', async () => {
    // 1. Filter status=ACCEPTED
    const acceptedRes = await request(app)
      .get('/api/v1/staff/orders/triage?status=ACCEPTED')
      .expect(200);

    expect(acceptedRes.body.data.pagination.total).toBe(1);
    expect(acceptedRes.body.data.items[0].id).toBe(orderNormalId);

    const assignedRes = await request(app)
      .get('/api/v1/staff/orders/triage?status=ASSIGNED')
      .expect(200);
    expect(assignedRes.body.data.pagination.total).toBe(1);
    expect(assignedRes.body.data.items[0].id).toBe(orderAssignedId);

    // 2. Filter status=RECEIVED
    const receivedRes = await request(app)
      .get('/api/v1/staff/orders/triage?status=RECEIVED')
      .expect(200);

    expect(receivedRes.body.data.pagination.total).toBe(3);
    const receivedIds = receivedRes.body.data.items.map((i: any) => i.id);
    expect(receivedIds).toContain(orderUrgentId);
    expect(receivedIds).toContain(orderAdvanceId);
    expect(receivedIds).toContain(orderCancelledTripId);
  });

  it('GET /api/v1/staff/orders/triage - filters by companyId', async () => {
    const res = await request(app)
      .get(`/api/v1/staff/orders/triage?companyId=${companyBId}`)
      .expect(200);

    expect(res.body.data.pagination.total).toBe(1);
    expect(res.body.data.items[0].id).toBe(orderAdvanceId);
    expect(res.body.data.items[0].companyId).toBe(companyBId);
  });

  it('GET /api/v1/staff/orders/triage - filters by vehicleNeeded', async () => {
    const res = await request(app)
      .get('/api/v1/staff/orders/triage?vehicleNeeded=BharatBenz')
      .expect(200);

    expect(res.body.data.pagination.total).toBe(1);
    expect(res.body.data.items[0].id).toBe(orderAdvanceId);
    expect(res.body.data.items[0].vehicleNeeded).toBe('BharatBenz 16T');
  });

  it('GET /api/v1/staff/orders/triage - filters by search term across code, contact, address, or company', async () => {
    // Search by contact name
    const contactRes = await request(app)
      .get('/api/v1/staff/orders/triage?search=Suresh')
      .expect(200);

    expect(contactRes.body.data.pagination.total).toBe(1);
    expect(contactRes.body.data.items[0].id).toBe(orderNormalId);

    // Search by order code
    const codeRes = await request(app)
      .get('/api/v1/staff/orders/triage?search=ORD-20261021-0003')
      .expect(200);

    expect(codeRes.body.data.pagination.total).toBe(1);
    expect(codeRes.body.data.items[0].id).toBe(orderAdvanceId);

    // Search by company name
    const companyRes = await request(app)
      .get('/api/v1/staff/orders/triage?search=Apex')
      .expect(200);

    expect(companyRes.body.data.pagination.total).toBe(1);
    expect(companyRes.body.data.items[0].id).toBe(orderAdvanceId);
  });

  it('GET /api/v1/staff/orders/triage - supports sort=asc for ascending creation time', async () => {
    const res = await request(app)
      .get('/api/v1/staff/orders/triage?sort=asc')
      .expect(200);

    const items = res.body.data.items;
    expect(items[0].id).toBe(orderUrgentId);
    expect(items[items.length - 1].id).toBe(orderCancelledStatusId);
  });

  it('GET /api/v1/staff/orders/triage - returns 400 VALIDATION_ERROR on invalid query parameters', async () => {
    // 1. page = 0
    const resPage = await request(app)
      .get('/api/v1/staff/orders/triage?page=0')
      .expect(400);

    expect(resPage.body.success).toBe(false);
    expect(resPage.body.error.code).toBe('VALIDATION_ERROR');

    // 2. limit = 150 (exceeds max 100)
    const resLimit = await request(app)
      .get('/api/v1/staff/orders/triage?limit=150')
      .expect(400);

    expect(resLimit.body.success).toBe(false);
    expect(resLimit.body.error.code).toBe('VALIDATION_ERROR');

    // 3. invalid companyId format
    const resCompany = await request(app)
      .get('/api/v1/staff/orders/triage?companyId=not-a-uuid')
      .expect(400);

    expect(resCompany.body.success).toBe(false);
    expect(resCompany.body.error.code).toBe('VALIDATION_ERROR');

    // 4. invalid date format
    const resDate = await request(app)
      .get('/api/v1/staff/orders/triage?date=not-a-date')
      .expect(400);

    expect(resDate.body.success).toBe(false);
    expect(resDate.body.error.code).toBe('VALIDATION_ERROR');

    // 5. invalid sort
    const resSort = await request(app)
      .get('/api/v1/staff/orders/triage?sort=random')
      .expect(400);

    expect(resSort.body.success).toBe(false);
    expect(resSort.body.error.code).toBe('VALIDATION_ERROR');

    // 6. unexpected query parameter rejected by .strict()
    const resStrict = await request(app)
      .get('/api/v1/staff/orders/triage?injectedParam=malicious')
      .expect(400);

    expect(resStrict.body.success).toBe(false);
    expect(resStrict.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('Order Detail Inspection & Driver Match Suggestions API Integration Tests (ADM-014 / US-034)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const companyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const orderId = 'd8205f2a-77e8-466d-9781-fb8f3f88fba2';
  const orderScheduledAt = new Date('2026-10-25T10:00:00.000Z');

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repo, undefined, (_req, _res, next) => next());
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    repo.seedCompany({
      id: companyId,
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactEmail: 'jane@acmefleet.com',
      contactPhone: '+919876543210',
      isActive: true,
    });
  });

  const seedStandardOrder = (status: OrderStatus = OrderStatus.RECEIVED) => {
    repo.seedOrder(
      new AdminOrderEntity({
        id: orderId,
        code: 'ORD-20261025-5678',
        status,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Cochin Shipyard, Kochi',
        pickupLatitude: 9.953,
        pickupLongitude: 76.289,
        dropAddress: 'KINFRA Park, Kalamassery',
        dropLatitude: 10.052,
        dropLongitude: 76.342,
        scheduledAt: orderScheduledAt,
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Mohan Lal',
        contactPhone: '+919447111222',
        notes: 'Priority industrial equipment',
        distanceKm: 18.2,
        etaMinutes: 34,
        amount: 2200.0,
        fareConfirmedAt: new Date('2026-10-25T08:00:00.000Z'),
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '7890',
        createdAt: new Date('2026-10-25T07:30:00.000Z'),
        updatedAt: new Date('2026-10-25T08:00:00.000Z'),
      })
    );
  };

  it('GET /api/v1/staff/orders/:id - 200 with complete order details + suggested matching active drivers', async () => {
    seedStandardOrder(OrderStatus.RECEIVED);

    repo.seedDriver({
      id: 'd1111111-0000-0000-0000-000000000001',
      driverCode: 'DRV-101',
      fullName: 'Biju Varghese',
      phone: '+919800011111',
      status: 'ACTIVE',
      vehicleType: 'Tata Ace (1.5T)',
      vehicleNumber: 'KL-07-AW-1001',
      vehicleModel: '2024 High Deck',
      zone: 'Ernakulam',
      locality: 'Vyttila',
      trips: [],
    });

    const res = await request(app)
      .get(`/api/v1/staff/orders/${orderId}`)
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data).toBeDefined();

    const { order, suggestedDrivers } = res.body.data;
    expect(order.id).toBe(orderId);
    expect(order.code).toBe('ORD-20261025-5678');
    expect(order.company).toEqual({
      id: companyId,
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactPhone: '+919876543210',
      contactEmail: 'jane@acmefleet.com',
    });
    expect(order.vehicleNeeded).toBe('Tata Ace (1.5T)');
    expect(order.automatic).toBe(false);
    expect(order.isElectric).toBe(false);
    expect(order.contactName).toBe('Mohan Lal');
    expect(order.contactPhone).toBe('+919447111222');
    expect(suggestedDrivers).toHaveLength(1);
    expect(suggestedDrivers[0].driverCode).toBe('DRV-101');
    expect(suggestedDrivers[0].fullName).toBe('Biju Varghese');
    expect(suggestedDrivers[0].activeTripsCount).toBe(0);
  });

  it('GET /api/v1/staff/orders/:id - excludes drivers with conflicting trips or unavailable date', async () => {
    seedStandardOrder(OrderStatus.RECEIVED);

    // Driver 1: Available & compatible
    repo.seedDriver({
      id: 'd1111111-0000-0000-0000-000000000001',
      driverCode: 'DRV-OK',
      fullName: 'Anoop Available',
      phone: '+919800011111',
      status: 'ACTIVE',
      vehicleType: 'Tata Ace',
      trips: [],
    });

    // Driver 2: Unavailable calendar date (matches order scheduled date 2026-10-25)
    repo.seedDriver({
      id: 'd1111111-0000-0000-0000-000000000002',
      driverCode: 'DRV-UNAVAIL',
      fullName: 'Unni Unavailable',
      phone: '+919800022222',
      status: 'ACTIVE',
      vehicleType: 'Tata Ace',
      unavailableDates: ['2026-10-25'],
    });

    // Driver 3: Conflicting trip at 11:00 UTC (1 hour difference -> within +/- 3h)
    repo.seedDriver({
      id: 'd1111111-0000-0000-0000-000000000003',
      driverCode: 'DRV-CONFLICT',
      fullName: 'Chandran Conflicted',
      phone: '+919800033333',
      status: 'ACTIVE',
      vehicleType: 'Tata Ace',
      trips: [
        { id: 'trip-c1', status: 'ASSIGNED', scheduledAt: new Date('2026-10-25T11:00:00.000Z') },
      ],
    });

    const res = await request(app)
      .get(`/api/v1/staff/orders/${orderId}`)
      .expect(200);

    const { suggestedDrivers } = res.body.data;
    expect(suggestedDrivers).toHaveLength(1);
    expect(suggestedDrivers[0].driverCode).toBe('DRV-OK');
  });

  it('GET /api/v1/staff/orders/:id - returns empty suggestions for terminal/cancelled/already assigned orders', async () => {
    // 1. Cancelled order
    seedStandardOrder(OrderStatus.CANCELLED);

    repo.seedDriver({
      id: 'd1111111-0000-0000-0000-000000000001',
      driverCode: 'DRV-101',
      fullName: 'Available Driver',
      phone: '+919800011111',
      status: 'ACTIVE',
      vehicleType: 'Tata Ace',
    });

    const resCancelled = await request(app)
      .get(`/api/v1/staff/orders/${orderId}`)
      .expect(200);

    expect(resCancelled.body.data.order.status).toBe(OrderStatus.CANCELLED);
    expect(resCancelled.body.data.suggestedDrivers).toEqual([]);

    // 2. Already assigned order
    const assignedOrderId = 'e931603b-88f9-477e-9892-0c9f4f990cb3';
    repo.seedOrder(
      new AdminOrderEntity({
        id: assignedOrderId,
        code: 'ORD-20261025-9999',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Port',
        pickupLatitude: 9.9,
        pickupLongitude: 76.2,
        dropAddress: 'City',
        dropLatitude: 10.0,
        dropLongitude: 76.3,
        scheduledAt: orderScheduledAt,
        vehicleNeeded: 'Tata Ace',
        automatic: false,
        isElectric: false,
        contactName: 'Contact',
        contactPhone: '+919447111222',
        notes: null,
        distanceKm: 10,
        etaMinutes: 20,
        amount: 1000,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '1111',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedDetailedTrip(assignedOrderId, {
      id: 't-assigned-1',
      code: 'TRP-ASSIGNED-1',
      status: 'ASSIGNED',
      driverId: 'd1111111-0000-0000-0000-000000000001',
      driverName: 'Assigned Driver',
      driverPhone: '+919800011111',
      scheduledAt: orderScheduledAt,
    });

    const resAssigned = await request(app)
      .get(`/api/v1/staff/orders/${assignedOrderId}`)
      .expect(200);

    expect(resAssigned.body.data.suggestedDrivers).toEqual([]);
    expect(resAssigned.body.data.order.trip?.status).toBe('ASSIGNED');
  });

  it('GET /api/v1/staff/orders/:id - returns 400 for invalid UUID param', async () => {
    const res = await request(app)
      .get('/api/v1/staff/orders/not-a-valid-uuid')
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toContain('Request path parameters validation failed');
  });

  it('GET /api/v1/staff/orders/:id - returns 404 for non-existent order UUID', async () => {
    const nonExistentId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .get(`/api/v1/staff/orders/${nonExistentId}`)
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toContain('Order not found');
  });

  it('GET /api/v1/staff/orders/:id and /triage - return dual-vehicle VEHICLE_CHANGE data, OTHER_WORKS, RETURN, B2C, and dual-matched drivers', async () => {
    const vcId = 'f1111111-1111-1111-1111-111111111111';
    const retId = 'f2222222-2222-2222-2222-222222222222';
    const owId = 'f3333333-3333-3333-3333-333333333333';
    const b2cId = 'f4444444-4444-4444-4444-444444444444';

    repo.seedOrder(
      new AdminOrderEntity({
        id: vcId,
        code: 'ORD-20261025-VC99',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        entityType: 'B2B',
        category: 'VEHICLE_CHANGE',
        pickupAddress: 'Edappally Showroom',
        pickupShortName: 'Edappally',
        pickupLatitude: 10.02,
        pickupLongitude: 76.31,
        dropAddress: 'Vyttila Hub',
        dropShortName: 'Vyttila',
        dropLatitude: 9.96,
        dropLongitude: 76.31,
        scheduledAt: orderScheduledAt,
        reportingAt: new Date('2026-10-25T09:45:00.000Z'),
        vehicleId: 'v-1',
        vehicle: {
          id: 'v-1',
          vehicleType: 'SUV_MUV',
          fuelType: 'DIESEL',
          transmission: 'AUTOMATIC',
          vehicleNumber: 'KL-07-VC-1001',
          makeAndModel: 'Toyota Fortuner',
        },
        secondaryVehicleId: 'v-2',
        secondaryVehicle: {
          id: 'v-2',
          vehicleType: 'SEDAN',
          fuelType: 'ELECTRIC',
          transmission: 'AUTOMATIC',
          vehicleNumber: 'KL-07-VC-2002',
          makeAndModel: 'Hyundai Ioniq 5',
        },
        vehicleNeeded: 'SUV_MUV',
        automatic: true,
        isElectric: false,
        contactName: 'Service Head',
        contactPhone: '+919447999001',
        contactEmail: 'service@acmefleet.com',
        additionalPhones: ['+919447999002'],
        notes: null,
        distanceKm: 12,
        etaMinutes: 25,
        amount: 1600,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '4321',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: retId,
        code: 'ORD-20261025-RET1',
        status: OrderStatus.HELD_FOR_CREDIT_APPROVAL,
        source: OrderSource.B2B_PORTAL,
        companyId,
        entityType: 'B2B',
        category: 'RETURN',
        yardRuleRequired: true,
        isCreditHeld: true,
        creditHeldReason: 'Over monthly revolving limit',
        pickupAddress: 'MG Road Customer',
        pickupLatitude: 9.97,
        pickupLongitude: 76.28,
        dropAddress: 'Kalamassery Yard',
        dropLatitude: 10.05,
        dropLongitude: 76.33,
        scheduledAt: orderScheduledAt,
        reportingAt: new Date('2026-10-25T09:45:00.000Z'),
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Yard Supervisor',
        contactPhone: '+919447888001',
        yardReceiverOtp: '7654',
        notes: null,
        distanceKm: 15,
        etaMinutes: 30,
        amount: 1100,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '7654',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: owId,
        code: 'ORD-20261025-OW01',
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        entityType: 'B2B',
        category: 'OTHER_WORKS',
        workType: 'Periodic Service',
        otpRequired: false,
        yardRuleRequired: false,
        customChecklistConfig: [{ id: 'c1', label: 'Job card signed', type: 'BOOLEAN', required: true }],
        pickupAddress: 'Company Garage',
        pickupLatitude: 9.98,
        pickupLongitude: 76.29,
        dropAddress: 'Authorized Service Center',
        dropLatitude: 10.01,
        dropLongitude: 76.32,
        scheduledAt: orderScheduledAt,
        vehicleNeeded: 'HATCHBACK_COMPACT',
        automatic: false,
        isElectric: false,
        contactName: 'Fleet Coordinator',
        contactPhone: '+919447777001',
        notes: null,
        distanceKm: 8,
        etaMinutes: 20,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: b2cId,
        code: 'ORD-20261025-B2C1',
        status: OrderStatus.RECEIVED,
        source: OrderSource.ADMIN_DIRECT,
        companyId: '00000000-0000-0000-0000-000000000000',
        entityType: 'B2C',
        category: 'B2C',
        b2cType: 'ROUND_TRIP',
        pickupAddress: 'Aluva Metro',
        pickupLatitude: 10.10,
        pickupLongitude: 76.35,
        dropAddress: 'Cochin Airport',
        dropLatitude: 10.15,
        dropLongitude: 76.40,
        scheduledAt: orderScheduledAt,
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        contactName: 'Anjali Menon',
        contactPhone: '+919847123456',
        b2cLinkOtp: '3344',
        notes: null,
        distanceKm: 11,
        etaMinutes: 22,
        amount: 950,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '3344',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedDriver({
      id: 'd-single',
      driverCode: 'DRV-SINGLE',
      fullName: 'Single SUV Driver',
      phone: '+919800055501',
      status: 'ACTIVE',
      vehicleType: 'SUV_MUV',
      vehicleTypes: ['SUV_MUV'],
    });
    repo.seedDriver({
      id: 'd-dual',
      driverCode: 'DRV-DUAL',
      fullName: 'Dual Qualified Driver',
      phone: '+919800055502',
      status: 'ACTIVE',
      vehicleType: 'SUV_MUV',
      vehicleTypes: ['SUV_MUV', 'SEDAN'],
    });

    const vcDetailRes = await request(app).get(`/api/v1/staff/orders/${vcId}`).expect(200);
    expect(vcDetailRes.body.data.order.category).toBe('VEHICLE_CHANGE');
    expect(vcDetailRes.body.data.order.secondaryVehicle?.vehicleNumber).toBe('KL-07-VC-2002');
    expect(vcDetailRes.body.data.suggestedDrivers.map((d: any) => d.driverCode)).toEqual(['DRV-DUAL']);

    const triageRes = await request(app).get('/api/v1/staff/orders/triage?limit=20').expect(200);
    const byId = new Map<string, any>(
      triageRes.body.data.items.map((item: any) => [item.id, item])
    );

    expect(byId.get(vcId).secondaryVehicle?.makeAndModel).toBe('Hyundai Ioniq 5');
    expect(byId.get(retId).yardReceiverOtp).toBe('7654');
    expect(byId.get(retId).isCreditHeld).toBe(true);
    expect(byId.get(owId).workType).toBe('Periodic Service');
    expect(byId.get(owId).otpRequired).toBe(false);
    expect(byId.get(owId).customChecklistConfig).toHaveLength(1);
    expect(byId.get(b2cId).entityType).toBe('B2C');
    expect(byId.get(b2cId).b2cType).toBe('ROUND_TRIP');
    expect(byId.get(b2cId).b2cLinkOtp).toBe('3344');
  });
});

describe('Order Acceptance & Fare Confirmation API Integration Tests (ADM-015 / US-035)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const companyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const receivedOrderId = 'a1111111-2222-3333-4444-555555555555';
  const acceptedOrderId = 'b1111111-2222-3333-4444-555555555555';
  const cancelledOrderId = 'c1111111-2222-3333-4444-555555555555';

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repo, undefined, (_req, _res, next) => next());
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    repo.seedCompany({
      id: companyId,
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactEmail: 'jane@acmefleet.com',
      contactPhone: '+919876543210',
      isActive: true,
    });

    repo.seedOrder(
      new AdminOrderEntity({
        id: receivedOrderId,
        code: 'ORD-20261025-1001',
        status: OrderStatus.RECEIVED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: acceptedOrderId,
        code: 'ORD-20261025-1002',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: 2500.0,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '1234',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: cancelledOrderId,
        code: 'ORD-20261025-1003',
        status: OrderStatus.CANCELLED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );
  });

  it('POST /api/v1/staff/orders/:id/accept - returns 200 with ACCEPTED status, OTP, and fare details (happy path)', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/accept`)
      .send({
        amount: 3200.5,
        note: 'Special corporate agreed rate',
      })
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data).toBeDefined();

    const data = res.body.data;
    expect(data.id).toBe(receivedOrderId);
    expect(data.code).toBe('ORD-20261025-1001');
    expect(data.status).toBe('ACCEPTED');
    expect(data.amount).toBe(3200.5);
    expect(data.deliveryOtp).toMatch(/^\d{6}$/);
    expect(data.fareConfirmedAt).toBeDefined();
    expect(data.fareAdjustmentNote).toBe('Special corporate agreed rate');
  });

  it('POST /api/v1/staff/orders/:id/accept - returns 400 when amount is missing and no active price chart matches', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/accept`)
      .send({
        note: 'Missing amount',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('No active client price chart matched');
  });

  it('GET /api/v1/staff/orders/:id/estimate - returns client estimate and driver payout preview with 8 PM IST rule', async () => {
    repo.seedClientPriceChart({
      id: 'chart-global',
      name: 'Global Standard',
      companyId: null,
      pricingMode: 'EXCESS_KM',
      bands: [
        { minDistanceKm: 0, maxDistanceKm: 10, baseFare: 250, ratePerKm: 25 },
        { minDistanceKm: 10, maxDistanceKm: null, baseFare: 250, ratePerKm: 20 },
      ],
    });
    const driverId = 'f1111111-1111-4111-8111-111111111111';
    repo.seedDriver({
      id: driverId,
      driverCode: 'DRV-900',
      fullName: 'Ramu',
      phone: '+919999900001',
      status: 'ACTIVE',
      driverType: 'COMMISSION',
    });
    repo.seedDriverPayoutChart({
      id: 'dchart-1',
      name: 'Driver Per-Km',
      bands: [
        { minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
        { minDistanceKm: 10, maxDistanceKm: null, standardRate: 350, afterEightRate: 450 },
      ],
    });

    const res = await request(app)
      .get(`/api/v1/staff/orders/${receivedOrderId}/estimate`)
      .query({ driverId })
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.hasEstimate).toBe(true);
    expect(res.body.data.clientEstimate.estimatedFare).toBe(350);
    expect(res.body.data.driverPayoutEstimate.driverName).toBe('Ramu');
    expect(res.body.data.driverPayoutEstimate.timeBandLabel).toBe('STANDARD');
    expect(res.body.data.driverPayoutEstimate.estimatedPayout).toBe(350);
  });

  it('POST /api/v1/staff/orders/:id/accept - auto-applies active client chart when amount is omitted', async () => {
    repo.seedClientPriceChart({
      id: 'chart-global',
      name: 'Global Standard',
      companyId: null,
      pricingMode: 'EXCESS_KM',
      bands: [{ minDistanceKm: 0, maxDistanceKm: null, baseFare: 250, ratePerKm: 20 }],
    });

    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/accept`)
      .send({})
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.status).toBe('ACCEPTED');
    expect(res.body.data.amount).toBe(550);
  });

  it('POST /api/v1/staff/orders/:id/accept - returns 400 validation error when amount is below 100', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/accept`)
      .send({
        amount: 99.99,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/accept - returns 400 validation error when amount exceeds 1,000,000', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/accept`)
      .send({
        amount: 1000000.01,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/accept - returns 400 validation error on unexpected extra fields (strict schema)', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/accept`)
      .send({
        amount: 2500.0,
        extraUnexpectedKey: 'not_allowed',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/accept - returns 400 when order is already accepted', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${acceptedOrderId}/accept`)
      .send({
        amount: 2500.0,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Order is already accepted');
  });

  it('POST /api/v1/staff/orders/:id/accept - returns 400 when order is cancelled or in invalid status', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${cancelledOrderId}/accept`)
      .send({
        amount: 2500.0,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Order cannot be accepted in its current state');
  });

  it('POST /api/v1/staff/orders/:id/accept - returns 400 when id param is not a valid UUID', async () => {
    const res = await request(app)
      .post('/api/v1/staff/orders/not-a-valid-uuid/accept')
      .send({
        amount: 2500.0,
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/accept - returns 404 when order UUID does not exist', async () => {
    const nonExistentId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .post(`/api/v1/staff/orders/${nonExistentId}/accept`)
      .send({
        amount: 2500.0,
      })
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toContain('Order not found');
  });
});

describe('Order Rejection with Mandatory Reason & Brevo Dispatch API Integration Tests (ADM-016 / US-036)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let mockEmailService: IEmailService;
  let app: ReturnType<typeof createApp>;

  const companyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const receivedOrderId = 'e1111111-1111-1111-1111-111111111111';
  const acceptedOrderId = 'e2222222-2222-2222-2222-222222222222';
  const cancelledOrderId = 'e3333333-3333-3333-3333-333333333333';
  const rejectedOrderId = 'e4444444-4444-4444-4444-444444444444';
  const dispatchedOrderId = 'e5555555-5555-5555-5555-555555555555';

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    mockEmailService = {
      sendEmail: vi.fn().mockResolvedValue({ success: true, messageId: 'msg-1' }),
      sendCompanyWelcomeEmail: vi.fn().mockResolvedValue({ success: true }),
      sendCompanyPasswordResetEmail: vi.fn().mockResolvedValue({ success: true }),
      sendOrderRejectionEmail: vi.fn().mockResolvedValue({ success: true, messageId: 'brevo-msg-999' }),
    };

    const adminOrdersModule = createAdminOrdersModule(repo, mockEmailService, (_req, _res, next) => next());
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    repo.seedCompany({
      id: companyId,
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactEmail: 'jane@acmefleet.com',
      contactPhone: '+919876543210',
      isActive: true,
    });

    repo.seedOrder(
      new AdminOrderEntity({
        id: receivedOrderId,
        code: 'ORD-20261025-2001',
        status: OrderStatus.RECEIVED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: acceptedOrderId,
        code: 'ORD-20261025-2002',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: 2500.0,
        fareConfirmedAt: new Date(),
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '1234',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: cancelledOrderId,
        code: 'ORD-20261025-2003',
        status: OrderStatus.CANCELLED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: rejectedOrderId,
        code: 'ORD-20261025-2004',
        status: OrderStatus.REJECTED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        rejectionReason: 'Already rejected earlier',
        rejectionNotedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: dispatchedOrderId,
        code: 'ORD-20261025-2005',
        status: OrderStatus.RECEIVED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );
    repo.assignTrip(dispatchedOrderId, 'ASSIGNED');
  });

  it('POST /api/v1/staff/orders/:id/reject - returns 200 with REJECTED status, reason, and emailDispatched=true (happy path)', async () => {
    const reason = 'Vehicle type unavailable in required district for scheduled window';
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/reject`)
      .send({ reason })
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data).toBeDefined();

    const data = res.body.data;
    expect(data.id).toBe(receivedOrderId);
    expect(data.code).toBe('ORD-20261025-2001');
    expect(data.status).toBe('REJECTED');
    expect(data.rejectionReason).toBe(reason);
    expect(data.rejectionNotedAt).toBeDefined();
    expect(data.emailDispatched).toBe(true);

    expect(mockEmailService.sendOrderRejectionEmail).toHaveBeenCalledTimes(1);
    expect(mockEmailService.sendOrderRejectionEmail).toHaveBeenCalledWith({
      toEmail: 'jane@acmefleet.com',
      toName: 'Jane Doe',
      companyName: 'Acme Fleet Solutions',
      orderCode: 'ORD-20261025-2001',
      rejectionReason: reason,
    });
  });

  it('POST /api/v1/staff/orders/:id/reject - returns 400 validation error when reason is missing', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/reject`)
      .send({})
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details).toBeDefined();
  });

  it('POST /api/v1/staff/orders/:id/reject - returns 400 validation error when reason is shorter than 10 characters', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/reject`)
      .send({ reason: 'Too short' })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/reject - accepts letters, numbers, and single spaces in the reason', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/reject`)
      .send({ reason: 'Vehicle 24 unavailable in Zone 7' })
      .expect(200);

    expect(res.body.data.rejectionReason).toBe('Vehicle 24 unavailable in Zone 7');
  });

  it.each([
    'Vehicle@24 unavailable',
    'Vehicle  24 unavailable',
    ' Vehicle 24 unavailable',
    'Vehicle 24 unavailable ',
  ])('POST /api/v1/staff/orders/:id/reject - rejects invalid reason format: %s', async (reason) => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/reject`)
      .send({ reason })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/reject - returns 400 validation error on unexpected extra fields (strict schema)', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/reject`)
      .send({
        reason: 'Valid rejection reason here that meets min length',
        unknownField: 'disallowed',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/reject - returns 400 when order is already rejected', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${rejectedOrderId}/reject`)
      .send({ reason: 'Another rejection attempt with valid length' })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Order is already rejected');
  });

  it('POST /api/v1/staff/orders/:id/reject - returns 400 when order is already accepted', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${acceptedOrderId}/reject`)
      .send({ reason: 'Attempting to reject an accepted order' })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain(
      'Accepted or dispatched orders cannot be rejected; cancel the order instead'
    );
  });

  it('POST /api/v1/staff/orders/:id/reject - returns 400 when order has an active trip', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${dispatchedOrderId}/reject`)
      .send({ reason: 'Attempting to reject order with active trip' })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain(
      'Accepted or dispatched orders cannot be rejected; cancel the order instead'
    );
  });

  it('POST /api/v1/staff/orders/:id/reject - returns 400 when order is in cancelled state', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${cancelledOrderId}/reject`)
      .send({ reason: 'Attempting to reject cancelled order' })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Order cannot be rejected in its current state');
  });

  it('POST /api/v1/staff/orders/:id/reject - returns 400 when id param is not a valid UUID', async () => {
    const res = await request(app)
      .post('/api/v1/staff/orders/not-a-valid-uuid/reject')
      .send({ reason: 'Rejection reason that is long enough' })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/reject - returns 404 when order UUID does not exist', async () => {
    const nonExistentId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .post(`/api/v1/staff/orders/${nonExistentId}/reject`)
      .send({ reason: 'Non existent order rejection reason' })
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toContain('Order not found');
  });
});

describe('Pre-Settlement Commercial Fare Adjustment API Integration Tests (ADM-017 / US-039)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const companyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const acceptedOrderId = 'e1111111-2222-3333-4444-555555555555';
  const receivedOrderId = 'e2222222-2222-3333-4444-555555555555';
  const cancelledOrderId = 'e3333333-2222-3333-4444-555555555555';
  const rejectedOrderId = 'e4444444-2222-3333-4444-555555555555';
  const draftOrderId = 'e5555555-2222-3333-4444-555555555555';

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repo, undefined, (_req, _res, next) => next());
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    repo.seedCompany({
      id: companyId,
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactEmail: 'jane@acmefleet.com',
      contactPhone: '+919876543210',
      isActive: true,
    });

    repo.seedOrder(
      new AdminOrderEntity({
        id: acceptedOrderId,
        code: 'ORD-20261025-3001',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: 2500.0,
        fareConfirmedAt: new Date('2026-10-20T05:00:00.000Z'),
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '1234',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: receivedOrderId,
        code: 'ORD-20261025-3002',
        status: OrderStatus.RECEIVED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: cancelledOrderId,
        code: 'ORD-20261025-3003',
        status: OrderStatus.CANCELLED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: rejectedOrderId,
        code: 'ORD-20261025-3004',
        status: OrderStatus.REJECTED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: draftOrderId,
        code: 'ORD-20261025-3005',
        status: OrderStatus.DRAFT,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 200 OK with adjusted fare and audit note (happy path)', async () => {
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${acceptedOrderId}/fare`)
      .send({
        amount: 3200,
        reason: 'Highway toll detour approved by client',
      })
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(res.body.data.id).toBe(acceptedOrderId);
    expect(res.body.data.code).toBe('ORD-20261025-3001');
    expect(res.body.data.status).toBe(OrderStatus.ACCEPTED);
    expect(res.body.data.amount).toBe(3200);
    expect(res.body.data.previousAmount).toBe(2500);
    expect(res.body.data.fareConfirmedAt).toBeDefined();
    expect(res.body.data.fareAdjustmentNote).toContain('Fare adjusted from ₹2500 to ₹3200. Reason: Highway toll detour approved by client');
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 400 validation error when amount is missing', async () => {
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${acceptedOrderId}/fare`)
      .send({
        reason: 'Missing amount field in payload',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(res.body.error.details)).toContain('amount');
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 400 validation error when amount < 100', async () => {
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${acceptedOrderId}/fare`)
      .send({
        amount: 99.99,
        reason: 'Fare below minimum allowable boundary',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(res.body.error.details)).toContain('amount must be at least 100.00');
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 400 validation error when amount > 1,000,000', async () => {
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${acceptedOrderId}/fare`)
      .send({
        amount: 1000000.01,
        reason: 'Fare above maximum allowable boundary',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(res.body.error.details)).toContain('amount must not exceed 1,000,000.00');
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 400 validation error when reason is shorter than 10 characters', async () => {
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${acceptedOrderId}/fare`)
      .send({
        amount: 2800,
        reason: 'Short',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(JSON.stringify(res.body.error.details)).toContain('reason must be at least 10 characters');
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 400 validation error when unknown fields are included (.strict())', async () => {
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${acceptedOrderId}/fare`)
      .send({
        amount: 2800,
        reason: 'Valid adjustment reason exceeding min length',
        unknownProperty: 'illegal injection',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 400 when order is in RECEIVED status', async () => {
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${receivedOrderId}/fare`)
      .send({
        amount: 3000,
        reason: 'Attempting to adjust fare on unaccepted order',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Received orders must be accepted before adjusting fare; use accept endpoint instead');
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 400 when order is in DRAFT status', async () => {
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${draftOrderId}/fare`)
      .send({
        amount: 3000,
        reason: 'Attempting to adjust fare on draft order',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Draft orders do not have an accepted commercial fare');
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 400 when order is in CANCELLED status', async () => {
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${cancelledOrderId}/fare`)
      .send({
        amount: 3000,
        reason: 'Attempting to adjust fare on cancelled order',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Cancelled or rejected orders cannot have their fare adjusted');
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 400 when order is in REJECTED status', async () => {
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${rejectedOrderId}/fare`)
      .send({
        amount: 3000,
        reason: 'Attempting to adjust fare on rejected order',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Cancelled or rejected orders cannot have their fare adjusted');
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 400 when id param is not a valid UUID', async () => {
    const res = await request(app)
      .patch('/api/v1/staff/orders/not-a-valid-uuid/fare')
      .send({
        amount: 3000,
        reason: 'Adjustment reason exceeding min length',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('PATCH /api/v1/staff/orders/:id/fare - returns 404 when order UUID does not exist', async () => {
    const nonExistentId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${nonExistentId}/fare`)
      .send({
        amount: 3000,
        reason: 'Adjustment reason exceeding min length',
      })
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toContain('Order not found');
  });
});

describe('Direct Driver Assignment & Atomic Trip Initialization API Integration Tests (ADM-018 / US-041)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const companyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const acceptedOrderId = 'f1111111-2222-3333-4444-555555555555';
  const receivedOrderId = 'f2222222-2222-3333-4444-555555555555';
  const cancelledOrderId = 'f3333333-2222-3333-4444-555555555555';
  const activeDriverId = 'f4444444-2222-3333-4444-555555555555';
  const conflictingDriverId = 'f5555555-2222-3333-4444-555555555555';
  const unavailableDriverId = 'f6666666-2222-3333-4444-555555555555';

  const pickupRegionId = 'f7777777-2222-3333-4444-555555555555';
  const outsideRegionDriverId = 'f8888888-2222-3333-4444-555555555555';

  const defaultScheduledAt = new Date('2026-10-25T10:00:00.000Z');

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repo, undefined, (_req, _res, next) => next());
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    repo.seedCompany({
      id: companyId,
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactEmail: 'jane@acmefleet.com',
      contactPhone: '+919876543210',
      isActive: true,
    });

    repo.seedOrder(
      new AdminOrderEntity({
        id: acceptedOrderId,
        code: 'ORD-20261025-4001',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupRegionId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: defaultScheduledAt,
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: 'Priority dispatch',
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: 2500.0,
        fareConfirmedAt: new Date('2026-10-20T05:00:00.000Z'),
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '7890',
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: receivedOrderId,
        code: 'ORD-20261025-4002',
        status: OrderStatus.RECEIVED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: defaultScheduledAt,
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: cancelledOrderId,
        code: 'ORD-20261025-4003',
        status: OrderStatus.CANCELLED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId,
        pickupAddress: 'Willingdon Island Wharf 2, Kochi',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Kalamassery Industrial Estate, Kochi',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: defaultScheduledAt,
        vehicleNeeded: 'Tata Ace (1.5T)',
        automatic: false,
        isElectric: false,
        contactName: 'Suresh Port Agent',
        contactPhone: '+919447123456',
        notes: null,
        distanceKm: 15.0,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      })
    );

    repo.seedDriver({
      id: activeDriverId,
      regionIds: [pickupRegionId],
      driverCode: 'DRV-4001',
      fullName: 'Aravind Menon',
      phone: '+919876543220',
      vehicleNumber: 'KL-07-EF-1234',
      vehicleType: 'Tata Ace (1.5T)',
      status: 'ACTIVE',
      unavailableDates: [],
      trips: [],
    });

    repo.seedDriver({
      id: conflictingDriverId,
      regionIds: [pickupRegionId],
      driverCode: 'DRV-4002',
      fullName: 'Biju George',
      phone: '+919876543221',
      vehicleNumber: 'KL-07-EF-5678',
      vehicleType: 'Tata Ace (1.5T)',
      status: 'ACTIVE',
      unavailableDates: [],
      trips: [
        {
          id: 'existing-trip-1',
          status: 'ASSIGNED',
          scheduledAt: new Date('2026-10-25T11:00:00.000Z'),
        },
      ],
    });

    repo.seedDriver({
      id: unavailableDriverId,
      regionIds: [pickupRegionId],
      driverCode: 'DRV-4003',
      fullName: 'Gopal Krishna',
      phone: '+919876543222',
      vehicleNumber: 'KL-07-EF-9999',
      vehicleType: 'Tata Ace (1.5T)',
      status: 'ACTIVE',
      unavailableDates: [new Date('2026-10-25T00:00:00.000Z')],
      trips: [],
    });
  });

  it('lets a Super Admin assign a driver and initialize a trip through the authenticated dispatch route', async () => {
    const authenticatedApp = createApp({ customAdminOrdersModule: createAdminOrdersModule(repo) });
    repo.seedDriver({
      id: outsideRegionDriverId,
      driverCode: 'DRV-4004',
      fullName: 'Driver Outside Region',
      phone: '+919876543223',
      status: 'ACTIVE',
      regionIds: [],
    });

    const tokenFor = (role: 'SUPER_ADMIN' | 'HR') =>
      jwt.sign({ sub: companyId, role, regionIds: [] }, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
    const dispatch = (role: 'SUPER_ADMIN' | 'HR', driverId = activeDriverId) =>
      request(authenticatedApp)
        .post(`/api/v1/staff/orders/${acceptedOrderId}/dispatch`)
        .set('Authorization', `Bearer ${tokenFor(role)}`)
        .send({ driverId });

    const findMatchingDrivers = vi.spyOn(repo, 'findMatchingDriversForOrder');
    const details = await request(authenticatedApp)
      .get(`/api/v1/staff/orders/${acceptedOrderId}`)
      .set('Authorization', `Bearer ${tokenFor('SUPER_ADMIN')}`)
      .expect(200);
    expect(details.body.data.order.pickupRegionId).toBe(pickupRegionId);
    expect(findMatchingDrivers).toHaveBeenCalledWith(expect.objectContaining({ regionIds: [pickupRegionId] }));
    await dispatch('HR').expect(403);
    const wrongRegion = await dispatch('SUPER_ADMIN', outsideRegionDriverId).expect(400);
    expect(wrongRegion.body.error.message).toBe('The driver is not assigned to the trip pickup region.');
    const res = await dispatch('SUPER_ADMIN').expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data).toBeDefined();

    const { orderId, orderCode, orderStatus, trip } = res.body.data;
    expect(orderId).toBe(acceptedOrderId);
    expect(orderCode).toBe('ORD-20261025-4001');
    expect(orderStatus).toBe('ASSIGNED');

    expect(trip.id).toBeDefined();
    expect(trip.code).toMatch(/^TRP-\d{8}-\d{4}$/);
    expect(trip.status).toBe('ASSIGNED');
    expect(trip.driverId).toBe(activeDriverId);
    expect(trip.driverName).toBe('Aravind Menon');
    expect(trip.driverPhone).toBe('+919876543220');
    expect(trip.vehicleNumber).toBe('KL-07-EF-1234');
    expect(trip.scheduledAt).toBe(defaultScheduledAt.toISOString());
    expect(trip.dropOtp).toBe('007890');
    expect(trip.dropOtp).toMatch(/^\d{6}$/);
  });

  it('POST /api/v1/staff/orders/:id/dispatch - supports explicit scheduledAt override', async () => {
    const newScheduledAt = '2026-10-26T15:00:00.000Z';
    const res = await request(app)
      .post(`/api/v1/staff/orders/${acceptedOrderId}/dispatch`)
      .send({
        driverId: activeDriverId,
        scheduledAt: newScheduledAt,
      })
      .expect(201);

    expect(res.body.status).toBe('success');
    expect(res.body.data.trip.scheduledAt).toBe(new Date(newScheduledAt).toISOString());
  });

  it('POST /api/v1/staff/orders/:id/dispatch - returns 400 when driverId is missing', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${acceptedOrderId}/dispatch`)
      .send({})
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/dispatch - returns 400 when driverId is not a valid UUID', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${acceptedOrderId}/dispatch`)
      .send({ driverId: 'invalid-uuid-123' })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/dispatch - returns 400 on unexpected/unknown properties (.strict())', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${acceptedOrderId}/dispatch`)
      .send({
        driverId: activeDriverId,
        unrecognizedParam: 'malicious-data',
      })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/dispatch - returns 400 when order is in RECEIVED status', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${receivedOrderId}/dispatch`)
      .send({ driverId: activeDriverId })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Order must be accepted before dispatching; accept order first');
  });

  it('POST /api/v1/staff/orders/:id/dispatch - returns 400 when order is in CANCELLED status', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${cancelledOrderId}/dispatch`)
      .send({ driverId: activeDriverId })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Order cannot be dispatched in its current state');
  });

  it('POST /api/v1/staff/orders/:id/dispatch - returns 400 when driver is marked unavailable on scheduled date', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${acceptedOrderId}/dispatch`)
      .send({ driverId: unavailableDriverId })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Driver is marked unavailable on the scheduled date');
  });

  it('POST /api/v1/staff/orders/:id/dispatch - returns 400 when driver has a conflicting trip within 3 hours', async () => {
    const res = await request(app)
      .post(`/api/v1/staff/orders/${acceptedOrderId}/dispatch`)
      .send({ driverId: conflictingDriverId })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('BAD_REQUEST');
    expect(res.body.error.message).toContain('Driver has a trip commitment with a late or unknown pickup arrival; confirm the dispatch override');
  });

  it('POST /api/v1/staff/orders/:id/dispatch - returns 400 when order id param is not a valid UUID', async () => {
    const res = await request(app)
      .post('/api/v1/staff/orders/not-a-valid-uuid/dispatch')
      .send({ driverId: activeDriverId })
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/staff/orders/:id/dispatch - returns 404 when order does not exist', async () => {
    const nonExistentId = '00000000-0000-0000-0000-000000000000';
    const res = await request(app)
      .post(`/api/v1/staff/orders/${nonExistentId}/dispatch`)
      .send({ driverId: activeDriverId })
      .expect(404);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('NOT_FOUND');
    expect(res.body.error.message).toContain('Order not found');
  });

  it('GET /api/v1/staff/orders/candidate-drivers - returns sorted drivers without leave drivers and rejects unknown params', async () => {
    const res = await request(app)
      .get('/api/v1/staff/orders/candidate-drivers?scheduledAt=2026-10-25T10:00:00.000Z')
      .expect(200);

    expect(res.body.status).toBe('success');
    expect(Array.isArray(res.body.data.drivers)).toBe(true);
    const drivers = res.body.data.drivers as Array<{ id: string; availabilityStatus: string }>;
    expect(drivers.some((d) => d.id === unavailableDriverId)).toBe(false);
    expect(drivers[0].id).toBe(activeDriverId);
    expect(drivers[0].availabilityStatus).toBe('AVAILABLE');
    const busy = drivers.find((d) => d.id === conflictingDriverId);
    expect(busy?.availabilityStatus).toBe('BUSY');

    await request(app)
      .get('/api/v1/staff/orders/candidate-drivers?unknownParam=1')
      .expect(400);
  });
});


