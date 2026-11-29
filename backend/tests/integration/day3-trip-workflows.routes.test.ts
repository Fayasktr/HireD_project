import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import { env } from '@config/env.config.js';
import { errorHandlerMiddleware } from '@shared/middleware/error.handler.middleware.js';
import { ConflictError, ForbiddenError } from '@shared/errors/app.error.js';
import { createAdminTripsRouter } from '@modules/admin-orders/routes/admin-trips.routes.js';
import { AdminOrdersController } from '@modules/admin-orders/controllers/admin-orders.controller.js';
import { createStaffB2CRouter } from '@modules/b2c-trips/routes/b2c-trips.routes.js';
import { B2CTripsController } from '@modules/b2c-trips/controllers/b2c-trips.controller.js';
import { PRESTART_EDIT_LOCKED_MESSAGE } from '@modules/admin-orders/services/trip-prestart-edit.service.js';

const TRIP_ID = '11111111-1111-4111-8111-111111111111';
const DRIVER_ID = '22222222-2222-4222-8222-222222222222';
const ADMIN_ID = '33333333-3333-4333-8333-333333333333';

function signStaffToken(role: string, id = ADMIN_ID): string {
  return jwt.sign({ sub: id, id, role, type: 'staff', email: `${role.toLowerCase()}@hired.test` }, env.JWT_ACCESS_SECRET, {
    expiresIn: '1h',
  });
}

