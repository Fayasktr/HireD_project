/**
 * ==============================================================================
 * Integration Tests: Company Orders Self-Service Booking (CMP-004 / US-031)
 * File: backend/tests/integration/company-orders.routes.test.ts
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createCompanyTripRequestsModule } from '../../src/modules/company-trip-requests/index.js';
import { InMemoryCompanyTripRequestsRepository } from '../helpers/in-memory-company-trip-requests.repository.js';
import { CompanyTokenService } from '../../src/modules/company-auth/services/company-token.service.js';

describe('Company Orders API Routes Integration Tests (CMP-004 / US-031)', () => {
  const orderRepo = new InMemoryCompanyTripRequestsRepository();
  const companyTripRequestsModule = createCompanyTripRequestsModule(orderRepo);
  const app = createApp({ customCompanyTripRequestsModule: companyTripRequestsModule });
  const tokenService = new CompanyTokenService();

  const companyId = '7b48ef72-3e2a-4df9-a796-0efb7941b2e1';
  let companyToken: string;

  const getFutureSchedule = (daysAhead = 2) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const date = d.toISOString().split('T')[0];
    return { date, time: '10:30' };
  };

  beforeEach(async () => {
    companyToken = await tokenService.issueAccessToken(companyId, 'Apex Logistics');
  });

  const getValidBookingPayload = () => {
    const schedule = getFutureSchedule();
    return {
      tripType: 'POINT_TO_POINT',
      pickupAddress: 'Plot 42, KINFRA Hi-Tech Park, Kalamassery, Kochi',
      pickupLatitude: 10.0543,
      pickupLongitude: 76.3541,
      dropAddress: 'Apex Distribution Center, Willingdon Island, Kochi',
      dropLatitude: 9.9482,
      dropLongitude: 76.2734,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'Tata Ace (1.5T)',
      automatic: false,
      isElectric: false,
      contactName: 'Rajesh Kumar',
      contactPhone: '+919876543210',
      note: 'Pharmaceutical consignment. Fragile handling.',
    };
  };

  it('rejects POST /api/v1/company/orders with 401 when Bearer token is missing', async () => {
    const res = await request(app)
      .post('/api/v1/company/orders')
      .send(getValidBookingPayload())
      .expect(401);

    expect(res.body.success).toBe(false);
  });

  it('POST /api/v1/company/orders - successfully creates order, calculates distance/ETA, and returns 201', async () => {
    const payload = getValidBookingPayload();
    const res = await request(app)
      .post('/api/v1/company/orders')
      .set('Authorization', `Bearer ${companyToken}`)
      .send(payload)
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.statusCode).toBe(201);

    const order = res.body.data.order;
    expect(order).toBeDefined();
    expect(order.id).toBeDefined();
    expect(order.code).toMatch(/^ORD-\d{6}-\d{4}$/);
    expect(order.status).toBe('RECEIVED');
    expect(order.source).toBe('B2B_PORTAL');
    expect(order.companyId).toBe(companyId);
    expect(order.pickupAddress).toBe(payload.pickupAddress);
    expect(order.dropAddress).toBe(payload.dropAddress);
    expect(order.distanceKm).toBeGreaterThan(10);
    expect(order.etaMinutes).toBeGreaterThan(15);
  });

  it('POST /api/v1/company/trip-requests - alias endpoint functions identically to /orders', async () => {
    const payload = getValidBookingPayload();
    const res = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${companyToken}`)
      .send(payload)
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.order.code).toMatch(/^ORD-\d{6}-\d{4}$/);
  });

  it('POST /api/v1/company/orders - rejects invalid latitude with 400 VALIDATION_ERROR', async () => {
    const payload = {
      ...getValidBookingPayload(),
      pickupLatitude: 150.0, // Invalid: exceeds 90
    };

    const res = await request(app)
      .post('/api/v1/company/orders')
      .set('Authorization', `Bearer ${companyToken}`)
      .send(payload)
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('POST /api/v1/company/orders - rejects past scheduling date with 400 VALIDATION_ERROR', async () => {
    const payload = {
      ...getValidBookingPayload(),
      date: '2020-01-01', // Past date
    };

    const res = await request(app)
      .post('/api/v1/company/orders')
      .set('Authorization', `Bearer ${companyToken}`)
      .send(payload)
      .expect(400);

    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  describe('CMP-005 (US-037): View Own Orders Roster with Status Filtering & Search', () => {
    const foreignCompanyId = '8c59fa83-4f3b-5ea0-b807-1fac8052c3f2';
    let foreignToken: string;

    beforeEach(async () => {
      foreignToken = await tokenService.issueAccessToken(foreignCompanyId, 'Foreign Partner Ltd');

      // Create an order for foreign company
      await request(app)
        .post('/api/v1/company/orders')
        .set('Authorization', `Bearer ${foreignToken}`)
        .send({
          ...getValidBookingPayload(),
          pickupAddress: 'Confidential Foreign Warehouse, Aluva',
        });
    });

    it('GET /api/v1/company/orders - retrieves only own company orders with pagination', async () => {
      const res = await request(app)
        .get('/api/v1/company/orders')
        .set('Authorization', `Bearer ${companyToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.orders).toBeDefined();
      expect(Array.isArray(res.body.data.orders)).toBe(true);
      expect(res.body.data.pagination).toBeDefined();
      expect(res.body.data.pagination.page).toBe(1);

      // Verify strict zero-trust tenant boundary: no foreign company order is ever present
      for (const order of res.body.data.orders) {
        expect(order.companyId).toBe(companyId);
        expect(order.companyId).not.toBe(foreignCompanyId);
      }
    });

    it('GET /api/v1/company/orders?status=RECEIVED - filters orders by status', async () => {
      const res = await request(app)
        .get('/api/v1/company/orders?status=RECEIVED')
        .set('Authorization', `Bearer ${companyToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      for (const order of res.body.data.orders) {
        expect(order.status).toBe('RECEIVED');
      }
    });

    it('GET /api/v1/company/orders?search=KINFRA - searches by address term', async () => {
      const res = await request(app)
        .get('/api/v1/company/orders?search=KINFRA')
        .set('Authorization', `Bearer ${companyToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      for (const order of res.body.data.orders) {
        const matches =
          order.pickupAddress.includes('KINFRA') ||
          order.dropAddress.includes('KINFRA') ||
          order.code.includes('KINFRA');
        expect(matches).toBe(true);
      }
    });

    it('GET /api/v1/company/orders - rejects invalid status with 400 VALIDATION_ERROR', async () => {
      const res = await request(app)
        .get('/api/v1/company/orders?status=NON_EXISTENT_STATUS')
        .set('Authorization', `Bearer ${companyToken}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Order Live Tracking Stepper & Telemetry (CMP-006 / US-048)', () => {
    let testOrderId: string;
    let foreignOrderId: string;
    const foreignCompanyId = '8c59ef73-4f3b-5ea0-b807-1fac8052c3f2';

    beforeEach(async () => {
      const ownOrder = await orderRepo.create({
        code: 'ORD-261020-0010',
        companyId,
        status: 'RECEIVED' as any,
        source: 'DIRECT_COMPANY' as any,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Plot 42, KINFRA Hi-Tech Park, Kalamassery',
        pickupLatitude: 10.0543,
        pickupLongitude: 76.3541,
        dropAddress: 'Apex Distribution Center, Willingdon Island',
        dropLatitude: 9.9482,
        dropLongitude: 76.2734,
        distanceKm: 18.5,
        etaMinutes: 45,
      });
      testOrderId = ownOrder.id;

      const foreignOrder = await orderRepo.create({
        code: 'ORD-261020-0099',
        companyId: foreignCompanyId,
        status: 'RECEIVED' as any,
        source: 'DIRECT_COMPANY' as any,
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Secret Facility',
        dropAddress: 'Classified Dock',
      });
      foreignOrderId = foreignOrder.id;
    });

    it('rejects GET /api/v1/company/orders/:id/track with 401 when token missing', async () => {
      const res = await request(app)
        .get(`/api/v1/company/orders/${testOrderId}/track`)
        .expect(401);

      expect(res.body.success).toBe(false);
    });

    it('enforces IDOR protection: returns 404 when tracking another company order', async () => {
      const res = await request(app)
        .get(`/api/v1/company/orders/${foreignOrderId}/track`)
        .set('Authorization', `Bearer ${companyToken}`)
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('returns 4-step tracking stepper for initial RECEIVED order without assigned driver', async () => {
      const res = await request(app)
        .get(`/api/v1/company/orders/${testOrderId}/track`)
        .set('Authorization', `Bearer ${companyToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      const tracking = res.body.data.tracking;
      expect(tracking).toBeDefined();
      expect(tracking.orderId).toBe(testOrderId);
      expect(tracking.orderCode).toBe('ORD-261020-0010');
      expect(tracking.currentStep).toBe('ORDER_PLACED');

      expect(tracking.steps).toHaveLength(4);
      expect(tracking.steps[0]).toMatchObject({
        name: 'ORDER_PLACED',
        completed: true,
      });
      expect(tracking.steps[1]).toMatchObject({
        name: 'DRIVER_DISPATCHED',
        completed: false,
      });
      expect(tracking.steps[2]).toMatchObject({
        name: 'IN_TRANSIT',
        completed: false,
      });
      expect(tracking.steps[3]).toMatchObject({
        name: 'DELIVERED',
        completed: false,
      });

      expect(tracking.driver).toBeNull();
      expect(tracking.telemetry).toBeNull();
    });

    it('returns full tracking with masked driver phone and telemetry when order is IN_TRANSIT', async () => {
      // Simulate assigned driver and active trip
      orderRepo.trips.set(testOrderId, {
        orderId: testOrderId,
        status: 'ONGOING',
        startedAt: new Date(),
        startLatitude: 10.0543,
        startLongitude: 76.3541,
        driver: {
          fullName: 'Suresh Menon',
          phone: '+919876543210',
          vehicleModel: 'Tata Ace Gold',
          vehicleNumber: 'KL-07-CD-4567',
        },
      });

      const res = await request(app)
        .get(`/api/v1/company/orders/${testOrderId}/track`)
        .set('Authorization', `Bearer ${companyToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      const tracking = res.body.data.tracking;
      expect(tracking.currentStep).toBe('IN_TRANSIT');

      // Steps verification
      expect(tracking.steps[0].completed).toBe(true);
      expect(tracking.steps[1].completed).toBe(true);
      expect(tracking.steps[2].completed).toBe(true);
      expect(tracking.steps[3].completed).toBe(false);

      // Driver verification with masked phone (PII defense)
      expect(tracking.driver).toBeDefined();
      expect(tracking.driver.name).toBe('Suresh Menon');
      expect(tracking.driver.phone).toBe('+91***210');
      expect(tracking.driver.vehicleModel).toBe('Tata Ace Gold');
      expect(tracking.driver.vehicleNumber).toBe('KL-07-CD-4567');

      // Telemetry verification
      expect(tracking.telemetry).toBeDefined();
      expect(tracking.telemetry.currentLatitude).toBe(10.0543);
      expect(tracking.telemetry.currentLongitude).toBe(76.3541);
      expect(tracking.telemetry.etaMinutesRemaining).toBe(45);
      expect(tracking.telemetry.distanceRemainingKm).toBe(18.5);
    });

    it('returns DELIVERED step completed when order is delivered', async () => {
      await orderRepo.update(testOrderId, { status: 'DELIVERED' as any });
      orderRepo.trips.set(testOrderId, {
        orderId: testOrderId,
        status: 'CLOSED',
        startedAt: new Date(Date.now() - 3600000),
        completedAt: new Date(),
        driver: {
          fullName: 'Suresh Menon',
          phone: '+919876543210',
        },
      });

      const res = await request(app)
        .get(`/api/v1/company/orders/${testOrderId}/track`)
        .set('Authorization', `Bearer ${companyToken}`)
        .expect(200);

      expect(res.body.success).toBe(true);
      const tracking = res.body.data.tracking;
      expect(tracking.currentStep).toBe('DELIVERED');
      expect(tracking.steps[3].completed).toBe(true);
      expect(tracking.steps[3].timestamp).toBeTruthy();
    });
  });
});

