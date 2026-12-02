/**
 * ==============================================================================
 * Adversarial Integration & Security Penetration Test Suite
 * Domain: Operational Reports & Executive Dashboards (PRD A-13 / EPIC-17 / ADM-040 to ADM-046)
 * File: tests/integration/admin-reports.adversarial.test.ts
 *
 * Exhaustive attack vector testing covering 6 penetration test suites:
 * - Suite 1: Query Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 3: Extreme Mathematical Boundaries & Zero-Division Stress
 * - Suite 4: SQL Injection, Path Traversal & XSS Fuzzing in Query Filters
 * - Suite 5: Route Aliases & HTTP Method Invariants
 * - Suite 6: Deep Credential Leakage & Information Disclosure Audit
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminReportsModule } from '../../src/modules/admin-reports/index.js';
import { InMemoryAdminReportsRepository } from '../helpers/in-memory-admin-reports.repository.js';
import { env } from '../../src/config/env.config.js';
import {
  TripStatus,
  TripOutcome,
  OrderStatus,
  OrderSource,
  DriverStatus,
} from '@prisma/client';
import {
  RawTripReportEntity,
  RawOrderReportEntity,
  RawDriverReportEntity,
  RawCompanyReportEntity,
} from '../../src/modules/admin-reports/types/admin-reports.types.js';

describe('Adversarial QA & Security Penetration Suite: Admin Reports (EPIC-17: ADM-040 to ADM-046)', () => {
  let repository: InMemoryAdminReportsRepository;
  let app: any;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const defaultAdminId = 'a0000000-0000-4000-a000-000000000001';
  const defaultCompanyId = 'c0000000-0000-4000-a000-000000000001';
  const defaultDriverId = 'd0000000-0000-4000-a000-000000000001';
  const defaultOrderId = 'o0000000-0000-4000-a000-000000000001';
  const defaultTripId = 't0000000-0000-4000-a000-000000000001';

  // Helper: Generate signed JWT tokens
  const generateToken = (
    payloadOverrides: Record<string, any> = {},
    options: jwt.SignOptions = { expiresIn: '15m' },
    secret = jwtSecret
  ) => {
    return jwt.sign(
      {
        sub: defaultAdminId,
        email: 'admin.ops@hired.com',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
        ...payloadOverrides,
      },
      secret,
      options
    );
  };

  const adminToken = generateToken();

  const primaryEndpoints = [
    '/api/v1/staff/reports/billing-issues',
    '/api/v1/staff/reports/driver-delays',
    '/api/v1/staff/reports/client-performance',
    '/api/v1/staff/reports/driver-payouts',
    '/api/v1/staff/reports/trips-summary',
    '/api/v1/staff/reports/orders-summary',
    '/api/v1/staff/reports/driver-work-activity',
  ];

  const aliasPairs = [
    { primary: '/api/v1/staff/reports/billing-issues', alias: '/api/v1/staff/reports/billing-discrepancies' },
    { primary: '/api/v1/staff/reports/client-performance', alias: '/api/v1/staff/reports/client-volumes' },
    { primary: '/api/v1/staff/reports/client-performance', alias: '/api/v1/staff/reports/company-order-volume' },
    { primary: '/api/v1/staff/reports/trips-summary', alias: '/api/v1/staff/reports/fleet-kpis' },
    { primary: '/api/v1/staff/reports/orders-summary', alias: '/api/v1/staff/reports/order-channels' },
    { primary: '/api/v1/staff/reports/orders-summary', alias: '/api/v1/staff/reports/orders' },
    { primary: '/api/v1/staff/reports/driver-work-activity', alias: '/api/v1/staff/reports/driver-workload' },
    { primary: '/api/v1/staff/reports/driver-work-activity', alias: '/api/v1/staff/reports/driver-work' },
  ];

  // Helper: Seed sample data
  const createSampleDriver = (overrides: Partial<RawDriverReportEntity> = {}): RawDriverReportEntity => ({
    id: defaultDriverId,
    driverCode: 'DRV-1001',
    fullName: 'Rajesh Nair',
    phone: '+919876500001',
    status: DriverStatus.ACTIVE,
    vehicleType: 'MINI_TRUCK',
    vehicleNumber: 'KL-07-BB-1122',
    createdAt: new Date('2026-01-01T00:00:00Z'),
    trips: [],
    tripExpenses: [],
    ...overrides,
  });

  const createSampleCompany = (overrides: Partial<RawCompanyReportEntity> = {}): RawCompanyReportEntity => ({
    id: defaultCompanyId,
    companyName: 'Apex Intermodal Logistics',
    contactPerson: 'Suresh Kumar',
    contactEmail: 'billing@apexintermodal.com',
    contactPhone: '+919846112233',
    isActive: true,
    orders: [],
    ...overrides,
  });

  const createSampleOrder = (overrides: Partial<RawOrderReportEntity> = {}): RawOrderReportEntity => ({
    id: defaultOrderId,
    code: 'ORD-202610-001',
    status: OrderStatus.ACCEPTED,
    source: OrderSource.B2B_PORTAL,
    companyId: defaultCompanyId,
    scheduledAt: new Date('2026-10-22T08:00:00Z'),
    createdAt: new Date('2026-10-22T07:30:00Z'),
    company: {
      id: defaultCompanyId,
      companyName: 'Apex Intermodal Logistics',
      contactPerson: 'Suresh Kumar',
      contactEmail: 'billing@apexintermodal.com',
    },
    trip: null,
    ...overrides,
  });

  const createSampleTrip = (overrides: Partial<RawTripReportEntity> = {}): RawTripReportEntity => ({
    id: defaultTripId,
    code: 'TRP-202610-001',
    orderId: defaultOrderId,
    driverId: defaultDriverId,
    status: TripStatus.CLOSED,
    outcome: TripOutcome.COMPLETED,
    scheduledAt: new Date('2026-10-22T08:00:00Z'),
    startedAt: new Date('2026-10-22T08:05:00Z'),
    completedAt: new Date('2026-10-22T08:45:00Z'),
    endedAt: new Date('2026-10-22T08:45:00Z'),
    etaMinutes: 40,
    distanceKm: 18.5,
    tripAmount: 2500,
    walletCreditAmount: 2000,
    companyShareAmount: 500,
    driverSplitPercent: 80,
    companySplitPercent: 20,
    closedBy: null,
    payoutStatus: 'CREDITED',
    closureNote: null,
    pickupAddress: 'Willingdon Island, Kochi',
    dropAddress: 'Kalamassery, Kochi',
    routeShortLabel: 'Kochi Port -> Kalamassery',
    company: 'Apex Intermodal Logistics',
    driver: {
      id: defaultDriverId,
      driverCode: 'DRV-1001',
      fullName: 'Rajesh Nair',
      phone: '+919876500001',
      vehicleType: 'MINI_TRUCK',
      vehicleNumber: 'KL-07-BB-1122',
      status: DriverStatus.ACTIVE,
    },
    order: {
      id: defaultOrderId,
      code: 'ORD-202610-001',
      companyId: defaultCompanyId,
      source: OrderSource.B2B_PORTAL,
      status: OrderStatus.ACCEPTED,
      company: {
        id: defaultCompanyId,
        companyName: 'Apex Intermodal Logistics',
        contactPerson: 'Suresh Kumar',
        contactEmail: 'billing@apexintermodal.com',
      },
    },
    expenses: [],
    concerns: [],
    ...overrides,
  });

  beforeEach(() => {
    repository = new InMemoryAdminReportsRepository();
    const reportsModule = createAdminReportsModule(repository);
    app = createApp({ customAdminReportsModule: reportsModule });
  });

  // ============================================================================
  // SUITE 1: Query Parameter Boundary, Type Confusion & Prototype Tampering
  // ============================================================================
  describe('Suite 1: Query Parameter Boundary, Type Confusion & Prototype Tampering', () => {
    it('rejects inverted date ranges (endDate < startDate) with 400 VALIDATION_ERROR across all 7 endpoints', async () => {
      const invertedQuery = '?startDate=2026-10-25&endDate=2026-10-10';

      for (const endpoint of primaryEndpoints) {
        const res = await request(app)
          .get(`${endpoint}${invertedQuery}`)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
        expect(res.body.error.message).toContain('endDate cannot be earlier than startDate');
      }
    });

    it('rejects malformed date strings across all 7 endpoints with 400 VALIDATION_ERROR', async () => {
      const malformedDates = [
        'not-a-date',
        '2026/10/25',
        '25-10-2026',
        '2026-13-01',
        '2026-00-15',
        '2026-10-32',
        '2026-10-25T99:99:99Z',
      ];

      for (const invalidDate of malformedDates) {
        const res = await request(app)
          .get(`/api/v1/staff/reports/billing-issues?startDate=${encodeURIComponent(invalidDate)}`)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }

      // Check trips-summary specific date parameter format (YYYY-MM-DD)
      const resTrips = await request(app)
        .get('/api/v1/staff/reports/trips-summary?date=invalid-date-format')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resTrips.status).toBe(400);
      expect(resTrips.body.error.code).toBe('VALIDATION_ERROR');
      expect(resTrips.body.error.message).toContain('date must be in YYYY-MM-DD format');
    });

    it('rejects non-numeric strings in numeric query fields with 400 VALIDATION_ERROR', async () => {
      const testCases = [
        { endpoint: '/api/v1/staff/reports/billing-issues?page=abc' },
        { endpoint: '/api/v1/staff/reports/billing-issues?limit=xyz' },
        { endpoint: '/api/v1/staff/reports/billing-issues?minVariance=not-a-number' },
        { endpoint: '/api/v1/staff/reports/billing-issues?expenseThreshold=nan' },
        { endpoint: '/api/v1/staff/reports/driver-delays?minDelayMinutes=NaN' },
        { endpoint: '/api/v1/staff/reports/client-performance?minOrders=many' },
        { endpoint: '/api/v1/staff/reports/driver-work-activity?minTrips=ten' },
      ];

      for (const tc of testCases) {
        const res = await request(app)
          .get(tc.endpoint)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects floating-point pagination parameters with 400 VALIDATION_ERROR', async () => {
      const paginatedEndpoints = [
        '/api/v1/staff/reports/billing-issues',
        '/api/v1/staff/reports/driver-delays',
        '/api/v1/staff/reports/client-performance',
        '/api/v1/staff/reports/driver-payouts',
        '/api/v1/staff/reports/driver-work-activity',
      ];

      for (const endpoint of paginatedEndpoints) {
        const resPage = await request(app)
          .get(`${endpoint}?page=1.5`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resPage.status).toBe(400);
        expect(resPage.body.error.code).toBe('VALIDATION_ERROR');

        const resLimit = await request(app)
          .get(`${endpoint}?limit=20.5`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resLimit.status).toBe(400);
        expect(resLimit.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects zero and negative pagination parameters with 400 VALIDATION_ERROR', async () => {
      const paginatedEndpoints = [
        '/api/v1/staff/reports/billing-issues',
        '/api/v1/staff/reports/driver-delays',
        '/api/v1/staff/reports/client-performance',
        '/api/v1/staff/reports/driver-payouts',
        '/api/v1/staff/reports/driver-work-activity',
      ];

      for (const endpoint of paginatedEndpoints) {
        // Zero page
        const resZeroPage = await request(app)
          .get(`${endpoint}?page=0`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resZeroPage.status).toBe(400);
        expect(resZeroPage.body.error.code).toBe('VALIDATION_ERROR');

        // Negative page
        const resNegPage = await request(app)
          .get(`${endpoint}?page=-1`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resNegPage.status).toBe(400);
        expect(resNegPage.body.error.code).toBe('VALIDATION_ERROR');

        // Zero limit
        const resZeroLimit = await request(app)
          .get(`${endpoint}?limit=0`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resZeroLimit.status).toBe(400);
        expect(resZeroLimit.body.error.code).toBe('VALIDATION_ERROR');

        // Negative limit
        const resNegLimit = await request(app)
          .get(`${endpoint}?limit=-10`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resNegLimit.status).toBe(400);
        expect(resNegLimit.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects limit exceeding 100 with 400 VALIDATION_ERROR across paginated endpoints', async () => {
      const paginatedEndpoints = [
        '/api/v1/staff/reports/billing-issues',
        '/api/v1/staff/reports/driver-delays',
        '/api/v1/staff/reports/client-performance',
        '/api/v1/staff/reports/driver-payouts',
        '/api/v1/staff/reports/driver-work-activity',
      ];

      for (const endpoint of paginatedEndpoints) {
        const res101 = await request(app)
          .get(`${endpoint}?limit=101`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(res101.status).toBe(400);
        expect(res101.body.error.code).toBe('VALIDATION_ERROR');
        expect(res101.body.error.message).toContain('Limit cannot exceed 100');

        const res9999 = await request(app)
          .get(`${endpoint}?limit=9999`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(res9999.status).toBe(400);
        expect(res9999.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('rejects mass-assignment injection like ?isAdmin=true and ?role=SUPERADMIN with 400 VALIDATION_ERROR', async () => {
      for (const endpoint of primaryEndpoints) {
        const resAdmin = await request(app)
          .get(`${endpoint}?isAdmin=true`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resAdmin.status).toBe(400);
        expect(resAdmin.body.error.code).toBe('VALIDATION_ERROR');

        const resRole = await request(app)
          .get(`${endpoint}?role=SUPERADMIN`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resRole.status).toBe(400);
        expect(resRole.body.error.code).toBe('VALIDATION_ERROR');

        const resBoth = await request(app)
          .get(`${endpoint}?isAdmin=true&role=SUPER_ADMIN&isSuperAdmin=true`)
          .set('Authorization', `Bearer ${adminToken}`);
        expect(resBoth.status).toBe(400);
        expect(resBoth.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('detects and blocks prototype pollution attempts with 400 VALIDATION_ERROR without corrupting Object.prototype', async () => {
      const tamperingQueries = [
        '?__proto__[polluted]=true',
        '?constructor[prototype][polluted]=true',
        '?__proto__.polluted=true',
        '?a=1&__proto__[admin]=1',
      ];

      for (const query of tamperingQueries) {
        for (const endpoint of primaryEndpoints) {
          const res = await request(app)
            .get(`${endpoint}${query}`)
            .set('Authorization', `Bearer ${adminToken}`);

          expect(res.status).toBe(400);
          expect(res.body.success).toBe(false);
          expect(res.body.error.code).toBe('VALIDATION_ERROR');
          expect((Object.prototype as any).polluted).toBeUndefined();
          expect((Object.prototype as any).admin).toBeUndefined();
        }
      }
    });
  });

  // ============================================================================
  // SUITE 2: Authentication, Authorization & RBAC Attack Vectors
  // ============================================================================
  describe('Suite 2: Authentication, Authorization & RBAC Attack Vectors', () => {
    it('rejects missing Authorization header with 401 UNAUTHORIZED across all 7 endpoints', async () => {
      for (const endpoint of primaryEndpoints) {
        const res = await request(app).get(endpoint);
        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
        expect(res.body.error.message).toMatch(/sign in|Invalid credntials/i);
      }
    });

    it('rejects malformed token schemes (Basic, Token, empty Bearer) with 401 UNAUTHORIZED', async () => {
      const malformedHeaders = [
        'Basic dXNlcjpwYXNzd29yZA==',
        'Token random-hex-token-value',
        'Bearer',
        'Bearer ',
        'Bearer    ',
        'CustomAuth abcdef123456',
      ];

      for (const headerVal of malformedHeaders) {
        const res = await request(app)
          .get('/api/v1/staff/reports/billing-issues')
          .set('Authorization', headerVal);

        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
      }
    });

    it('rejects expired, forged, or tampered JWTs with 401 UNAUTHORIZED', async () => {
      // 1. Expired JWT
      const expiredToken = generateToken({}, { expiresIn: '-1s' });
      const resExpired = await request(app)
        .get('/api/v1/staff/reports/trips-summary')
        .set('Authorization', `Bearer ${expiredToken}`);
      expect(resExpired.status).toBe(401);
      expect(resExpired.body.error.code).toBe('UNAUTHORIZED');

      // 2. Forged signature (signed with attacker secret)
      const attackerSecret = 'malicious-attacker-secret-key-99999';
      const forgedToken = generateToken({}, { expiresIn: '15m' }, attackerSecret);
      const resForged = await request(app)
        .get('/api/v1/staff/reports/trips-summary')
        .set('Authorization', `Bearer ${forgedToken}`);
      expect(resForged.status).toBe(401);
      expect(resForged.body.error.code).toBe('UNAUTHORIZED');

      // 3. Tampered signature payload
      const parts = adminToken.split('.');
      const tamperedToken = `${parts[0]}.${parts[1]}.tamperedSignatureHere123`;
      const resTampered = await request(app)
        .get('/api/v1/staff/reports/trips-summary')
        .set('Authorization', `Bearer ${tamperedToken}`);
      expect(resTampered.status).toBe(401);
      expect(resTampered.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects privilege escalation from non-administrative roles (DRIVER, COMPANY_ADMIN, USER) with 403 FORBIDDEN across all 7 endpoints', async () => {
      const unauthorizedRoles = ['DRIVER', 'COMPANY_ADMIN', 'USER', 'GUEST', 'CUSTOMER_SUPPORT'];

      for (const role of unauthorizedRoles) {
        const nonAdminToken = generateToken({ role, isSuperAdmin: false });

        for (const endpoint of primaryEndpoints) {
          const res = await request(app)
            .get(endpoint)
            .set('Authorization', `Bearer ${nonAdminToken}`);

          expect(res.status).toBe(403);
          expect(res.body.success).toBe(false);
          expect(res.body.error.code).toBe('FORBIDDEN');
          expect(res.body.error.message).toContain('You do not have permission to do that');
        }
      }
    });

    it('authorizes ADMIN and SUPER_ADMIN roles with 200 OK across all 7 endpoints', async () => {
      const authorizedConfigs = [
        { role: 'SUPER_ADMIN', isSuperAdmin: true },
        { role: 'ADMIN', isSuperAdmin: false },
      ];

      for (const cfg of authorizedConfigs) {
        const token = generateToken(cfg);

        for (const endpoint of primaryEndpoints) {
          const res = await request(app)
            .get(endpoint)
            .set('Authorization', `Bearer ${token}`);

          expect(res.status).toBe(200);
          expect(res.body.success).toBe(true);
          expect(res.body.data).toBeDefined();
        }
      }
    });
  });

  // ============================================================================
  // SUITE 3: Extreme Mathematical Boundaries & Zero-Division Stress
  // ============================================================================
  describe('Suite 3: Extreme Mathematical Boundaries & Zero-Division Stress', () => {
    it('returns clean zero statistics without NaN, null, Infinity, or 500 error on a completely empty database across all 7 endpoints', async () => {
      repository.clear();

      for (const endpoint of primaryEndpoints) {
        const res = await request(app)
          .get(endpoint)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data).toBeDefined();

        // Deep verify no NaN, Infinity, -Infinity in JSON stringification
        const rawJson = JSON.stringify(res.body);
        expect(rawJson).not.toContain('NaN');
        expect(rawJson).not.toContain('Infinity');
        expect(rawJson).not.toContain('-Infinity');
      }

      // 1. Verify billing issues clean zero summary
      const resBilling = await request(app)
        .get('/api/v1/staff/reports/billing-issues')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resBilling.body.data.summary).toEqual({
        totalDiscrepancies: 0,
        totalVarianceAmount: 0,
        fareOverridesCount: 0,
        excessiveExpensesCount: 0,
        splitMismatchesCount: 0,
        adminClosuresCount: 0,
        distanceDiscrepanciesCount: 0,
        manualEvidenceHoldsCount: 0,
      });
      expect(resBilling.body.data.items).toEqual([]);
      expect(resBilling.body.data.pagination.total).toBe(0);

      // 2. Verify driver delays clean zero summary
      const resDelays = await request(app)
        .get('/api/v1/staff/reports/driver-delays')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resDelays.body.data.summary).toEqual({
        totalTripsEvaluated: 0,
        totalDelayedTrips: 0,
        slaBreachRate: 0,
        totalDelayMinutes: 0,
        averageDelayMinutes: 0,
        criticalDelaysCount: 0,
        incidentsCorrelatedCount: 0,
      });

      // 3. Verify client performance clean zero summary
      const resClients = await request(app)
        .get('/api/v1/staff/reports/client-performance')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resClients.body.data.summary).toEqual({
        totalClientsCount: 0,
        totalOrdersAllClients: 0,
        totalCompletedAllClients: 0,
        totalCancelledAllClients: 0,
        overallPlatformCompletionRate: 0,
        totalPlatformRevenue: 0,
      });

      // 4. Verify driver payouts clean zero summary
      const resPayouts = await request(app)
        .get('/api/v1/staff/reports/driver-payouts')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resPayouts.body.data.summary).toEqual({
        totalDriversActive: 0,
        totalTripsCompleted: 0,
        totalFixedSalaries: 0,
        totalGrossEarnings: 0,
        totalExpensesApproved: 0,
        totalNetPayable: 0,
        totalPaidOut: 0,
        totalPendingSettlement: 0,
        breakdownByType: {
          salaried: 0,
          commission: 0,
          outsourced: 0,
        },
      });

      // 5. Verify trips summary dashboard clean zero overview
      const resTrips = await request(app)
        .get('/api/v1/staff/reports/trips-summary')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resTrips.body.data.overview).toEqual({
        todayOrders: 0,
        inTransitCount: 0,
        assignedCount: 0,
        completedToday: 0,
        cancelledToday: 0,
        missedToday: 0,
        avgDurationMinutes: 0,
        activeDriversOnline: 0,
        totalFleetSize: 0,
        fleetUtilizationRate: 0,
      });
      expect(resTrips.body.data.hourlyActivity).toHaveLength(24);
      resTrips.body.data.hourlyActivity.forEach((bucket: any) => {
        expect(bucket.ordersCount).toBe(0);
        expect(bucket.completedCount).toBe(0);
        expect(bucket.inTransitCount).toBe(0);
      });
      expect(resTrips.body.data.statusDistribution).toHaveLength(6);
      resTrips.body.data.statusDistribution.forEach((dist: any) => {
        expect(dist.count).toBe(0);
        expect(dist.percentage).toBe(0);
      });

      // 6. Verify orders summary clean zero channels
      const resOrders = await request(app)
        .get('/api/v1/staff/reports/orders-summary')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resOrders.body.data.totalOrders).toBe(0);
      expect(resOrders.body.data.channels).toHaveLength(2);
      resOrders.body.data.channels.forEach((ch: any) => {
        expect(ch.totalOrders).toBe(0);
        expect(ch.percentage).toBe(0);
        expect(ch.completedOrders).toBe(0);
        expect(ch.cancelledOrders).toBe(0);
        expect(ch.conversionRate).toBe(0);
      });

      // 7. Verify driver work activity clean zero summary
      const resWork = await request(app)
        .get('/api/v1/staff/reports/driver-work-activity')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(resWork.body.data.summary).toEqual({
        totalDriversCount: 0,
        totalDutyHoursLogged: 0,
        totalKmDriven: 0,
        totalTripsExecuted: 0,
        averageTripsPerDriver: 0,
        averageDutyHoursPerDriver: 0,
        averageSuccessRate: 0,
      });
    });

    it('correctly calculates 100% cancellation scenario with completionRate 0.00% and cancellationRate 100.00%', async () => {
      const company = createSampleCompany();
      const cancelledTrip = createSampleTrip({
        status: TripStatus.CANCELLED,
        outcome: TripOutcome.CANCELLED,
        tripAmount: 1500,
      });
      const cancelledOrder = createSampleOrder({
        status: OrderStatus.CANCELLED,
        trip: {
          id: cancelledTrip.id,
          code: cancelledTrip.code,
          status: TripStatus.CANCELLED,
          outcome: TripOutcome.CANCELLED,
          tripAmount: 1500,
          completedAt: null,
        },
      });
      company.orders = [cancelledOrder];

      repository.seedCompanies([company]);
      repository.seedOrders([cancelledOrder]);
      repository.seedTrips([cancelledTrip]);

      const resClients = await request(app)
        .get('/api/v1/staff/reports/client-performance')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resClients.status).toBe(200);
      const client = resClients.body.data.items[0];
      expect(client.totalOrders).toBe(1);
      expect(client.completedOrders).toBe(0);
      expect(client.cancelledOrders).toBe(1);
      expect(client.completionRate).toBe(0);
      expect(client.cancellationRate).toBe(100);
      expect(client.totalSpend).toBe(0);
      expect(resClients.body.data.summary.overallPlatformCompletionRate).toBe(0);

      const resOrders = await request(app)
        .get('/api/v1/staff/reports/orders-summary')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resOrders.status).toBe(200);
      const portalChannel = resOrders.body.data.channels.find(
        (c: any) => c.channel === OrderSource.B2B_PORTAL
      );
      expect(portalChannel.totalOrders).toBe(1);
      expect(portalChannel.completedOrders).toBe(0);
      expect(portalChannel.cancelledOrders).toBe(1);
      expect(portalChannel.conversionRate).toBe(0);
    });

    it('handles fleet utilization with 0 active drivers and 0 total fleet size without division by zero crash', async () => {
      repository.clear();
      repository.setActiveDriversCount(0);

      const res = await request(app)
        .get('/api/v1/staff/reports/trips-summary')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.data.overview.activeDriversOnline).toBe(0);
      expect(res.body.data.overview.totalFleetSize).toBe(0);
      expect(res.body.data.overview.fleetUtilizationRate).toBe(0);
    });

    it('strictly enforces 2-decimal financial rounding and prevents floating point arithmetic creep', async () => {
      const company = createSampleCompany();
      const driver = createSampleDriver();

      // Trip with fractional amounts and split percentages
      const fractionalTrip = createSampleTrip({
        tripAmount: 2500.333333,
        walletCreditAmount: 2000.266667,
        companyShareAmount: 500.066667,
        driverSplitPercent: 80.0,
        companySplitPercent: 20.0,
      });

      driver.trips = [fractionalTrip];
      driver.tripExpenses = [
        { id: 'exp-1', amount: 150.333333, type: 'TOLL', createdAt: new Date() },
      ];

      repository.seedCompanies([company]);
      repository.seedDrivers([driver]);
      repository.seedTrips([fractionalTrip]);

      const resPayouts = await request(app)
        .get('/api/v1/staff/reports/driver-payouts')
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resPayouts.status).toBe(200);
      const payoutItem = resPayouts.body.data.items[0];
      // Assert gross earnings rounded to 2 decimals
      expect(payoutItem.grossTripEarnings).toBe(2000.27);
      expect(payoutItem.expensesReimbursed).toBe(150.33);
      expect(payoutItem.netPayable).toBe(2150.60);

      // Verify no floating point representation artifacts like 2150.5999999999995
      const netPayableStr = payoutItem.netPayable.toString();
      const decimalPart = netPayableStr.split('.')[1] || '';
      expect(decimalPart.length).toBeLessThanOrEqual(2);
    });
  });

  // ============================================================================
  // SUITE 4: SQL Injection, Path Traversal & XSS Fuzzing in Query Filters
  // ============================================================================
  describe('Suite 4: SQL Injection, Path Traversal & XSS Fuzzing in Query Filters', () => {
    const maliciousPayloads = [
      "' OR '1'='1",
      "'; DROP TABLE trips; --",
      "1' UNION SELECT 1,2,3--",
      '<script>alert("xss")</script>',
      '<img src=x onerror=alert(1)>',
      '../../../../etc/passwd',
      '..\\..\\windows\\system32',
      'admin\'--',
    ];

    it('rejects SQL injection, XSS, and path traversal in companyId with 400 VALIDATION_ERROR (invalid UUID)', async () => {
      const endpointsWithCompanyId = [
        '/api/v1/staff/reports/billing-issues',
        '/api/v1/staff/reports/client-performance',
        '/api/v1/staff/reports/orders-summary',
      ];

      for (const payload of maliciousPayloads) {
        for (const endpoint of endpointsWithCompanyId) {
          const res = await request(app)
            .get(`${endpoint}?companyId=${encodeURIComponent(payload)}`)
            .set('Authorization', `Bearer ${adminToken}`);

          expect(res.status).toBe(400);
          expect(res.body.success).toBe(false);
          expect(res.body.error.code).toBe('VALIDATION_ERROR');
          expect(res.body.error.message).toContain('companyId must be a valid UUID');
        }
      }
    });

    it('rejects SQL injection, XSS, and path traversal in driverId with 400 VALIDATION_ERROR (invalid UUID)', async () => {
      const endpointsWithDriverId = [
        '/api/v1/staff/reports/billing-issues',
        '/api/v1/staff/reports/driver-delays',
        '/api/v1/staff/reports/driver-payouts',
        '/api/v1/staff/reports/driver-work-activity',
      ];

      for (const payload of maliciousPayloads) {
        for (const endpoint of endpointsWithDriverId) {
          const res = await request(app)
            .get(`${endpoint}?driverId=${encodeURIComponent(payload)}`)
            .set('Authorization', `Bearer ${adminToken}`);

          expect(res.status).toBe(400);
          expect(res.body.success).toBe(false);
          expect(res.body.error.code).toBe('VALIDATION_ERROR');
          expect(res.body.error.message).toContain('driverId must be a valid UUID');
        }
      }
    });

    it('safely handles regex meta-characters, ReDoS patterns, and null bytes in vehicleType string filter', async () => {
      const fuzzStrings = [
        '.*',
        '^.*$',
        '(a+)+$', // Classic ReDoS pattern
        'MINI\0TRUCK', // Null byte attempt
        '<script>alert(1)</script>',
        "' OR '1'='1",
      ];

      for (const str of fuzzStrings) {
        const res = await request(app)
          .get(`/api/v1/staff/reports/driver-work-activity?vehicleType=${encodeURIComponent(str)}`)
          .set('Authorization', `Bearer ${adminToken}`);

        // Must respond cleanly with either 200 OK or 400 validation error, never 500 internal server error
        expect([200, 400]).toContain(res.status);
        if (res.status === 200) {
          expect(res.body.success).toBe(true);
          expect(res.body.data.items).toEqual([]);
        }
      }
    });
  });

  // ============================================================================
  // SUITE 5: Route Aliases & HTTP Method Invariants
  // ============================================================================
  describe('Suite 5: Route Aliases & HTTP Method Invariants', () => {
    beforeEach(() => {
      // Seed rich test dataset to verify identical responses between canonical paths and aliases
      const driver = createSampleDriver();
      const company = createSampleCompany();
      const trip = createSampleTrip();
      const order = createSampleOrder({ trip: { id: trip.id, code: trip.code, status: trip.status, outcome: trip.outcome, tripAmount: trip.tripAmount, completedAt: trip.completedAt } });

      driver.trips = [trip];
      company.orders = [order];

      repository.seedDrivers([driver]);
      repository.seedCompanies([company]);
      repository.seedOrders([order]);
      repository.seedTrips([trip]);
    });

    it('verifies all 8 route aliases return identical summary data structure to primary endpoints', async () => {
      for (const pair of aliasPairs) {
        const resPrimary = await request(app)
          .get(pair.primary)
          .set('Authorization', `Bearer ${adminToken}`);

        const resAlias = await request(app)
          .get(pair.alias)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(resPrimary.status).toBe(200);
        expect(resAlias.status).toBe(200);

        // Assert response payloads match exactly
        if (resPrimary.body.data.summary) {
          expect(resAlias.body.data.summary).toEqual(resPrimary.body.data.summary);
        } else if (resPrimary.body.data.overview) {
          expect(resAlias.body.data.overview).toEqual(resPrimary.body.data.overview);
        } else if (resPrimary.body.data.channels) {
          expect(resAlias.body.data.channels).toEqual(resPrimary.body.data.channels);
        }
      }
    });

    it('strictly disallows POST, PUT, DELETE, and PATCH methods across all report routes returning 404 or 405 without executing handlers', async () => {
      const httpMethods = ['post', 'put', 'delete', 'patch'] as const;

      for (const endpoint of primaryEndpoints) {
        for (const method of httpMethods) {
          const res = await (request(app) as any)
            [method](endpoint)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ test: 'mutation' });

          expect([404, 405]).toContain(res.status);
        }
      }

      for (const pair of aliasPairs) {
        for (const method of httpMethods) {
          const res = await (request(app) as any)
            [method](pair.alias)
            .set('Authorization', `Bearer ${adminToken}`)
            .send({ test: 'mutation' });

          expect([404, 405]).toContain(res.status);
        }
      }
    });
  });

  // ============================================================================
  // SUITE 6: Deep Credential Leakage & Information Disclosure Audit
  // ============================================================================
  describe('Suite 6: Deep Credential Leakage & Information Disclosure Audit', () => {
    function assertNoCredentialLeakage(obj: any): void {
      if (!obj || typeof obj !== 'object') return;

      const forbiddenKeys = [
        'password',
        'passwordhash',
        'tokenhash',
        'resettoken',
        'salt',
        'secret',
        'privatekey',
        'accesssecret',
        'refreshtoken',
      ];

      for (const [key, value] of Object.entries(obj)) {
        const lowerKey = key.toLowerCase();
        for (const forbidden of forbiddenKeys) {
          expect(lowerKey).not.toContain(forbidden);
        }

        if (typeof value === 'string') {
          // Assert Argon2 hashes never leak
          expect(value).not.toMatch(/^\$argon2[id]?\$/);
          // Assert raw 64-char hex token hashes never leak
          if (value.length === 64 && /^[0-9a-f]{64}$/i.test(value)) {
            throw new Error(`Potential credential/token hash leak detected in field '${key}': ${value}`);
          }
        } else if (typeof value === 'object') {
          assertNoCredentialLeakage(value);
        }
      }
    }

    it('ensures zero credential, password hash, salt, or token leakage across all 7 report responses', async () => {
      // Seed full data
      const driver = createSampleDriver();
      const company = createSampleCompany();
      const trip = createSampleTrip({
        expenses: [
          { id: 'exp-1', amount: 1200, type: 'REPAIR', description: 'Emergency engine oil', createdAt: new Date() },
        ],
        concerns: [
          { id: 'con-1', type: 'DELAY', reason: 'Heavy traffic at toll gate', status: 'RESOLVED', description: 'Delayed 45 min', createdAt: new Date() },
        ],
      });
      const order = createSampleOrder({
        trip: {
          id: trip.id,
          code: trip.code,
          status: trip.status,
          outcome: trip.outcome,
          tripAmount: trip.tripAmount,
          completedAt: trip.completedAt,
        },
      });

      driver.trips = [trip];
      company.orders = [order];

      repository.seedDrivers([driver]);
      repository.seedCompanies([company]);
      repository.seedOrders([order]);
      repository.seedTrips([trip]);

      for (const endpoint of primaryEndpoints) {
        const res = await request(app)
          .get(endpoint)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        assertNoCredentialLeakage(res.body);
      }

      for (const pair of aliasPairs) {
        const res = await request(app)
          .get(pair.alias)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        assertNoCredentialLeakage(res.body);
      }
    });
  });
});
