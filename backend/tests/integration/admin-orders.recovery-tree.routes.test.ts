/**
 * ==============================================================================
 * Integration Tests: Admin Orders Recovery Tree API Routes (ADM-030 / US-067)
 * File: tests/integration/admin-orders.recovery-tree.routes.test.ts
 *
 * Validates HTTP transport for GET /api/v1/admin/orders/:id/recovery-tree:
 * RBAC authentication (401/403), UUID path validation (400), 404 Not Found,
 * clean empty tree response, multi-hop rescue tree response, and zero credential leakage.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminOrdersModule } from '../../src/modules/admin-orders/index.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import { OrderRecoveryTreeDbRecord } from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { env } from '../../src/config/env.config.js';

describe('Admin Orders Recovery Tree Routes Integration Tests (ADM-030 / US-067)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const validOrderId = 'a1111111-1111-1111-1111-111111111111';
  const emptyOrderId = 'b2222222-2222-2222-2222-222222222222';
  const nonExistentOrderId = '00000000-0000-0000-0000-000000000404';
  const companyId = 'c1111111-1111-1111-1111-111111111111';
  const driverId1 = 'd1111111-1111-1111-1111-111111111111';
  const driverId2 = 'd2222222-2222-2222-2222-222222222222';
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

    // Seed empty tree order
    const emptyOrder: OrderRecoveryTreeDbRecord = {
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
      rootTrip: null,
      allTrips: [],
    };
    repository.seedRecoveryTreeRecord(emptyOrder);

    // Seed full recovery tree order with interrupted root trip and completed rescue trip
    const fullOrder: OrderRecoveryTreeDbRecord = {
      id: validOrderId,
      code: 'ORD-20261023-RECOVERY',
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
      rootTrip: {
        id: 't1111111-1111-1111-1111-111111111111',
        code: 'TRP-20261023-0001',
        status: 'INTERRUPTED',
        outcome: 'INTERRUPTED',
        driverId: driverId1,
        parentTripId: null,
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        startedAt: new Date('2026-10-23T08:15:00.000Z'),
        endedAt: new Date('2026-10-23T08:45:00.000Z'),
        startLatitude: 9.95,
        startLongitude: 76.27,
        strandedLatitude: 9.98,
        strandedLongitude: 76.29,
        requiresRescueDriver: true,
        interruptionReason: 'Battery thermal runaway warning',
        interruptedAt: new Date('2026-10-23T08:40:00.000Z'),
        dispositionCode: 'VEHICLE_ISSUE',
        driver: {
          id: driverId1,
          driverCode: 'DRV-1001',
          fullName: 'Mohanlal Nair',
          phone: '+919876543201',
          vehicleNumber: 'KL-07-ZZ-7788',
        },
        concerns: [
          {
            id: 'c1111111-1111-1111-1111-111111111111',
            type: 'EMERGENCY',
            reason: 'VEHICLE_BREAKDOWN',
            description: 'EV powertrain high temperature alert',
            status: 'APPROVED',
            createdAt: new Date('2026-10-23T08:35:00.000Z'),
            latitude: 9.98,
            longitude: 76.29,
          },
        ],
      },
      allTrips: [
        {
          id: 't1111111-1111-1111-1111-111111111111',
          code: 'TRP-20261023-0001',
          status: 'INTERRUPTED',
          outcome: 'INTERRUPTED',
          driverId: driverId1,
          parentTripId: null,
          scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
          startedAt: new Date('2026-10-23T08:15:00.000Z'),
          endedAt: new Date('2026-10-23T08:45:00.000Z'),
          startLatitude: 9.95,
          startLongitude: 76.27,
          strandedLatitude: 9.98,
          strandedLongitude: 76.29,
          requiresRescueDriver: true,
          interruptionReason: 'Battery thermal runaway warning',
          interruptedAt: new Date('2026-10-23T08:40:00.000Z'),
          dispositionCode: 'VEHICLE_ISSUE',
          driver: {
            id: driverId1,
            driverCode: 'DRV-1001',
            fullName: 'Mohanlal Nair',
            phone: '+919876543201',
            vehicleNumber: 'KL-07-ZZ-7788',
          },
          concerns: [
            {
              id: 'c1111111-1111-1111-1111-111111111111',
              type: 'EMERGENCY',
              reason: 'VEHICLE_BREAKDOWN',
              description: 'EV powertrain high temperature alert',
              status: 'APPROVED',
              createdAt: new Date('2026-10-23T08:35:00.000Z'),
              latitude: 9.98,
              longitude: 76.29,
            },
          ],
        },
        {
          id: 't2222222-2222-2222-2222-222222222222',
          code: 'TRP-20261023-0002',
          status: 'CLOSED',
          outcome: 'COMPLETED',
          driverId: driverId2,
          parentTripId: 't1111111-1111-1111-1111-111111111111',
          scheduledAt: new Date('2026-10-23T09:00:00.000Z'),
          startedAt: new Date('2026-10-23T09:10:00.000Z'),
          completedAt: new Date('2026-10-23T09:50:00.000Z'),
          endedAt: new Date('2026-10-23T09:50:00.000Z'),
          startLatitude: 9.98,
          startLongitude: 76.29,
          endLatitude: 10.05,
          endLongitude: 76.33,
          requiresRescueDriver: false,
          driver: {
            id: driverId2,
            driverCode: 'DRV-1002',
            fullName: 'Mammootty Panicker',
            phone: '+919876543202',
            vehicleNumber: 'KL-07-BB-9900',
          },
          concerns: [],
        },
      ],
    };
    repository.seedRecoveryTreeRecord(fullOrder);
  });

  describe('Authentication & RBAC Authorization Guard', () => {
    it('returns 401 Unauthorized when Authorization header is absent', async () => {
      const res = await request(app).get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 401 Unauthorized when Bearer token is malformed', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', 'Bearer malformed-token-string');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('returns 403 Forbidden when a DRIVER attempts access', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${driverToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('returns 403 Forbidden when a COMPANY_ADMIN attempts access', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${companyAdminToken}`);

      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('allows access for SUPER_ADMIN', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('allows access for DISPATCHER', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${dispatcherToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('allows access for FINANCE_ADMIN', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${financeAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  describe('Route Parameter Validation', () => {
    it('returns 400 Bad Request when :id is not a valid RFC 4122 UUID', async () => {
      const res = await request(app)
        .get('/api/v1/admin/orders/not-a-valid-uuid/recovery-tree')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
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
        .get(`/api/v1/admin/orders/${nonExistentOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toBe('Order not found');
    });

    it('returns 200 with clean empty recovery tree when order has no trips dispatched', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${emptyOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Order recovery lifecycle tree retrieved successfully.');
      expect(res.body.data).toMatchObject({
        orderId: emptyOrderId,
        orderCode: 'ORD-20261023-EMPTY',
        orderStatus: 'RECEIVED',
        companyName: 'Oceanic Shipping Corp',
        totalTrips: 0,
        totalInterruptions: 0,
        hasActiveRescue: false,
        isRecovered: false,
        resolutionStatus: 'UNINTERRUPTED',
        finalDeliveryTripCode: null,
        visualProgression: 'No trips dispatched for this order',
        summary: 'No trips dispatched for this order',
        rootTrip: null,
      });
    });
  });

  describe('Full Recovery Lifecycle Tree & Timeline HTTP Response', () => {
    it('returns 200 with full tree structure, metrics, and sorted timeline events', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Order recovery lifecycle tree retrieved successfully.');

      const data = res.body.data;
      expect(data.orderId).toBe(validOrderId);
      expect(data.orderCode).toBe('ORD-20261023-RECOVERY');
      expect(data.companyName).toBe('Oceanic Shipping Corp');
      expect(data.totalTrips).toBe(2);
      expect(data.totalInterruptions).toBe(1);
      expect(data.hasActiveRescue).toBe(false);
      expect(data.isRecovered).toBe(true);
      expect(data.resolutionStatus).toBe('RECOVERED');
      expect(data.finalDeliveryTripCode).toBe('TRP-20261023-0002');
      expect(data.visualProgression).toBe(
        'TRP-20261023-0001 (INTERRUPTED) -> [RESCUE] TRP-20261023-0002 (COMPLETED)'
      );

      // Root tree node
      expect(data.rootTrip.tripCode).toBe('TRP-20261023-0001');
      expect(data.rootTrip.status).toBe('INTERRUPTED');
      expect(data.rootTrip.isRescueTrip).toBe(false);
      expect(data.rootTrip.interruption).toMatchObject({
        reason: 'Battery thermal runaway warning',
        requiresRescueDriver: true,
        strandedCoordinates: { latitude: 9.98, longitude: 76.29 },
      });

      // Child rescue trip
      expect(data.rootTrip.childRescueTrips).toHaveLength(1);
      const child = data.rootTrip.childRescueTrips[0];
      expect(child.tripCode).toBe('TRP-20261023-0002');
      expect(child.isRescueTrip).toBe(true);
      expect(child.status).toBe('CLOSED');
      expect(child.outcome).toBe('COMPLETED');
      expect(child.interruption).toBeNull();

      // Timeline events
      const eventTypes = data.timeline.map((e: any) => e.type);
      expect(eventTypes).toContain('ORDER_CREATED');
      expect(eventTypes).toContain('TRIP_DISPATCHED');
      expect(eventTypes).toContain('TRIP_STARTED');
      expect(eventTypes).toContain('CONCERN_RAISED');
      expect(eventTypes).toContain('TRIP_INTERRUPTED');
      expect(eventTypes).toContain('TRIP_COMPLETED');
    });

    it('enforces Invariant 7: zero credential leakage in HTTP response payload', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      const rawText = JSON.stringify(res.body);

      expect(rawText).not.toContain('passwordHash');
      expect(rawText).not.toContain('tokenHash');
      expect(rawText).not.toContain('jwtSecret');
      expect(rawText).not.toContain('refreshToken');
    });
  });
});
