import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { env } from '../../src/config/env.config.js';
import { errorHandlerMiddleware } from '../../src/shared/middleware/error.handler.middleware.js';
import { DriverAvailabilityController } from '../../src/modules/driver-availability/controllers/driver-availability.controller.js';
import { createDriverAvailabilityRouter } from '../../src/modules/driver-availability/routes/driver-availability.routes.js';
import { DriverAvailabilityService } from '../../src/modules/driver-availability/services/driver-availability.service.js';
import { LeaveRequestController } from '../../src/modules/leave-requests/controllers/leave-request.controller.js';
import { createStaffLeaveRequestsRouter } from '../../src/modules/leave-requests/routes/leave-request.routes.js';
import { ILeaveRequestService } from '../../src/modules/leave-requests/types/leave-request.types.js';

function signStaffToken(payload: { userId: string; role: string; regionIds?: string[] }) {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
}

function buildTestApp(leaveService: ILeaveRequestService, tripDates: string[] = []) {
  const app = express();
  app.use(express.json());

  const driverAuthStub: express.RequestHandler = (req, res, next) => {
    const driverId = req.header('x-test-driver-id');
    if (!driverId) {
      res.status(401).json({ success: false, message: 'Unauthorized' });
      return;
    }
    res.locals.driverId = driverId;
    next();
  };

  const driverAvailService = new DriverAvailabilityService(
    { findTripAssignedDates: vi.fn().mockResolvedValue(tripDates) },
    leaveService,
  );
  const driverAvailController = new DriverAvailabilityController(driverAvailService);
  app.use('/api/v1/driver', createDriverAvailabilityRouter(driverAvailController, driverAuthStub));

  const staffController = new LeaveRequestController(leaveService);
  app.use('/api/v1/staff/leave-requests', createStaffLeaveRequestsRouter(staffController));

  app.use(errorHandlerMiddleware);
  return app;
}

