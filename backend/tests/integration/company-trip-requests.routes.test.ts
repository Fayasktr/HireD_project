import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { companyTokenService } from '../../src/modules/company-auth/services/company-token.service.js';
import { createCompanyTripRequestsModule } from '../../src/modules/company-trip-requests/index.js';
import { InMemoryCompanyTripRequestsRepository } from '../helpers/in-memory-company-trip-requests.repository.js';

describe('Company Trip Requests API Routes Integration Tests', () => {
  const companyId = 'c0000000-0000-0000-0000-000000000001';
  let repository: InMemoryCompanyTripRequestsRepository;
  let app: any;
  let token: string;

  // get future schedule helper
  const getFutureSchedule = (daysAhead = 2) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const date = d.toISOString().split('T')[0];
    return { date, time: '14:30' };
  };

  beforeEach(async () => {
    repository = new InMemoryCompanyTripRequestsRepository();
    const tripRequestsModule = createCompanyTripRequestsModule(repository);
    app = createApp({
      customCompanyTripRequestsModule: tripRequestsModule,
    });
    token = await companyTokenService.issueAccessToken(companyId, 'Apex Logistics');
  });

  it('rejects unauthenticated request with 401', async () => {
    const schedule = getFutureSchedule();
    const res = await request(app)
      .post('/api/v1/company/trip-requests')
      .send({
        tripType: 'point to point',
        pickupAddress: 'Infopark Phase 2, Kochi',
        pickupLatitude: 12.9716,
        pickupLongitude: 77.5946,
        dropAddress: 'Cochin Airport',
        dropLatitude: 13.0827,
        dropLongitude: 80.2707,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'sedan',
        automatic: true,
        isElectric: true,
      });

    expect(res.status).toBe(401);
  });

  it('rejects malformed payload with 400 validation error', async () => {
    const res = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        tripType: 'point to point',
        pickupLatitude: 200.0,
        pickupLongitude: 77.5946,
        date: 'invalid-date',
        time: '99:99',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('creates trip request successfully with 201', async () => {
    const schedule = getFutureSchedule();
    const payload = {
      tripType: 'point to point',
      pickupAddress: 'Infopark Phase 2, Kakkanad, Kochi',
      pickupLatitude: 12.9716,
      pickupLongitude: 77.5946,
      dropAddress: 'Cochin International Airport, Nedumbassery',
      dropLatitude: 13.0827,
      dropLongitude: 80.2707,
      date: schedule.date,
      time: schedule.time,
      note: 'Executive airport transfer',
      vehicleType: 'sedan',
      automatic: true,
      isElectric: true,
    };

    const res = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tripRequest).toBeDefined();

    const tripReq = res.body.data.tripRequest;
    expect(tripReq.id).toBeDefined();
    expect(tripReq.code).toMatch(/^ORD-/);
    expect(tripReq.status).toBe('RECEIVED');
    expect(tripReq.tripType).toBe('POINT_TO_POINT');
    expect(tripReq.pickupAddress).toBe('Infopark Phase 2, Kakkanad, Kochi');
    expect(tripReq.pickupLatitude).toBe(12.9716);
    expect(tripReq.pickupLongitude).toBe(77.5946);
    expect(tripReq.dropAddress).toBe('Cochin International Airport, Nedumbassery');
    expect(tripReq.dropLatitude).toBe(13.0827);
    expect(tripReq.dropLongitude).toBe(80.2707);
    expect(tripReq.vehicleType).toBe('sedan');
    expect(tripReq.automatic).toBe(true);
    expect(tripReq.isElectric).toBe(true);
    expect(tripReq.notes).toBe('Executive airport transfer');
  });

  it('lists trip requests for authenticated company with 200', async () => {
    const schedule = getFutureSchedule();
    await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        tripType: 'point to point',
        pickupAddress: 'Address A',
        pickupLatitude: 12.9716,
        pickupLongitude: 77.5946,
        dropAddress: 'Address B',
        dropLatitude: 13.0827,
        dropLongitude: 80.2707,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'sedan',
        automatic: true,
        isElectric: true,
      });

    const res = await request(app)
      .get('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tripRequests.length).toBe(1);
    expect(res.body.data.pagination.total).toBe(1);
  });

  it('retrieves single trip request by id with 200', async () => {
    const schedule = getFutureSchedule();
    const createdRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        tripType: 'point to point',
        pickupAddress: 'Address A',
        pickupLatitude: 12.9716,
        pickupLongitude: 77.5946,
        dropAddress: 'Address B',
        dropLatitude: 13.0827,
        dropLongitude: 80.2707,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'sedan',
        automatic: true,
        isElectric: true,
      });

    const requestId = createdRes.body.data.tripRequest.id;

    const res = await request(app)
      .get(`/api/v1/company/trip-requests/${requestId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tripRequest.id).toBe(requestId);
    expect(res.body.data.tripRequest.pickupAddress).toBe('Address A');
    expect(res.body.data.tripRequest.dropAddress).toBe('Address B');
    expect(res.body.data.tripRequest.isElectric).toBe(true);
  });
});
