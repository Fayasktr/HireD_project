/**
 * ==============================================================================
 * Integration Tests: Admin Expenses API Routes (ADM-023 / US-055)
 * File: tests/integration/admin-expenses.routes.test.ts
 *
 * Verifies HTTP transport, RBAC auth, Zod validation, honeypot traps, and lifecycle
 * for In-Transit Trip Expense Audit & Receipt Approval/Rejection Desk.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminExpensesModule } from '../../src/modules/admin-expenses/index.js';
import { InMemoryAdminExpensesRepository } from '../helpers/in-memory-admin-expenses.repository.js';
import { AdminExpenseEntity } from '../../src/modules/admin-expenses/types/admin-expenses.types.js';
import { env } from '../../src/config/env.config.js';

describe('Admin Expenses API Routes Integration Tests (ADM-023 / US-055)', () => {
  let repository: InMemoryAdminExpensesRepository;
  let app: any;

  const jwtSecret =
    env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const superAdminId = 'a1111111-1111-4111-a111-111111111111';
  const dispatcherId = 'a2222222-2222-4222-a222-222222222222';
  const financeAdminId = 'a3333333-3333-4333-a333-333333333333';
  const driverId = 'd1111111-1111-4111-a111-111111111111';
  const tripId = 't1111111-1111-4111-a111-111111111111';
  const expenseId1 = 'e1111111-1111-4111-a111-111111111111';
  const expenseId2 = 'e2222222-2222-4222-a222-222222222222';

  const generateAdminToken = (sub: string, role = 'SUPER_ADMIN', isSuperAdmin = true) => {
    return jwt.sign(
      {
        sub,
        email: `${sub}@hired.com`,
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
        sub: driverId,
        phone: '+919876543210',
        role: 'DRIVER',
        isSuperAdmin: false,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  const createSampleExpense = (
    overrides: Partial<AdminExpenseEntity> = {}
  ): AdminExpenseEntity => ({
    id: expenseId1,
    tripId,
    driverId,
    type: 'TOLL',
    amount: '350.00',
    description: 'National Highway Fastag Toll',
    receiptPath: 'receipts/toll_01.jpg',
    status: 'SUBMITTED',
    approvedAmount: null,
    rejectionReason: null,
    reviewedBy: null,
    reviewedAt: null,
    auditNotes: null,
    createdAt: new Date('2026-10-21T09:00:00.000Z'),
    updatedAt: new Date('2026-10-21T09:00:00.000Z'),
    trip: {
      id: tripId,
      code: 'TRP-20261021-001',
      status: 'ONGOING',
      routeShortLabel: 'Ernakulam to Aluva',
      company: 'Speedy Couriers Ltd',
      pickupAddress: 'Ernakulam Wharf',
      dropAddress: 'Aluva Industrial Area',
      startedAt: new Date('2026-10-21T08:00:00.000Z'),
      completedAt: null,
    },
    driver: {
      id: driverId,
      driverCode: 'DRV-5001',
      fullName: 'Rahul Nair',
      phone: '+919876543210',
      vehicleType: 'VAN',
      vehicleNumber: 'KL-08-BB-2002',
    },
    reviewer: null,
    ...overrides,
  });

  beforeEach(() => {
    repository = new InMemoryAdminExpensesRepository();
    const adminExpensesModule = createAdminExpensesModule(repository);
    app = createApp({
      customAdminExpensesModule: adminExpensesModule,
    });
  });

  describe('Authentication, RBAC & Security Defenses', () => {
    it('returns 401 Unauthorized when Authorization header is missing', async () => {
      const res = await request(app).get('/api/v1/admin/expenses');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('returns 401 Unauthorized when token is invalid or malformed', async () => {
      const res = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', 'Bearer invalid-token-signature');
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('returns 403 Forbidden when accessed by non-admin role (e.g. DRIVER)', async () => {
      const driverToken = generateDriverToken();
      const res = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${driverToken}`);
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    });

    it('allows access for SUPER_ADMIN, DISPATCHER, and FINANCE_ADMIN', async () => {
      const superToken = generateAdminToken(superAdminId, 'SUPER_ADMIN');
      const resSuper = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${superToken}`);
      expect(resSuper.status).toBe(200);

      const dispatcherToken = generateAdminToken(dispatcherId, 'DISPATCHER', false);
      const resDispatcher = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${dispatcherToken}`);
      expect(resDispatcher.status).toBe(200);

      const financeToken = generateAdminToken(financeAdminId, 'FINANCE_ADMIN', false);
      const resFinance = await request(app)
        .get('/api/v1/admin/expenses')
        .set('Authorization', `Bearer ${financeToken}`);
      expect(resFinance.status).toBe(200);
    });

    it('blocks bot traffic when honeypot field is filled', async () => {
      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${expenseId1}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          website: 'http://spam-bot.com', // Honeypot field
          decision: 'APPROVED',
        });
      // Honeypot middleware rejects or returns 400
      expect(res.status).toBeGreaterThanOrEqual(400);
    });
  });

  describe('Zod Schema Validation & Boundary Defense', () => {
    it('returns 400 Bad Request when expense ID is not a valid UUID', async () => {
      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .get('/api/v1/admin/expenses/not-a-valid-uuid')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 Bad Request when query parameters violate schema', async () => {
      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .get('/api/v1/admin/expenses?status=INVALID_STATUS')
        .set('Authorization', `Bearer ${token}`);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 400 Bad Request when review payload contains unexpected fields (.strict())', async () => {
      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${expenseId1}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          decision: 'APPROVED',
          injectedField: 'malicious-data',
        });
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('End-to-End Expense Audit Desk Workflows', () => {
    it('lists trip expenses with query filtering, pagination, and status breakdown', async () => {
      repository.seedExpenses([
        createSampleExpense({ id: expenseId1, status: 'SUBMITTED', type: 'TOLL' }),
        createSampleExpense({
          id: expenseId2,
          status: 'APPROVED',
          type: 'FUEL',
          amount: '1200.00',
          approvedAmount: '1200.00',
        }),
      ]);

      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .get('/api/v1/admin/expenses?status=SUBMITTED&page=1&limit=10')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.expenses).toHaveLength(1);
      expect(res.body.data.expenses[0].id).toBe(expenseId1);
      expect(res.body.data.pagination.total).toBe(1);
      expect(res.body.data.summary.totalSubmitted).toBe(1);
      expect(res.body.data.summary.totalApproved).toBe(1);
    });

    it('fetches single expense details with enriched trip and driver metadata', async () => {
      const expense = createSampleExpense();
      repository.seedExpense(expense);

      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .get(`/api/v1/admin/expenses/${expenseId1}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.id).toBe(expenseId1);
      expect(res.body.data.trip.code).toBe('TRP-20261021-001');
      expect(res.body.data.driver.driverCode).toBe('DRV-5001');
    });

    it('returns 404 when single expense is not found', async () => {
      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .get('/api/v1/admin/expenses/00000000-0000-4000-a000-000000000000')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('successfully approves a submitted expense with default claimed amount', async () => {
      const expense = createSampleExpense({ amount: '350.00' });
      repository.seedExpense(expense);

      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${expenseId1}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          decision: 'APPROVED',
          auditNotes: 'Valid Fastag toll invoice verified with receipt photo.',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.status).toBe('APPROVED');
      expect(res.body.data.approvedAmount).toBe('350.00');
      expect(res.body.data.reviewedBy).toBe(superAdminId);
      expect(res.body.data.auditNotes).toBe(
        'Valid Fastag toll invoice verified with receipt photo.'
      );
    });

    it('successfully approves a submitted expense with partial approvedAmount', async () => {
      const expense = createSampleExpense({ amount: '500.00' });
      repository.seedExpense(expense);

      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${expenseId1}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          decision: 'APPROVED',
          approvedAmount: 400.0,
          auditNotes: 'Approved ₹400 based on standard toll rates; ₹100 disallowed.',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('APPROVED');
      expect(res.body.data.approvedAmount).toBe('400.00');
    });

    it('returns 400 Bad Request when approvedAmount exceeds claimed amount', async () => {
      const expense = createSampleExpense({ amount: '350.00' });
      repository.seedExpense(expense);

      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${expenseId1}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          decision: 'APPROVED',
          approvedAmount: 500.0,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('returns 409 Conflict when attempting to review an already reviewed expense', async () => {
      const expense = createSampleExpense({
        status: 'APPROVED',
        approvedAmount: '350.00',
      });
      repository.seedExpense(expense);

      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${expenseId1}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          decision: 'REJECTED',
          rejectionReason: 'Attempting second review on approved item',
        });

      expect(res.status).toBe(409);
      expect(res.body.success).toBe(false);
    });

    it('successfully rejects a submitted expense with mandatory rejection reason', async () => {
      const expense = createSampleExpense();
      repository.seedExpense(expense);

      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${expenseId1}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          decision: 'REJECTED',
          rejectionReason: 'Receipt was blurry and did not display vehicle registration number.',
        });

      expect(res.status).toBe(200);
      expect(res.body.data.status).toBe('REJECTED');
      expect(res.body.data.approvedAmount).toBeNull();
      expect(res.body.data.rejectionReason).toBe(
        'Receipt was blurry and did not display vehicle registration number.'
      );
      expect(res.body.data.reviewedBy).toBe(superAdminId);
    });

    it('returns 400 Bad Request when rejecting without rejectionReason', async () => {
      const expense = createSampleExpense();
      repository.seedExpense(expense);

      const token = generateAdminToken(superAdminId);
      const res = await request(app)
        .post(`/api/v1/admin/expenses/${expenseId1}/review`)
        .set('Authorization', `Bearer ${token}`)
        .send({
          decision: 'REJECTED',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});
