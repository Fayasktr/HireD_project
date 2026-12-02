/**
 * ==============================================================================
 * Integration Tests: Driver Reassignment API Routes (ADM-019 / US-042)
 * File: tests/integration/admin-trips.reassign.routes.test.ts
 *
 * Validates HTTP transport, route integration, status codes (200, 400, 404),
 * boundary input validation with Zod .strict(), domain invariants, and response envelopes.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createAdminOrdersModule } from '../../src/modules/admin-orders/index.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import {
  AdminTripEntity,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';

describe('Admin Trips Reassign Route Integration Tests (ADM-019 / US-042)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const assignedTripId = 'a1111111-1111-1111-1111-111111111111';
  const ongoingTripId = 'a2222222-2222-2222-2222-222222222222';
  const nonExistentTripId = '00000000-0000-0000-0000-000000000000';

  const initialDriverId = 'd1111111-1111-1111-1111-111111111111';
  const replacementDriverId = 'd2222222-2222-2222-2222-222222222222';
  const conflictingDriverId = 'd3333333-3333-3333-3333-333333333333';
  const unavailableDriverId = 'd4444444-4444-4444-4444-444444444444';

  const scheduledDate = new Date('2026-10-28T09:00:00.000Z');

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repo, undefined, (_req, _res, next) => next());
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    // Seed Initial Driver
    repo.seedDriver({
      id: initialDriverId,
      driverCode: 'DRV-2001',
      fullName: 'Vikram Menon',
      phone: '+919876543201',
      status: 'ACTIVE',
      vehicleNumber: 'KL-07-AA-1111',
      vehicleType: 'Eicher Pro 2049 (2.5T)',
    });

    // Seed Replacement Driver
    repo.seedDriver({
      id: replacementDriverId,
      driverCode: 'DRV-2002',
      fullName: 'Rahul Nair',
      phone: '+919876543202',
      status: 'ACTIVE',
      vehicleNumber: 'KL-07-BB-2222',
      vehicleType: 'Eicher Pro 2049 (2.5T)',
      unavailableDates: [],
      trips: [],
    });

    // Seed Conflicting Driver (trip scheduled at 10:30 AM, within 3h of 09:00 AM)
    repo.seedDriver({
      id: conflictingDriverId,
      driverCode: 'DRV-2003',
      fullName: 'Sunil Kumar',
      phone: '+919876543203',
      status: 'ACTIVE',
      vehicleNumber: 'KL-07-CC-3333',
      vehicleType: 'Eicher Pro 2049 (2.5T)',
      trips: [
        {
          id: 't-conflict-99',
          status: 'ASSIGNED',
          scheduledAt: new Date('2026-10-28T10:30:00.000Z'),
        },
      ],
    });

    // Seed Unavailable Driver
    repo.seedDriver({
      id: unavailableDriverId,
      driverCode: 'DRV-2004',
      fullName: 'Kiran Das',
      phone: '+919876543204',
      status: 'ACTIVE',
      vehicleNumber: 'KL-07-DD-4444',
      vehicleType: 'Eicher Pro 2049 (2.5T)',
      unavailableDates: [new Date('2026-10-28T00:00:00.000Z')],
    });

    // Seed Trips
    repo.seedTrip(
      new AdminTripEntity({
        id: assignedTripId,
        code: 'TRP-20261028-1001',
        orderId: 'ord-101',
        driverId: initialDriverId,
        status: 'ASSIGNED',
        scheduledAt: scheduledDate,
        notes: null,
        closureNote: null,
      })
    );

    repo.seedTrip(
      new AdminTripEntity({
        id: ongoingTripId,
        code: 'TRP-20261028-1002',
        orderId: 'ord-102',
        driverId: initialDriverId,
        status: 'ONGOING',
        scheduledAt: scheduledDate,
        notes: null,
        closureNote: null,
      })
    );
  });

  describe('Happy Path (200 OK)', () => {
    it('POST /api/v1/staff/trips/:id/reassign - reassigns driver before departure and returns standard envelope', async () => {
      const payload = {
        newDriverId: replacementDriverId,
        reason: 'Original driver reported vehicle breakdown before departure',
      };

      const res = await request(app)
        .post(`/api/v1/staff/trips/${assignedTripId}/reassign`)
        .send(payload)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data).toBeDefined();

      const data = res.body.data;
      expect(data.tripId).toBe(assignedTripId);
      expect(data.tripCode).toBe('TRP-20261028-1001');
      expect(data.orderId).toBe('ord-101');
      expect(data.status).toBe('ASSIGNED');
      expect(data.previousDriverId).toBe(initialDriverId);
      expect(data.reassignmentReason).toBe(payload.reason);
      expect(data.reassignedAt).toBeDefined();
      expect(new Date(data.reassignedAt).getTime()).not.toBeNaN();

      expect(data.newDriver).toEqual({
        id: replacementDriverId,
        driverCode: 'DRV-2002',
        fullName: 'Rahul Nair',
        phone: '+919876543202',
        vehicleNumber: 'KL-07-BB-2222',
      });
    });

    it('POST /api/v1/staff/trips/trp-current/reassign - resolves trp-current alias and reassigns driver', async () => {
      const payload = {
        newDriverId: replacementDriverId,
        reason: 'fefweds',
      };

      const res = await request(app)
        .post('/api/v1/staff/trips/trp-current/reassign')
        .send(payload)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.tripId).toBe(assignedTripId);
      expect(res.body.data.reassignmentReason).toBe('fefweds');
    });
  });

  describe('Validation Errors (400 Bad Request)', () => {
    it('rejects invalid UUID in trip ID param with 400', async () => {
      const res = await request(app)
        .post('/api/v1/staff/trips/invalid-uuid-id/reassign')
        .send({
          newDriverId: replacementDriverId,
          reason: 'Valid reason exceeding 10 chars',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects invalid newDriverId format (non-UUID) with 400', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/trips/${assignedTripId}/reassign`)
        .send({
          newDriverId: 'non-uuid-driver-id',
          reason: 'Valid reason exceeding 10 chars',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects reason shorter than 5 characters with 400', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/trips/${assignedTripId}/reassign`)
        .send({
          newDriverId: replacementDriverId,
          reason: 'Tiny',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects reason exceeding 500 characters with 400', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/trips/${assignedTripId}/reassign`)
        .send({
          newDriverId: replacementDriverId,
          reason: 'a'.repeat(501),
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects unknown fields via strict schema enforcement with 400', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/trips/${assignedTripId}/reassign`)
        .send({
          newDriverId: replacementDriverId,
          reason: 'Valid reason exceeding 10 chars',
          unexpectedPayloadField: 'attack_vector',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Domain Invariants & Business Rule Violations (400 Bad Request)', () => {
    it('rejects reassignment if trip is ONGOING (driver already departed) with 400', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/trips/${ongoingTripId}/reassign`)
        .send({
          newDriverId: replacementDriverId,
          reason: 'Driver departed and request is invalid',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe('In-transit trips cannot be reassigned; driver has already departed');
    });

    it('rejects reassignment if newDriverId is identical to current driverId with 400', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/trips/${assignedTripId}/reassign`)
        .send({
          newDriverId: initialDriverId,
          reason: 'Attempting to reassign to currently assigned driver',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe('New driver must be different from the currently assigned driver');
    });

    it('rejects reassignment if driver has conflicting trip within 3-hour window with 400', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/trips/${assignedTripId}/reassign`)
        .send({
          newDriverId: conflictingDriverId,
          reason: 'Driver has existing delivery nearby in same window',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe('Replacement driver has a trip commitment with a late or unknown pickup arrival; confirm the dispatch override');
    });

    it('rejects reassignment if driver is marked unavailable on scheduled date with 400', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/trips/${assignedTripId}/reassign`)
        .send({
          newDriverId: unavailableDriverId,
          reason: 'Driver scheduled for leave on dispatch date',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toBe('Replacement driver is marked unavailable on the scheduled date');
    });
  });

  describe('Not Found (404)', () => {
    it('returns 404 when trip ID does not exist', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/trips/${nonExistentTripId}/reassign`)
        .send({
          newDriverId: replacementDriverId,
          reason: 'Valid reassignment reason for non-existent trip',
        })
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toBe('Trip not found');
    });
  });
});
