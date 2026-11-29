import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { TripCategory, TripEntityType, TripPayoutHoldStatus, TripStatus } from '@prisma/client';
import { createApp } from '../src/app.js';
import { env } from '../src/config/env.config.js';
import {
  AdminDashboardService,
  buildIstDateWindow,
  type IAdminDashboardRepository,
  type RawDashboardTripRecord,
} from '../src/modules/admin-dashboard/index.js';
import { AdminDashboardController } from '../src/modules/admin-dashboard/controllers/admin-dashboard.controller.js';
import { createAdminDashboardModuleRouter } from '../src/modules/admin-dashboard/routes/admin-dashboard.routes.js';

const REGION_NCR = '11111111-1111-4111-8111-111111111111';
const REGION_MUM = '22222222-2222-4222-8222-222222222222';

function signStaffToken(payload: {
  sub: string;
  role: string;
  regionIds?: string[];
  canViewPrices?: boolean;
}) {
  const secret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';
  return jwt.sign(payload, secret, { expiresIn: '15m' });
}

function makeMockRepo(): IAdminDashboardRepository {
  return {
    getOperationsSummary: vi.fn().mockResolvedValue({
      todaysOrders: 14,
      activeTrips: 6,
      delayedTrips: 2,
      availableDrivers: 18,
      pendingOrders: 3,
      heldCreditOrders: 1,
      completedTripsToday: 5,
    }),
    getHrSummary: vi.fn().mockResolvedValue({
      driverLeads: 9,
      pendingDocVerification: 4,
      underReviewLeads: 5,
      availableDrivers: 18,
      pendingLeaveRequests: 3,
    }),
    getFinanceSummary: vi.fn().mockResolvedValue({
      pendingStatements: 2,
      payoutsHeldCount: 3,
      creditWarningCompanies: 2,
      creditExceededCompanies: 1,
      unbilledB2cTrips: 4,
      totalCreditExposure: 125000,
    }),
    getGovernanceSummary: vi.fn().mockResolvedValue({
      pendingApprovals: 5,
      overdueEscalations: 1,
      pendingBackdatedReviews: 2,
    }),
    getAlertCounts: vi.fn().mockResolvedValue({
      delayedTrips: 2,
      odometerDiscrepancies: 3,
      awaitingDistanceVerification: 1,
      missingGpsOrEvidence: 1,
      openDriverConcerns: 2,
      pendingLeaveRequests: 3,
      overdueEscalations: 1,
      pendingApprovals: 5,
      pendingBackdatedReviews: 2,
      creditWarningCompanies: 2,
      creditExceededCompanies: 1,
      heldCreditOrders: 1,
      pendingDriverOnboarding: 4,
    }),
    listDashboardTrips: vi.fn().mockResolvedValue({
      total: 1,
      items: [
        {
          id: 'trip-1',
          code: 'TRP-2026-001',
          entityType: TripEntityType.B2B,
          category: TripCategory.DELIVERY,
          b2cType: null,
          company: 'Acme Motors',
          scheduledAt: new Date('2026-11-27T04:00:00.000Z'),
          status: TripStatus.ONGOING,
          isBackdated: false,
          manualEvidence: false,
          backdatedApprovedById: null,
          backdatedRejectedById: null,
          pickupRegionId: REGION_NCR,
          pickupRegion: { name: 'NCR' },
          driver: { driverCode: 'DRV-01', user: { fullName: 'Ramesh Kumar' } },
          route: { pickupAddress: 'Noida Yard', dropAddress: 'Gurugram Hub', etaMinutes: 45 },
          execution: {
            startOdometerReading: 1000,
            endOdometerReading: 1040,
            startOdometerPhotoPath: 'start.jpg',
            endOdometerPhotoPath: 'end.jpg',
            discrepancyPercent: 14.5,
            gpsSignalPoor: false,
          },
          odometerVerification: {
            isDiscrepancyHeld: true,
            discrepancyPercent: 14.5,
            resolvedAt: null,
          },
          commercial: {
            tripAmount: 2450,
            payoutHoldStatus: TripPayoutHoldStatus.PENDING_REVIEW,
          },
          concerns: [{ id: 'con-1' }],
        } satisfies RawDashboardTripRecord,
      ],
    }),
    getDriverAvailabilitySummary: vi.fn().mockResolvedValue({
      totalActiveDrivers: 30,
      available: 18,
      unavailable: 4,
      notMarked: 8,
      pendingLeaveRequests: 3,
      escalatedLeaveRequests: 1,
    }),
  };
}

