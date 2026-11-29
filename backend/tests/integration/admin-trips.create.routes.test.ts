/**
 * ==============================================================================
 * Integration Tests: Direct Trip Dispatch API Routes (ADM-TRIP-DIRECT)
 * File: tests/integration/admin-trips.create.routes.test.ts
 *
 * Validates HTTP transport, route integration, status codes (201, 400),
 * boundary input validation with Zod .strict(), domain invariants, and response envelopes.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createAdminOrdersModule } from '../../src/modules/admin-orders/index.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';

describe('Admin Direct Trips Route Integration Tests (POST /api/v1/staff/trips)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const eligibleDriverId = 'd1111111-1111-1111-1111-111111111111';
  const unavailableDriverId = 'd2222222-2222-2222-2222-222222222222';
  const conflictingDriverId = 'd3333333-3333-3333-3333-333333333333';

  const scheduledDateStr = '2026-10-30T10:00:00.000Z';

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repo, undefined, (_req, _res, next) => next());
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    // Seed Eligible Driver
    repo.seedDriver({
      id: eligibleDriverId,
      driverCode: 'DRV-1001',
      fullName: 'Vikram Menon',
      phone: '+919876543201',
      status: 'ACTIVE',
      vehicleNumber: 'KL-07-AA-1111',
      vehicleType: 'Eicher Pro 2049 (2.5T)',
      unavailableDates: [],
      trips: [],
    });

    // Seed Driver with Unavailable Date on 2026-10-30
    repo.seedDriver({
      id: unavailableDriverId,
      driverCode: 'DRV-1002',
      fullName: 'Rahul Nair',
      phone: '+919876543202',
      status: 'ACTIVE',
      vehicleNumber: 'KL-07-BB-2222',
      vehicleType: 'Eicher Pro 2049 (2.5T)',
      unavailableDates: [new Date('2026-10-30T00:00:00.000Z')],
      trips: [],
    });

    // Seed Driver with Conflicting Trip within 3 hours
    repo.seedDriver({
      id: conflictingDriverId,
      driverCode: 'DRV-1003',
      fullName: 'Anil Joseph',
      phone: '+919876543203',
      status: 'ACTIVE',
      vehicleNumber: 'KL-07-CC-3333',
      vehicleType: 'Eicher Pro 2049 (2.5T)',
      unavailableDates: [],
      trips: [
        {
          id: 'trip-conflict-99',
          status: 'ASSIGNED',
          scheduledAt: new Date('2026-10-30T11:00:00.000Z'),
        },
      ],
    });
  });

  const validPayload = {
    clientName: 'Apex Logistics Ltd',
    contactPersonName: 'Karthik Rao',
    contactPersonPhone: '+919876543210',
    billingReference: 'INV-APEX-001',
    pickupAddress: 'Willingdon Island Wharf 2, Kochi',
    pickupLatitude: 9.96,
    pickupLongitude: 76.26,
    dropAddress: 'Kalamassery Industrial Estate, Kochi',
    dropLatitude: 10.04,
    dropLongitude: 76.32,
    scheduledDatetime: scheduledDateStr,
    vehicleType: 'Eicher Pro 2049 (2.5T)',
    vehicleName: 'Eicher Pro 2049',
    vehicleNumber: 'KL-07-AA-1111',
    transmission: 'MANUAL',
    tripAmount: 3500,
    driverSplitPercent: 70,
    driverId: eligibleDriverId,
  };

  describe('POST /api/v1/staff/trips - Success (201 Created)', () => {
    it('creates a direct trip and returns standard 201 envelope with populated trip entity', async () => {
      const res = await request(app)
        .post('/api/v1/staff/trips')
        .send(validPayload)
        .expect(201);

      expect(res.body.status).toBe('success');
      expect(res.body.data).toBeDefined();
      expect(res.body.data.trip).toBeDefined();

      const trip = res.body.data.trip;
      expect(trip.id).toMatch(/^trip-/);
      expect(trip.code).toMatch(/^TRP-20261030-\d+$/);
      expect(trip.status).toBe('ASSIGNED');
      expect(trip.orderId).toBeNull();
      expect(trip.company.name).toBe('Apex Logistics Ltd');
      expect(trip.company.contactPerson).toBe('Karthik Rao');
      expect(trip.company.contactPhone).toBe('+919876543210');
      expect(trip.driver.id).toBe(eligibleDriverId);
      expect(trip.driver.name).toBe('Vikram Menon');
      expect(trip.route.pickupAddress).toBe(validPayload.pickupAddress);
      expect(trip.route.dropAddress).toBe(validPayload.dropAddress);
      expect(trip.commercial.tripAmount).toBe(3500);
      expect(trip.commercial.driverSplitPercent).toBe(70);
      expect(trip.commercial.companySplitPercent).toBe(30);
      expect(trip.commercial.driverShareAmount).toBe(2450);
      expect(trip.commercial.companyShareAmount).toBe(1050);
      expect(trip.dropOtp).toBeDefined();
    });
  });

  describe('POST /api/v1/staff/trips - Boundary & Zod Validation Failures (400 Bad Request)', () => {
    it('rejects payload missing required fields', async () => {
      const incompletePayload = {
        clientName: 'Apex Logistics Ltd',
        // missing contact, route, driverId, etc.
      };

      const res = await request(app)
        .post('/api/v1/staff/trips')
        .send(incompletePayload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects payload with extra/unknown fields (.strict() enforcement)', async () => {
      const payloadWithExtraneousField = {
        ...validPayload,
        maliciousInjectedField: 'DROP TABLE trips;',
      };

      const res = await request(app)
        .post('/api/v1/staff/trips')
        .send(payloadWithExtraneousField)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid coordinates outside bounds', async () => {
      const invalidCoordsPayload = {
        ...validPayload,
        pickupLatitude: 190.0, // Invalid latitude (> 90)
      };

      const res = await request(app)
        .post('/api/v1/staff/trips')
        .send(invalidCoordsPayload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects negative tripAmount', async () => {
      const negativeAmountPayload = {
        ...validPayload,
        tripAmount: -100,
      };

      const res = await request(app)
        .post('/api/v1/staff/trips')
        .send(negativeAmountPayload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('POST /api/v1/staff/trips - Domain Invariants (400 Bad Request)', () => {
    it('rejects when driver is marked unavailable on scheduled date', async () => {
      const unavailablePayload = {
        ...validPayload,
        driverId: unavailableDriverId,
      };

      const res = await request(app)
        .post('/api/v1/staff/trips')
        .send(unavailablePayload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Driver is marked unavailable on the scheduled date');
    });

    it('rejects when driver has a conflicting trip within 3 hours', async () => {
      const conflictingPayload = {
        ...validPayload,
        driverId: conflictingDriverId,
      };

      const res = await request(app)
        .post('/api/v1/staff/trips')
        .send(conflictingPayload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Driver has a trip commitment with a late or unknown pickup arrival; confirm the dispatch override');
    });
  });
});
