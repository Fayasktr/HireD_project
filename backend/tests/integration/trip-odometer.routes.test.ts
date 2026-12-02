import { describe, it, expect, vi, beforeEach } from 'vitest';
import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { env } from '@/config/env.config.js';
import { createStaffOdometerRouter } from '@/modules/trip-odometer/routes/trip-odometer.routes.js';
import { TripOdometerController } from '@/modules/trip-odometer/controllers/trip-odometer.controller.js';
import { errorHandlerMiddleware } from '@/shared/middleware/error.handler.middleware.js';

function createStaffToken(role: string): string {
  return jwt.sign(
    {
      sub: 'adm-00000000-0000-0000-0000-000000000001',
      email: `${role.toLowerCase()}@hired.com`,
      role,
      isSuperAdmin: role === 'SUPER_ADMIN',
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '15m' }
  );
}

describe('Staff Odometer Routes RBAC', () => {
  const mockService = {
    recordStartOdometer: vi.fn(),
    recordEndOdometer: vi.fn(),
    submitExplanation: vi.fn(),
    getVerification: vi.fn(),
    listDiscrepancies: vi.fn(),
    resolveDiscrepancy: vi.fn(),
  };

  let app: express.Express;

  beforeEach(() => {
    vi.clearAllMocks();
    mockService.listDiscrepancies.mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 });
    mockService.getVerification.mockResolvedValue({
      tripId: 'trip-1',
      startOdometerReading: 10200,
      endOdometerReading: 10224,
      odometerDistanceKm: 24,
      gpsDistanceKm: 23.5,
      discrepancyPercent: 2.08,
      isDiscrepancyHeld: false,
    });
    mockService.resolveDiscrepancy.mockResolvedValue({ tripId: 'trip-1', isDiscrepancyHeld: false });

    app = express();
    app.use(express.json());
    const controller = new TripOdometerController(mockService as any);
    app.use('/api/v1/staff/odometer', createStaffOdometerRouter(controller));
    app.use(errorHandlerMiddleware);
  });

  it('allows ACCOUNTS to read discrepancies and trip odometer verification', async () => {
    const token = createStaffToken('ACCOUNTS');

    const listRes = await request(app)
      .get('/api/v1/staff/odometer/discrepancies')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    expect(listRes.body.success).toBe(true);

    const detailRes = await request(app)
      .get('/api/v1/staff/odometer/trip-1')
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.startOdometerReading).toBe(10200);
  });

  it('forbids ACCOUNTS from resolving odometer discrepancies', async () => {
    const token = createStaffToken('ACCOUNTS');

    const res = await request(app)
      .post('/api/v1/staff/odometer/trip-1/resolve')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'ACCEPT', resolutionNotes: 'Verified' });

    expect(res.status).toBe(403);
    expect(mockService.resolveDiscrepancy).not.toHaveBeenCalled();
  });

  it('allows ADMIN to resolve odometer discrepancies', async () => {
    const token = createStaffToken('ADMIN');

    const res = await request(app)
      .post('/api/v1/staff/odometer/trip-1/resolve')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'ACCEPT', resolutionNotes: 'Verified by Admin' });

    expect(res.status).toBe(200);
    expect(mockService.resolveDiscrepancy).toHaveBeenCalledTimes(1);
  });

  it('forbids HR from reading or resolving odometer records', async () => {
    const token = createStaffToken('HR');

    const listRes = await request(app)
      .get('/api/v1/staff/odometer/discrepancies')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(403);

    const detailRes = await request(app)
      .get('/api/v1/staff/odometer/trip-1')
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(403);

    const resolveRes = await request(app)
      .post('/api/v1/staff/odometer/trip-1/resolve')
      .set('Authorization', `Bearer ${token}`)
      .send({ action: 'ACCEPT', resolutionNotes: 'Attempt' });
    expect(resolveRes.status).toBe(403);
  });
});