describe('Admin Dashboard Module (Phase 2 Role-Based Operations)', () => {
  let repo: IAdminDashboardRepository;
  let service: AdminDashboardService;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repo = makeMockRepo();
    service = new AdminDashboardService(repo);
    const controller = new AdminDashboardController(service);
    const router = createAdminDashboardModuleRouter(controller);
    app = createApp({
      customAdminDashboardModule: { router, service, controller },
    });
  });

  it('computes accurate IST day window boundaries (UTC+05:30)', () => {
    const window = buildIstDateWindow('2026-11-27');
    expect(window.dateStr).toBe('2026-11-27');
    expect(window.startUtc.toISOString()).toBe('2026-11-26T18:30:00.000Z');
    expect(window.endUtc.toISOString()).toBe('2026-11-27T18:29:59.999Z');
  });

  it('returns all sections for SUPER_ADMIN across all regions', async () => {
    const token = signStaffToken({ sub: 'sa-1', role: 'SUPER_ADMIN' });
    const res = await request(app)
      .get('/api/v1/staff/dashboard/overview?date=2026-11-27')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('SUPER_ADMIN');
    expect(res.body.data.canViewPrices).toBe(true);
    expect(res.body.data.regionScope.mode).toBe('ALL');
    expect(res.body.data.summary.operations.todaysOrders).toBe(14);
    expect(res.body.data.summary.hr.driverLeads).toBe(9);
    expect(res.body.data.summary.finance.totalCreditExposure).toBe(125000);
    expect(res.body.data.summary.governance.pendingApprovals).toBe(5);
  });

  it('strips financial and HR sections from OPERATIONS_EXECUTIVE overview and alerts', async () => {
    const token = signStaffToken({
      sub: 'ops-1',
      role: 'OPERATIONS_EXECUTIVE',
      regionIds: [REGION_NCR],
      canViewPrices: false,
    });

    const [overviewRes, alertsRes] = await Promise.all([
      request(app)
        .get('/api/v1/staff/dashboard/overview?date=2026-11-27')
        .set('Authorization', `Bearer ${token}`),
      request(app)
        .get('/api/v1/staff/dashboard/alerts?date=2026-11-27')
        .set('Authorization', `Bearer ${token}`),
    ]);

    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.canViewPrices).toBe(false);
    expect(overviewRes.body.data.summary.operations).toBeDefined();
    expect(overviewRes.body.data.summary.finance).toBeUndefined();
    expect(overviewRes.body.data.summary.hr).toBeUndefined();
    expect(overviewRes.body.data.summary.governance).toBeUndefined();

    expect(alertsRes.status).toBe(200);
    const alertTypes = alertsRes.body.data.items.map((i: { type: string }) => i.type);
    expect(alertTypes).toContain('DELAYED_TRIPS');
    expect(alertTypes).toContain('ODOMETER_DISCREPANCIES');
    expect(alertTypes).not.toContain('CREDIT_LIMIT_WARNINGS');
    expect(alertTypes).not.toContain('HELD_CREDIT_ORDERS');
    expect(alertTypes).not.toContain('PENDING_LEAVE_REQUESTS');
  });

  it('masks tripAmount for OPERATIONS_EXECUTIVE without canViewPrices, and exposes it when granted', async () => {
    const restrictedToken = signStaffToken({
      sub: 'ops-1',
      role: 'OPERATIONS_EXECUTIVE',
      regionIds: [REGION_NCR],
      canViewPrices: false,
    });
    const grantedToken = signStaffToken({
      sub: 'ops-2',
      role: 'OPERATIONS_EXECUTIVE',
      regionIds: [REGION_NCR],
      canViewPrices: true,
    });

    const restrictedRes = await request(app)
      .get('/api/v1/staff/dashboard/trips?date=2026-11-27')
      .set('Authorization', `Bearer ${restrictedToken}`);

    expect(restrictedRes.status).toBe(200);
    expect(restrictedRes.body.data.items[0].tripAmount).toBeUndefined();
    expect(restrictedRes.body.data.items[0].isDelayed).toBe(true);
    expect(restrictedRes.body.data.items[0].distanceVerificationStatus).toBe('DISCREPANCY_HELD');
    expect(restrictedRes.body.data.items[0].evidenceReviewStatus).toBe('HELD_FOR_REVIEW');

    const grantedRes = await request(app)
      .get('/api/v1/staff/dashboard/trips?date=2026-11-27')
      .set('Authorization', `Bearer ${grantedToken}`);

    expect(grantedRes.status).toBe(200);
    expect(grantedRes.body.data.items[0].tripAmount).toBe(2450);
  });

  it('forbids HR from accessing /trips and strips financial data from HR overview', async () => {
    const hrToken = signStaffToken({
      sub: 'hr-1',
      role: 'HR',
      regionIds: [REGION_NCR],
    });

    const [overviewRes, tripsRes, availRes] = await Promise.all([
      request(app)
        .get('/api/v1/staff/dashboard/overview?date=2026-11-27')
        .set('Authorization', `Bearer ${hrToken}`),
      request(app)
        .get('/api/v1/staff/dashboard/trips?date=2026-11-27')
        .set('Authorization', `Bearer ${hrToken}`),
      request(app)
        .get('/api/v1/staff/dashboard/driver-availability?date=2026-11-27')
        .set('Authorization', `Bearer ${hrToken}`),
    ]);

    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.summary.hr).toBeDefined();
    expect(overviewRes.body.data.summary.finance).toBeUndefined();
    expect(overviewRes.body.data.summary.operations).toBeUndefined();

    expect(tripsRes.status).toBe(403);
    expect(availRes.status).toBe(200);
    expect(availRes.body.data.available).toBe(18);
  });

  it('enforces region isolation and returns 403 when requesting an unassigned region', async () => {
    const adminToken = signStaffToken({
      sub: 'adm-1',
      role: 'ADMIN',
      regionIds: [REGION_NCR],
    });

    const forbiddenRes = await request(app)
      .get(`/api/v1/staff/dashboard/overview?regionId=${REGION_MUM}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(forbiddenRes.status).toBe(403);

    const allowedRes = await request(app)
      .get(`/api/v1/staff/dashboard/overview?regionId=${REGION_NCR}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(allowedRes.status).toBe(200);
    expect(repo.getOperationsSummary).toHaveBeenCalledWith(
      [REGION_NCR],
      expect.any(Object),
      expect.any(Date)
    );
  });

  it('returns zeroed overview and empty alerts when non-super-admin has no assigned regions', async () => {
    const unassignedToken = signStaffToken({
      sub: 'adm-empty',
      role: 'ADMIN',
      regionIds: [],
    });

    const res = await request(app)
      .get('/api/v1/admin/dashboard/overview')
      .set('Authorization', `Bearer ${unassignedToken}`);

    expect(res.status).toBe(200);
    expect(res.body.data.regionScope.mode).toBe('EMPTY');
    expect(res.body.data.summary.operations.todaysOrders).toBe(0);
    expect(repo.getOperationsSummary).not.toHaveBeenCalled();
  });

  it('rejects unknown query fields via Zod .strict() and forwards includeCompleted=false by default', async () => {
    const token = signStaffToken({ sub: 'sa-1', role: 'SUPER_ADMIN' });

    const invalidRes = await request(app)
      .get('/api/v1/staff/dashboard/trips?unknownField=1')
      .set('Authorization', `Bearer ${token}`);

    expect(invalidRes.status).toBe(400);

    const defaultRes = await request(app)
      .get('/api/v1/staff/dashboard/trips?date=2026-11-27')
      .set('Authorization', `Bearer ${token}`);

    expect(defaultRes.status).toBe(200);
    expect(defaultRes.body.data.includeCompleted).toBe(false);
    expect(repo.listDashboardTrips).toHaveBeenCalledWith(
      undefined,
      expect.any(Object),
      expect.objectContaining({ includeCompleted: false, page: 1, limit: 20 }),
      expect.any(Date)
    );
  });

  it('forbids ACCOUNTS from /driver-availability while allowing /overview and /trips with prices', async () => {
    const accountsToken = signStaffToken({
      sub: 'acc-1',
      role: 'ACCOUNTS',
      regionIds: [REGION_NCR],
    });

    const [overviewRes, tripsRes, availRes] = await Promise.all([
      request(app)
        .get('/api/v1/staff/dashboard/overview')
        .set('Authorization', `Bearer ${accountsToken}`),
      request(app)
        .get('/api/v1/staff/dashboard/trips')
        .set('Authorization', `Bearer ${accountsToken}`),
      request(app)
        .get('/api/v1/staff/dashboard/driver-availability')
        .set('Authorization', `Bearer ${accountsToken}`),
    ]);

    expect(overviewRes.status).toBe(200);
    expect(overviewRes.body.data.summary.finance).toBeDefined();
    expect(overviewRes.body.data.summary.operations).toBeUndefined();
    expect(overviewRes.body.data.summary.hr).toBeUndefined();
    expect(tripsRes.status).toBe(200);
    expect(tripsRes.body.data.items[0].tripAmount).toBe(2450);
    expect(availRes.status).toBe(403);
  });

  it('excludes operations and HR alerts (delayed trips, driver concerns, leave) for ACCOUNTS', async () => {
    const accountsToken = signStaffToken({
      sub: 'acc-1',
      role: 'ACCOUNTS',
      regionIds: [REGION_NCR],
    });

    const res = await request(app)
      .get('/api/v1/staff/dashboard/alerts')
      .set('Authorization', `Bearer ${accountsToken}`);

    expect(res.status).toBe(200);
    const alertTypes = (res.body.data.items as Array<{ type: string }>).map((item) => item.type);
    expect(alertTypes).not.toContain('DELAYED_TRIPS');
    expect(alertTypes).not.toContain('MISSING_GPS_OR_EVIDENCE');
    expect(alertTypes).not.toContain('OPEN_DRIVER_CONCERNS');
    expect(alertTypes).not.toContain('PENDING_LEAVE_REQUESTS');
    expect(alertTypes).not.toContain('PENDING_DRIVER_ONBOARDING');
    expect(alertTypes).toContain('AWAITING_DISTANCE_VERIFICATION');
    expect(alertTypes).toContain('CREDIT_LIMIT_WARNINGS');
    expect(alertTypes).toContain('PENDING_APPROVALS');
  });
});