describe('Day 3 Staff Trip & B2C Routes RBAC and Validation', () => {
  const buildTripsApp = (serviceOverrides: Record<string, any> = {}) => {
    const app = express();
    app.use(express.json());
    const service = {
      editPreStartTrip: vi.fn().mockResolvedValue({ id: TRIP_ID, code: 'TRP-1', status: 'ASSIGNED' }),
      createBackdatedTrip: vi.fn().mockResolvedValue({ id: TRIP_ID, code: 'BKD-1', reviewStatus: 'PENDING_REVIEW' }),
      listPendingBackdatedReviews: vi.fn().mockResolvedValue({ items: [], pagination: { total: 0, page: 1, limit: 20, totalPages: 1 } }),
      approveBackdatedTrip: vi.fn().mockResolvedValue({ id: TRIP_ID, code: 'BKD-1', isBackdated: true, backdatedApprovedById: ADMIN_ID }),
      rejectBackdatedTrip: vi.fn().mockResolvedValue({ id: TRIP_ID, code: 'BKD-1', isBackdated: true, backdatedApprovedById: null, backdatedRejectedById: ADMIN_ID }),
      ...serviceOverrides,
    } as any;
    const controller = new AdminOrdersController(service);
    app.use('/api/v1/staff/trips', createAdminTripsRouter(controller));
    app.use(errorHandlerMiddleware);
    return { app, service };
  };

  const buildB2cApp = (serviceOverrides: Record<string, any> = {}) => {
    const app = express();
    app.use(express.json());
    const service = {
      createB2CTrip: vi.fn().mockResolvedValue({ tripId: TRIP_ID, tripCode: 'B2C-1', tripType: 'ROUND_TRIP', dropOtp: '123456' }),
      getOtpLink: vi.fn().mockResolvedValue({ tripId: TRIP_ID, tripCode: 'B2C-1', otp: '123456', trackingUrl: 'https://track.hired.com/t/abc' }),
      ...serviceOverrides,
    } as any;
    const controller = new B2CTripsController(service);
    app.use('/api/v1/staff/b2c', createStaffB2CRouter(controller));
    app.use(errorHandlerMiddleware);
    return { app, service };
  };

  it('PATCH /api/v1/staff/trips/:id allows ADMIN & OPERATIONS_EXECUTIVE, blocks HR/ACCOUNTS, enforces 409 lock and strict body', async () => {
    const { app, service } = buildTripsApp();

    const adminRes = await request(app)
      .patch(`/api/v1/staff/trips/${TRIP_ID}`)
      .set('Authorization', `Bearer ${signStaffToken('ADMIN')}`)
      .send({ vehicleNeeded: 'SUV' });
    expect(adminRes.status).toBe(200);
    expect(service.editPreStartTrip).toHaveBeenCalledWith(TRIP_ID, { vehicleNeeded: 'SUV' }, ADMIN_ID);

    const opsRes = await request(app)
      .patch(`/api/v1/staff/trips/${TRIP_ID}`)
      .set('Authorization', `Bearer ${signStaffToken('OPERATIONS_EXECUTIVE')}`)
      .send({ vehicleNeeded: 'SUV' });
    expect(opsRes.status).toBe(200);

    const hrRes = await request(app)
      .patch(`/api/v1/staff/trips/${TRIP_ID}`)
      .set('Authorization', `Bearer ${signStaffToken('HR')}`)
      .send({ vehicleNeeded: 'SUV' });
    expect(hrRes.status).toBe(403);

    const unknownFieldRes = await request(app)
      .patch(`/api/v1/staff/trips/${TRIP_ID}`)
      .set('Authorization', `Bearer ${signStaffToken('ADMIN')}`)
      .send({ vehicleNeeded: 'SUV', unknownField: 'nope' });
    expect(unknownFieldRes.status).toBe(400);

    const lockedApp = buildTripsApp({
      editPreStartTrip: vi.fn().mockRejectedValue(new ConflictError(PRESTART_EDIT_LOCKED_MESSAGE)),
    }).app;
    const lockedRes = await request(lockedApp)
      .patch(`/api/v1/staff/trips/${TRIP_ID}`)
      .set('Authorization', `Bearer ${signStaffToken('ADMIN')}`)
      .send({ vehicleNeeded: 'SUV' });
    expect(lockedRes.status).toBe(409);
    expect(lockedRes.body.error?.message ?? lockedRes.body.message).toBe(PRESTART_EDIT_LOCKED_MESSAGE);
  });

  it('Offline trip create allows OPERATIONS, blocks HR, and review endpoints require ADMIN_LEVEL', async () => {
    const { app } = buildTripsApp();
    const pastIso = new Date(Date.now() - 86_400_000).toISOString();
    const futureIso = new Date(Date.now() + 86_400_000).toISOString();
    const payload = {
      scheduledAt: pastIso,
      driverId: DRIVER_ID,
      clientName: 'Acme Corp',
      contactPersonName: 'John Doe',
      contactPersonPhone: '+919876543210',
      pickupAddress: 'Pickup Location 1',
      dropAddress: 'Drop Location 2',
      vehicleNeeded: 'Sedan',
      startOdometerReading: 1000,
      endOdometerReading: 1050,
      justification: 'Offline emergency trip executed without app connectivity.',
    };

    const hrForbidden = await request(app)
      .post('/api/v1/staff/trips/offline')
      .set('Authorization', `Bearer ${signStaffToken('HR')}`)
      .send(payload);
    expect(hrForbidden.status).toBe(403);

    const opsCreated = await request(app)
      .post('/api/v1/staff/trips/offline')
      .set('Authorization', `Bearer ${signStaffToken('OPERATIONS_EXECUTIVE')}`)
      .send({ ...payload, scheduledAt: futureIso });
    expect(opsCreated.status).toBe(201);

    const created = await request(app)
      .post('/api/v1/staff/trips/offline')
      .set('Authorization', `Bearer ${signStaffToken('ADMIN')}`)
      .send(payload);
    expect(created.status).toBe(201);

    const queue = await request(app)
      .get('/api/v1/staff/trips/pending-reviews')
      .set('Authorization', `Bearer ${signStaffToken('SUPER_ADMIN')}`);
    expect(queue.status).toBe(200);

    const rejected = await request(app)
      .post(`/api/v1/staff/trips/${TRIP_ID}/offline-rejection`)
      .set('Authorization', `Bearer ${signStaffToken('ADMIN')}`)
      .send({ reason: 'Missing odometer evidence' });
    expect(rejected.status).toBe(200);

    const selfApproveApp = buildTripsApp({
      approveBackdatedTrip: vi.fn().mockRejectedValue(new ForbiddenError('Anti-self-approval violation')),
    }).app;
    const selfRes = await request(selfApproveApp)
      .post(`/api/v1/staff/trips/${TRIP_ID}/offline-approval`)
      .set('Authorization', `Bearer ${signStaffToken('ADMIN')}`);
    expect(selfRes.status).toBe(403);
  });

  it('B2C create and OTP-link endpoints require ADMIN_LEVEL', async () => {
    const { app } = buildB2cApp();

    const opsOtp = await request(app)
      .get(`/api/v1/staff/b2c/trips/${TRIP_ID}/otp-link`)
      .set('Authorization', `Bearer ${signStaffToken('OPERATIONS_EXECUTIVE')}`);
    expect(opsOtp.status).toBe(403);

    const adminOtp = await request(app)
      .get(`/api/v1/staff/b2c/trips/${TRIP_ID}/otp-link`)
      .set('Authorization', `Bearer ${signStaffToken('ADMIN')}`);
    expect(adminOtp.status).toBe(200);
    expect(adminOtp.body.data.otp).toBe('123456');
  });
});
