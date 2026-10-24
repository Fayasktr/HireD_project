/**
 * ==============================================================================
 * Integration Tests: Admin Orders Attempt Tree API Routes (ADM-022 / US-052)
 * File: tests/integration/admin-orders.attempts.routes.test.ts
 *
 * Validates HTTP transport for GET /api/v1/admin/orders/:id/attempts:
 * RBAC authentication (401/403), UUID path validation (400), 404 Not Found,
 * empty tree response, full tree reconstruction, and standard JSON envelope.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminOrdersModule } from '../../src/modules/admin-orders/index.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import { OrderAttemptTreeDbRecord } from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { env } from '../../src/config/env.config.js';

describe('Admin Orders Attempt Tree Routes Integration Tests (ADM-022 / US-052)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const validOrderId = 'a1111111-1111-1111-1111-111111111111';
  const emptyOrderId = 'b2222222-2222-2222-2222-222222222222';
  const nonExistentOrderId = '00000000-0000-0000-0000-000000000404';
  const companyId = 'c1111111-1111-1111-1111-111111111111';
  const driverId = 'd1111111-1111-1111-1111-111111111111';
  const vehicleId = 'v1111111-1111-1111-1111-111111111111';

  const generateToken = (payload: Record<string, unknown>) => {
    return jwt.sign(payload, jwtSecret, { expiresIn: '15m' });
  };

  const superAdminToken = generateToken({
    sub: 'usr-admin-1',
    role: 'SUPER_ADMIN',
    isSuperAdmin: true,
  });

  const dispatcherToken = generateToken({
    sub: 'usr-dispatcher-1',
    role: 'DISPATCHER',
  });

  const financeAdminToken = generateToken({
    sub: 'usr-finance-1',
    role: 'FINANCE_ADMIN',
  });

  const driverToken = generateToken({
    sub: 'usr-driver-1',
    role: 'DRIVER',
  });

  const companyAdminToken = generateToken({
    sub: 'usr-comp-1',
    role: 'COMPANY_ADMIN',
  });

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repository);
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    // Seed empty attempts order
    const emptyOrder: OrderAttemptTreeDbRecord = {
      id: emptyOrderId,
      code: 'ORD-20261023-EMPTY',
      status: 'RECEIVED',
      createdAt: new Date('2026-10-23T08:00:00.000Z'),
      scheduledAt: new Date('2026-10-23T10:00:00.000Z'),
      pickupAddress: 'Kochi Port, Kochi',
      dropAddress: 'Aluva Hub, Aluva',
      pickupLatitude: 9.96,
      pickupLongitude: 76.26,
      dropLatitude: 10.1,
      dropLongitude: 76.35,
      company: { id: companyId, companyName: 'Oceanic Shipping Corp' },
      vehicle: null,
      trip: null,
    };
    repository.seedAttemptTreeRecord(emptyOrder);

    // Seed full execution tree order
    const fullOrder: OrderAttemptTreeDbRecord = {
      id: validOrderId,
      code: 'ORD-20261023-FULL',
      status: 'ACCEPTED',
      createdAt: new Date('2026-10-23T07:00:00.000Z'),
      scheduledAt: new Date('2026-10-23T09:00:00.000Z'),
      pickupAddress: 'Willingdon Island, Kochi',
      dropAddress: 'Kalamassery SEZ, Kochi',
      pickupLatitude: 9.95,
      pickupLongitude: 76.27,
      dropLatitude: 10.05,
      dropLongitude: 76.33,
      company: { id: companyId, companyName: 'Oceanic Shipping Corp' },
      vehicle: {
        id: vehicleId,
        registrationNumber: 'KL-07-ZZ-7788',
        makeAndModel: 'Tata Ace Gold EV',
      },
      trip: {
        id: 't1111111-1111-1111-1111-111111111111',
        code: 'TRP-20261023-9999',
        status: 'ONGOING',
        outcome: null,
        driverId,
        driver: {
          id: driverId,
          driverCode: 'DRV-9999',
          fullName: 'Mohanlal Nair',
          phone: '+919876543299',
          vehicleNumber: 'KL-07-ZZ-7788',
        },
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        startedAt: new Date('2026-10-23T08:15:00.000Z'),
        startLatitude: 9.95,
        startLongitude: 76.27,
        notes:
          '[2026-10-23T08:35:00.000Z] Vehicle replaced from KL-07-AA-1111 (Tata Ace) to KL-07-ZZ-7788 (Tata Ace Gold EV). Reason: Overheating engine. Stranded coordinates: (9.985000, 76.295000).',
        closureNote: null,
        concerns: [
          {
            id: 'c1111111-1111-1111-1111-111111111111',
            type: 'EMERGENCY',
            reason: 'VEHICLE_BREAKDOWN',
            description: 'Engine temperature indicator warning high',
            status: 'APPROVED',
            createdAt: new Date('2026-10-23T08:30:00.000Z'),
            latitude: 9.985,
            longitude: 76.295,
          },
        ],
      },
    };
    repository.seedAttemptTreeRecord(fullOrder);
  });

  describe('Authentication & RBAC Authorization Guard', () => {
    it('returns 401 Unauthorized when Authorization header is absent', async () => {
      const res = await request(app).get(`/api/v1/admin/orders/${validOrderId}/attempts`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(res.body.error.message).toBeDefined();
    });

    it('returns 401 Unauthorized when Bearer token is malformed', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', 'Bearer invalid-token-string');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 403 Forbidden when a DRIVER attempts access', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', `Bearer ${driverToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
      expect(res.body.error.message).toBe('You do not have permission to do that.');
    });

    it('returns 403 Forbidden when a COMPANY_ADMIN attempts access', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('allows access for SUPER_ADMIN', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('allows access for DISPATCHER', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', `Bearer ${dispatcherToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('allows access for FINANCE_ADMIN', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', `Bearer ${financeAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('Route Parameter Validation', () => {
    it('returns 400 Bad Request when :id is not a valid RFC 4122 UUID', async () => {
      const res = await request(app)
        .get('/api/v1/admin/orders/not-a-valid-uuid/attempts')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toBe('Request path parameters validation failed.');
      expect(res.body.error.details).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: 'id',
          }),
        ])
      );
    });
  });

  describe('Entity Existence & Empty State Handling', () => {
    it('returns 404 Not Found when order does not exist', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${nonExistentOrderId}/attempts`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toBe('Order not found');
    });

    it('returns 200 with clean empty tree when order has no attempts dispatched', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${emptyOrderId}/attempts`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Order execution attempt tree retrieved successfully.');
      expect(res.body.data).toMatchObject({
        orderId: emptyOrderId,
        orderCode: 'ORD-20261023-EMPTY',
        orderStatus: 'RECEIVED',
        companyName: 'Oceanic Shipping Corp',
        totalAttempts: 0,
        progression: 'No execution attempts dispatched yet',
        attempts: [],
      });
    });
  });

  describe('Full Execution Tree & Multi-Attempt Visualizer Response', () => {
    it('returns 200 with reconstructed attempt tree and parsed timeline events', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Order execution attempt tree retrieved successfully.');

      const data = res.body.data;
      expect(data.orderId).toBe(validOrderId);
      expect(data.orderCode).toBe('ORD-20261023-FULL');
      expect(data.companyName).toBe('Oceanic Shipping Corp');
      expect(data.totalAttempts).toBe(1);
      expect(data.progression).toBe(
        'Attempt 1: TRP-20261023-9999 (VEHICLE_REPLACED) -> TRP-20261023-9999 (ONGOING)'
      );

      const attempt = data.attempts[0];
      expect(attempt.attemptNumber).toBe(1);
      expect(attempt.tripCode).toBe('TRP-20261023-9999');
      expect(attempt.status).toBe('ONGOING');
      expect(attempt.driver).toEqual({
        id: driverId,
        driverCode: 'DRV-9999',
        fullName: 'Mohanlal Nair',
        phone: '+919876543299',
        vehicleNumber: 'KL-07-ZZ-7788',
      });
      expect(attempt.vehicle).toEqual({
        id: vehicleId,
        registrationNumber: 'KL-07-ZZ-7788',
        makeAndModel: 'Tata Ace Gold EV',
      });

      // Events timeline
      const eventTypes = attempt.events.map((e: any) => e.type);
      expect(eventTypes).toContain('ORDER_CREATED');
      expect(eventTypes).toContain('TRIP_DISPATCHED');
      expect(eventTypes).toContain('TRIP_STARTED');
      expect(eventTypes).toContain('CONCERN_RAISED');
      expect(eventTypes).toContain('VEHICLE_REPLACED');

      const vrEvent = attempt.events.find((e: any) => e.type === 'VEHICLE_REPLACED');
      expect(vrEvent.coordinates).toEqual({ latitude: 9.985, longitude: 76.295 });
    });

    it('enforces Invariant 5: zero credential leakage in HTTP response payload', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      const text = JSON.stringify(res.body);

      expect(text).not.toContain('passwordHash');
      expect(text).not.toContain('tokenHash');
      expect(text).not.toContain('jwtSecret');
      expect(text).not.toContain('refreshToken');
    });
  });
});
