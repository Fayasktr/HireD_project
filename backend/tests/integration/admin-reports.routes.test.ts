/**
 * ==============================================================================
 * Integration Tests: Admin Reports API Routes (EPIC-17: ADM-040 to ADM-046)
 * File: tests/integration/admin-reports.routes.test.ts
 * Verifies HTTP transport, RBAC auth, Zod validation, and all 7 endpoints + aliases
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminReportsModule } from '../../src/modules/admin-reports/index.js';
import { InMemoryAdminReportsRepository } from '../helpers/in-memory-admin-reports.repository.js';
import { env } from '../../src/config/env.config.js';

describe('Admin Reports API Routes Integration Tests (EPIC-17: ADM-040 to ADM-046)', () => {
  let repository: InMemoryAdminReportsRepository;
  let app: any;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const generateAdminToken = (role = 'SUPER_ADMIN', isSuperAdmin = true) => {
    return jwt.sign(
      {
        sub: 'a0000000-0000-4000-a000-000000000001',
        email: 'admin@hired.com',
        role,
        isSuperAdmin,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  const generateDriverToken = () => {
    return jwt.sign(
      {
        sub: 'd0000000-0000-4000-a000-000000000001',
        phone: '+919876543210',
        role: 'DRIVER',
        isSuperAdmin: false,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  const generateCompanyToken = () => {
    return jwt.sign(
      {
        sub: 'c0000000-0000-4000-a000-000000000001',
        email: 'client@company.com',
        role: 'COMPANY_ADMIN',
        isSuperAdmin: false,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  beforeEach(() => {
    repository = new InMemoryAdminReportsRepository();
    const reportsModule = createAdminReportsModule(repository);
    app = createApp({ customAdminReportsModule: reportsModule });
  });

  // ============================================================================
  // RBAC & Authentication Guard Tests
  // ============================================================================
  describe('RBAC & Authentication Guard', () => {
    it('rejects unauthenticated requests with 401 Unauthorized', async () => {
      const res = await request(app).get('/api/v1/staff/reports/billing-issues');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects malformed token with 401 Unauthorized', async () => {
      const res = await request(app)
        .get('/api/v1/staff/reports/billing-issues')
        .set('Authorization', 'Bearer invalid.token.payload');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects DRIVER token with 403 Forbidden', async () => {
      const token = generateDriverToken();
      const res = await request(app)
        .get('/api/v1/staff/reports/billing-issues')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('rejects COMPANY_ADMIN token with 403 Forbidden', async () => {
      const token = generateCompanyToken();
      const res = await request(app)
        .get('/api/v1/staff/reports/billing-issues')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('allows SUPER_ADMIN role with 200 OK', async () => {
      const token = generateAdminToken('SUPER_ADMIN', true);
      const res = await request(app)
        .get('/api/v1/staff/reports/billing-issues')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('allows ADMIN role with 200 OK', async () => {
      const token = generateAdminToken('ADMIN', false);
      const res = await request(app)
        .get('/api/v1/staff/reports/trips-summary')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('allows ADMIN role with a distinct session', async () => {
      const token = generateAdminToken('ADMIN', false);
      const res = await request(app)
        .get('/api/v1/staff/reports/driver-payouts')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ============================================================================
  // Zod Validation & Security Guards
  // ============================================================================
  describe('Zod Validation & Defense-in-Depth', () => {
    const adminToken = generateAdminToken();

    it('rejects inverted date range (endDate < startDate) with 400', async () => {
      const res = await request(app)
        .get('/api/v1/staff/reports/billing-issues?startDate=2026-10-25&endDate=2026-10-10')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('endDate cannot be earlier than startDate');
    });

    it('rejects pagination limit exceeding 100 with 400', async () => {
      const res = await request(app)
        .get('/api/v1/staff/reports/billing-issues?limit=500')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('Limit cannot exceed 100');
    });

    it('rejects unknown query parameters due to .strict() mode', async () => {
      const res = await request(app)
        .get('/api/v1/staff/reports/billing-issues?unrecognizedParam=true')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('detects and blocks prototype pollution attempt with 400', async () => {
      const res = await request(app)
        .get('/api/v1/staff/reports/billing-issues?__proto__[polluted]=true')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('Prototype tampering detected');
    });
  });

  // ============================================================================
  // All 7 Endpoints & Route Aliases
  // ============================================================================
  describe('All 7 Endpoints & Canonical Aliases Execution', () => {
    const adminToken = generateAdminToken();

    // 1. ADM-040 (US-089): Billing Issues
    it('GET /billing-issues and alias /billing-discrepancies return 200', async () => {
      const res1 = await request(app)
        .get('/api/v1/staff/reports/billing-issues')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res1.status).toBe(200);
      expect(res1.body.data.summary).toBeDefined();
      expect(res1.body.data.pagination).toBeDefined();
      expect(res1.body.data.items).toBeDefined();

      const res2 = await request(app)
        .get('/api/v1/staff/reports/billing-discrepancies')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res2.status).toBe(200);
      expect(res2.body.data.summary).toEqual(res1.body.data.summary);
    });

    // 2. ADM-041 (US-090): Driver Delays
    it('GET /driver-delays returns 200 with summary and items', async () => {
      const res = await request(app)
        .get('/api/v1/staff/reports/driver-delays?minDelayMinutes=20&severity=ALL')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.summary.slaBreachRate).toBeDefined();
      expect(res.body.data.pagination.page).toBe(1);
    });

    // 3. ADM-042 (US-091): Client Performance & Volume
    it('GET /client-performance and aliases /client-volumes, /company-order-volume return 200', async () => {
      const res1 = await request(app)
        .get('/api/v1/staff/reports/client-performance')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res1.status).toBe(200);
      expect(res1.body.data.summary.overallPlatformCompletionRate).toBeDefined();

      const res2 = await request(app)
        .get('/api/v1/staff/reports/client-volumes')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res2.status).toBe(200);

      const res3 = await request(app)
        .get('/api/v1/staff/reports/company-order-volume')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res3.status).toBe(200);
    });

    it('scopes Operations client volume and reveals spend only with a price grant', async () => {
      const regionIds = ['11111111-1111-4111-8111-111111111111'];
      const completedAt = new Date('2026-11-12T08:00:00.000Z');
      const findCompanies = vi.spyOn(repository, 'findCompaniesForReports').mockResolvedValue([{
        id: 'company-1', companyName: 'Test Client', contactPerson: 'Test Contact',
        contactEmail: 'client@example.test', contactPhone: '', isActive: true,
        orders: [{
          id: 'order-1', code: 'ORD-1', status: 'COMPLETED', source: 'B2B_PORTAL',
          companyId: 'company-1', scheduledAt: completedAt, createdAt: completedAt, company: null,
          trip: { id: 'trip-1', code: 'TRP-1', status: 'CLOSED', outcome: 'COMPLETED', tripAmount: 1300, completedAt },
        }],
      }]);

      for (const canViewPrices of [false, true]) {
        const token = jwt.sign({
          sub: 'a0000000-0000-4000-a000-000000000001', role: 'OPERATIONS_EXECUTIVE', regionIds, canViewPrices,
        }, jwtSecret, { expiresIn: '15m' });
        const res = await request(app)
          .get('/api/v1/staff/reports/client-volumes')
          .set('Authorization', `Bearer ${token}`)
          .expect(200);
        expect(findCompanies).toHaveBeenLastCalledWith(expect.objectContaining({ regionIds }));
        expect(res.body.data.items[0]).toMatchObject({ totalOrders: 1, totalSpend: canViewPrices ? 1300 : 0 });
        expect(res.body.data.summary.totalPlatformRevenue).toBe(canViewPrices ? 1300 : 0);
      }
    });

    // 4. ADM-043 (US-092): Driver Payouts
    it('GET /driver-payouts returns 200 with financial summary', async () => {
      const res = await request(app)
        .get('/api/v1/staff/reports/driver-payouts?payoutStatus=ALL&sortBy=netPayable&sortOrder=desc')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res.status).toBe(200);
      expect(res.body.data.summary.totalNetPayable).toBeDefined();
      expect(res.body.data.summary.totalPendingSettlement).toBeDefined();
    });

    // 5. ADM-044 (US-093): Trips Summary Dashboard
    it('GET /trips-summary and alias /fleet-kpis return 200 with hourly breakdown', async () => {
      const res1 = await request(app)
        .get('/api/v1/staff/reports/trips-summary?date=2026-10-22')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res1.status).toBe(200);
      expect(res1.body.data.overview.fleetUtilizationRate).toBeDefined();
      expect(res1.body.data.hourlyActivity).toHaveLength(24);
      expect(res1.body.data.statusDistribution).toHaveLength(6);

      const res2 = await request(app)
        .get('/api/v1/staff/reports/fleet-kpis')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res2.status).toBe(200);
      expect(res2.body.data.overview).toBeDefined();
    });

    // 6. ADM-045 (US-094): Orders Summary
    it('GET /orders-summary and aliases /order-channels, /orders return 200 with channel breakdown', async () => {
      const res1 = await request(app)
        .get('/api/v1/staff/reports/orders-summary')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res1.status).toBe(200);
      expect(res1.body.data.channels).toHaveLength(2);
      expect(res1.body.data.statusBreakdown).toHaveLength(7);

      const res2 = await request(app)
        .get('/api/v1/staff/reports/order-channels')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res2.status).toBe(200);

      const res3 = await request(app)
        .get('/api/v1/staff/reports/orders')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res3.status).toBe(200);
    });

    // 7. ADM-046 (US-095): Driver Work Activity
    it('GET /driver-work-activity and aliases /driver-workload, /driver-work return 200 with driver shift report', async () => {
      const res1 = await request(app)
        .get('/api/v1/staff/reports/driver-work-activity')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res1.status).toBe(200);
      expect(res1.body.data.summary.totalDutyHoursLogged).toBeDefined();
      expect(res1.body.data.summary.averageSuccessRate).toBeDefined();

      const res2 = await request(app)
        .get('/api/v1/staff/reports/driver-workload')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res2.status).toBe(200);

      const res3 = await request(app)
        .get('/api/v1/staff/reports/driver-work')
        .set('Authorization', `Bearer ${adminToken}`);
      expect(res3.status).toBe(200);
    });
  });
});
