import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { describe, expect, it, vi } from 'vitest';
import { env } from '@/config/env.config.js';
import { errorHandlerMiddleware } from '@/shared/middleware/error.handler.middleware.js';
import { ConflictError } from '@/shared/errors/app.error.js';
import { createAdminTripsRouter } from '@/modules/admin-orders/routes/admin-trips.routes.js';
import { AdminOrdersController } from '@/modules/admin-orders/controllers/admin-orders.controller.js';
import { TRIP_AMOUNT_BILLED_LOCK_MESSAGE } from '@/modules/admin-orders/services/trip-amount-edit.service.js';

const TRIP_ID = '11111111-1111-4111-8111-111111111111';
const ADMIN_ID = '33333333-3333-4333-8333-333333333333';

function signStaffToken(role: string, id = ADMIN_ID): string {
  return jwt.sign(
    { sub: id, id, role, type: 'staff', email: `${role.toLowerCase()}@hired.test` },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '1h' },
  );
}

describe('Trip Edit & Trip Amount Routes RBAC and Validation', () => {
  const buildApp = (serviceOverrides: Record<string, unknown> = {}) => {
    const app = express();
    app.use(express.json());
    const service = {
      editPreStartTrip: vi.fn().mockResolvedValue({ id: TRIP_ID, code: 'TRP-1', status: 'ASSIGNED' }),
      editTripAmount: vi.fn().mockResolvedValue({
        id: TRIP_ID,
        code: 'TRP-1',
        previousAmount: 1000,
        tripAmount: 1450,
        companyShareAmount: 1100,
        walletCreditAmount: 350,
        reason: 'Toll correction',
        editedByAdminId: ADMIN_ID,
        editedAt: new Date().toISOString(),
      }),
      ...serviceOverrides,
    } as any;
    const controller = new AdminOrdersController(service);
    app.use('/api/v1/staff/trips', createAdminTripsRouter(controller));
    app.use(errorHandlerMiddleware);
    return { app, service };
  };

  it('PATCH /api/v1/staff/trips/:id allows Operations Executive pre-start edits', async () => {
    const { app, service } = buildApp();
    const res = await request(app)
      .patch(`/api/v1/staff/trips/${TRIP_ID}`)
      .set('Authorization', `Bearer ${signStaffToken('OPERATIONS_EXECUTIVE')}`)
      .send({
        contactName: 'Ramesh Nair',
        contactPhone: '+919876543210',
        reason: 'Customer updated SPOC number',
      });

    expect(res.status).toBe(200);
    expect(service.editPreStartTrip).toHaveBeenCalledWith(
      TRIP_ID,
      {
        contactName: 'Ramesh Nair',
        contactPhone: '+919876543210',
        reason: 'Customer updated SPOC number',
      },
      ADMIN_ID,
    );
  });

  it('rejects direct trip edits by Lead/Head', async () => {
    const { app, service } = buildApp();
    await request(app)
      .patch(`/api/v1/staff/trips/${TRIP_ID}`)
      .set('Authorization', `Bearer ${signStaffToken('LEAD_HEAD')}`)
      .send({ contactName: 'Ramesh Nair', reason: 'Updated contact person' })
      .expect(403);
    expect(service.editPreStartTrip).not.toHaveBeenCalled();
  });

  it('PATCH /api/v1/staff/trips/:id/amount enforces FR-1102 RBAC, strict Zod validation, and 409 lock', async () => {
    const { app, service } = buildApp();

    const accountsRes = await request(app)
      .patch(`/api/v1/staff/trips/${TRIP_ID}/amount`)
      .set('Authorization', `Bearer ${signStaffToken('ACCOUNTS')}`)
      .send({ tripAmount: 1450, reason: 'Approved highway toll adjustment' });
    expect(accountsRes.status).toBe(200);
    expect(accountsRes.body.data.tripAmount).toBe(1450);
    expect(service.editTripAmount).toHaveBeenCalledWith(
      TRIP_ID,
      { tripAmount: 1450, reason: 'Approved highway toll adjustment' },
      ADMIN_ID,
      expect.objectContaining({ id: ADMIN_ID, role: 'ACCOUNTS' }),
    );

    const adminRes = await request(app)
      .patch(`/api/v1/staff/trips/${TRIP_ID}/amount`)
      .set('Authorization', `Bearer ${signStaffToken('ADMIN')}`)
      .send({ tripAmount: 1450, reason: 'Approved highway toll adjustment' });
    expect(adminRes.status).toBe(200);

    const opsForbidden = await request(app)
      .patch(`/api/v1/staff/trips/${TRIP_ID}/amount`)
      .set('Authorization', `Bearer ${signStaffToken('OPERATIONS_EXECUTIVE')}`)
      .send({ tripAmount: 1450, reason: 'Attempted unauthorized change' });
    expect(opsForbidden.status).toBe(403);

    const hrForbidden = await request(app)
      .patch(`/api/v1/staff/trips/${TRIP_ID}/amount`)
      .set('Authorization', `Bearer ${signStaffToken('HR')}`)
      .send({ tripAmount: 1450, reason: 'Attempted unauthorized change' });
    expect(hrForbidden.status).toBe(403);

    const invalidPayload = await request(app)
      .patch(`/api/v1/staff/trips/${TRIP_ID}/amount`)
      .set('Authorization', `Bearer ${signStaffToken('ACCOUNTS')}`)
      .send({ tripAmount: 1450, reason: 'no', extraField: true });
    expect(invalidPayload.status).toBe(400);

    const lockedApp = buildApp({
      editTripAmount: vi.fn().mockRejectedValue(new ConflictError(TRIP_AMOUNT_BILLED_LOCK_MESSAGE)),
    }).app;
    const lockedRes = await request(lockedApp)
      .patch(`/api/v1/staff/trips/${TRIP_ID}/amount`)
      .set('Authorization', `Bearer ${signStaffToken('ACCOUNTS')}`)
      .send({ tripAmount: 1450, reason: 'Post statement edit attempt' });
    expect(lockedRes.status).toBe(409);
  });
});
