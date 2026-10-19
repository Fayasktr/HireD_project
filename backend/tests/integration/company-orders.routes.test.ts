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
});