describe('Driver Availability Calendar & Staff Leave Request Routes', () => {
  it('returns read-only calendar with unavailable/pending/rejected/trip dates and rejects legacy PUT/DELETE with 404', async () => {
    const leaveService = {
      getDriverCalendar: vi.fn().mockResolvedValue({
        driverId: '11111111-1111-4111-8111-111111111111',
        driverCode: 'DRV-101',
        unavailableDates: ['2026-11-26'],
        pendingLeaveDates: ['2026-11-25'],
        rejectedLeaveDates: ['2026-11-27'],
        tomorrow: { forDate: '2026-11-24', status: 'NOT_MARKED', shouldPrompt: false, promptSentAt: null },
      }),
      markDriverAvailable: vi.fn().mockResolvedValue({
        id: '22222222-2222-4222-8222-222222222222',
        driverId: '11111111-1111-4111-8111-111111111111',
        forDate: '2026-11-24',
        responseStatus: 'YES',
        requestStatus: 'APPROVED',
      }),
      submitLeaveRequest: vi.fn().mockResolvedValue({
        id: '33333333-3333-4333-8333-333333333333',
        driverId: '11111111-1111-4111-8111-111111111111',
        forDate: '2026-11-24',
        responseStatus: 'NO',
        requestStatus: 'PENDING',
        reason: 'Medical',
      }),
      setFirstWeekAvailability: vi.fn(),
      listLeaveRequests: vi.fn(),
      reviewLeaveRequest: vi.fn(),
      runEveningAvailabilityPrompt: vi.fn(),
      runEscalationSweep: vi.fn(),
    } as unknown as ILeaveRequestService;

    const app = buildTestApp(leaveService, ['2026-11-24']);

    const calRes = await request(app)
      .get('/api/v1/driver/availability')
      .set('x-test-driver-id', '11111111-1111-4111-8111-111111111111');
    expect(calRes.status).toBe(200);
    expect(calRes.body.data).toEqual({
      driverId: '11111111-1111-4111-8111-111111111111',
      driverCode: 'DRV-101',
      unavailableDates: ['2026-11-26'],
      pendingLeaveDates: ['2026-11-25'],
      rejectedLeaveDates: ['2026-11-27'],
      tomorrow: { forDate: '2026-11-24', status: 'NOT_MARKED', shouldPrompt: false, promptSentAt: null },
      tripAssignedDates: ['2026-11-24'],
    });

    // Legacy self-edit endpoints are removed (404)
    const putRes = await request(app)
      .put('/api/v1/driver/availability')
      .set('x-test-driver-id', '11111111-1111-4111-8111-111111111111')
      .send({ unavailableDates: ['2026-11-25'] });
    expect(putRes.status).toBe(404);

    const delRes = await request(app)
      .delete('/api/v1/driver/availability/2026-11-25')
      .set('x-test-driver-id', '11111111-1111-4111-8111-111111111111');
    expect(delRes.status).toBe(404);

    // Driver taps YES -> PATCH /api/v1/driver/availability
    const yesRes = await request(app)
      .patch('/api/v1/driver/availability')
      .set('x-test-driver-id', '11111111-1111-4111-8111-111111111111')
      .send({ forDate: '2026-11-24' });
    expect(yesRes.status).toBe(200);
    expect(yesRes.body.data.responseStatus).toBe('YES');

    // Unknown field rejected by Zod .strict()
    const badPatch = await request(app)
      .patch('/api/v1/driver/availability')
      .set('x-test-driver-id', '11111111-1111-4111-8111-111111111111')
      .send({ forDate: '2026-11-24', extraField: true });
    expect(badPatch.status).toBe(400);

    // Driver taps NO -> POST /api/v1/driver/leave-requests
    const noRes = await request(app)
      .post('/api/v1/driver/leave-requests')
      .set('x-test-driver-id', '11111111-1111-4111-8111-111111111111')
      .send({ forDate: '2026-11-24', reason: 'Medical' });
    expect(noRes.status).toBe(201);
    expect(noRes.body.data.requestStatus).toBe('PENDING');
  });

  it('enforces RBAC and Zod validation on staff leave-requests routes', async () => {
    const leaveService = {
      listLeaveRequests: vi.fn().mockResolvedValue({
        items: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      }),
      reviewLeaveRequest: vi.fn().mockResolvedValue({
        id: '44444444-4444-4444-8444-444444444444',
        requestStatus: 'APPROVED',
      }),
      setFirstWeekAvailability: vi.fn().mockResolvedValue([]),
    } as unknown as ILeaveRequestService;

    const app = buildTestApp(leaveService);
    const reg1 = '55555555-5555-4555-8555-555555555555';
    const hrToken = signStaffToken({ userId: 'hr-1', role: 'HR', regionIds: [reg1] });
    const adminToken = signStaffToken({ userId: 'adm-1', role: 'ADMIN', regionIds: [reg1] });
    const accountsToken = signStaffToken({ userId: 'acc-1', role: 'ACCOUNTS', regionIds: [reg1] });
    const opsToken = signStaffToken({ userId: 'ops-1', role: 'OPERATIONS_EXECUTIVE', regionIds: [reg1] });

    // Unauthenticated -> 401
    expect((await request(app).get('/api/v1/staff/leave-requests')).status).toBe(401);

    // ACCOUNTS cannot read leave requests -> 403
    expect(
      (
        await request(app)
          .get('/api/v1/staff/leave-requests')
          .set('Authorization', `Bearer ${accountsToken}`)
      ).status,
    ).toBe(403);

    // OPERATIONS_EXECUTIVE and HR can read (including regionId filter), but cannot review -> 403 on review
    expect(
      (
        await request(app)
          .get(`/api/v1/staff/leave-requests?status=PENDING&regionId=${reg1}`)
          .set('Authorization', `Bearer ${opsToken}`)
      ).status,
    ).toBe(200);
    expect(leaveService.listLeaveRequests).toHaveBeenCalledWith(
      { userId: 'ops-1', role: 'OPERATIONS_EXECUTIVE', regionIds: [reg1] },
      expect.objectContaining({ status: 'PENDING', regionId: reg1 }),
    );
    expect(
      (
        await request(app)
          .get('/api/v1/staff/leave-requests?regionId=not-a-uuid')
          .set('Authorization', `Bearer ${hrToken}`)
      ).status,
    ).toBe(400);
    expect(
      (
        await request(app)
          .patch('/api/v1/staff/leave-requests/44444444-4444-4444-8444-444444444444/review')
          .set('Authorization', `Bearer ${opsToken}`)
          .send({ action: 'APPROVE' })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch('/api/v1/staff/leave-requests/44444444-4444-4444-8444-444444444444/review')
          .set('Authorization', `Bearer ${hrToken}`)
          .send({ action: 'APPROVE' })
      ).status,
    ).toBe(403);

    // ADMIN can review with valid payload
    const reviewRes = await request(app)
      .patch('/api/v1/staff/leave-requests/44444444-4444-4444-8444-444444444444/review')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'APPROVE', reviewReason: 'Confirmed' });
    expect(reviewRes.status).toBe(200);
    expect(reviewRes.body.data.requestStatus).toBe('APPROVED');
    expect(leaveService.reviewLeaveRequest).toHaveBeenCalledWith(
      { userId: 'adm-1', role: 'ADMIN', regionIds: [reg1] },
      '44444444-4444-4444-8444-444444444444',
      { action: 'APPROVE', reviewReason: 'Confirmed' },
    );

    // Invalid action rejected by Zod
    const badReview = await request(app)
      .patch('/api/v1/staff/leave-requests/44444444-4444-4444-8444-444444444444/review')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ action: 'CANCEL' });
    expect(badReview.status).toBe(400);

    // PUT /first-week: HR and ADMIN allowed (200), OPERATIONS_EXECUTIVE and ACCOUNTS denied (403)
    const firstWeekPayload = {
      driverId: '11111111-1111-4111-8111-111111111111',
      entries: [{ forDate: '2026-11-25', available: true }],
    };

    const hrFirstWeek = await request(app)
      .put('/api/v1/staff/leave-requests/first-week')
      .set('Authorization', `Bearer ${hrToken}`)
      .send(firstWeekPayload);
    expect(hrFirstWeek.status).toBe(200);
    expect(leaveService.setFirstWeekAvailability).toHaveBeenCalledWith(
      { userId: 'hr-1', role: 'HR', regionIds: [reg1] },
      firstWeekPayload,
    );

    const adminFirstWeek = await request(app)
      .put('/api/v1/staff/leave-requests/first-week')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(firstWeekPayload);
    expect(adminFirstWeek.status).toBe(200);

    expect(
      (
        await request(app)
          .put('/api/v1/staff/leave-requests/first-week')
          .set('Authorization', `Bearer ${opsToken}`)
          .send(firstWeekPayload)
      ).status,
    ).toBe(403);

    expect(
      (
        await request(app)
          .put('/api/v1/staff/leave-requests/first-week')
          .set('Authorization', `Bearer ${accountsToken}`)
          .send(firstWeekPayload)
      ).status,
    ).toBe(403);
  });
});
