/**
 * ==============================================================================
 * Adversarial QA & Bug Bounty Penetration Test Suite
 * Feature: Commercial Order Recovery Lifecycle Audit Roster & Tree Visualizer (ADM-030 / US-067)
 * Endpoint: GET /api/v1/admin/orders/:id/recovery-tree
 * File: tests/integration/admin-orders.recovery-tree.adversarial.test.ts
 *
 * Exhaustive attack vector testing covering 4 penetration test suites:
 * - Suite 1: Path & Query Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 3: Domain Invariants, Recovery Tree Edge Cases & Hierarchy Stress
 * - Suite 4: HTTP Method Invariants & State Immutability
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminOrdersModule } from '../../src/modules/admin-orders/index.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import {
  OrderRecoveryTreeDbRecord,
  OrderRecoveryTreeDbTripRecord,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { env } from '../../src/config/env.config.js';

describe('Adversarial QA & Security Penetration Suite: Order Recovery Lifecycle Audit Tree (ADM-030 / US-067)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const validOrderId = 'a1111111-1111-4111-a111-111111111111';
  const emptyOrderId = 'b2222222-2222-4222-a222-222222222222';
  const nonExistentOrderId = '00000000-0000-4000-a000-000000000404';
  const fourTierOrderId = 'c3333333-3333-4333-a333-333333333333';
  const activeRescueOrderId = 'c4444444-4444-4444-a444-444444444444';
  const failedOrderId = 'c5555555-5555-4555-a555-555555555555';
  const cancelledOrderId = 'c6666666-6666-4666-a666-666666666666';
  const cyclicOrderId = 'c7777777-7777-4777-a777-777777777777';
  const selfReferencingOrderId = 'c8888888-8888-4888-a888-888888888888';
  const poisonedSecretsOrderId = 'c9999999-9999-4999-a999-999999999999';

  const companyId = 'c1111111-1111-4111-a111-111111111111';
  const driverId1 = 'd1111111-1111-4111-a111-111111111111';
  const driverId2 = 'd2222222-2222-4222-a222-222222222222';
  const driverId3 = 'd3333333-3333-4333-a333-333333333333';
  const driverId4 = 'd4444444-4444-4444-a444-444444444444';
  const vehicleId1 = 'v1111111-1111-4111-a111-111111111111';

  const generateToken = (
    payloadOverrides: Record<string, unknown> = {},
    options: jwt.SignOptions = { expiresIn: '15m' },
    secret = jwtSecret
  ): string => {
    return jwt.sign(
      {
        sub: 'usr-admin-recovery-ops-1',
        email: 'recovery.ops@hired.com',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
        ...payloadOverrides,
      },
      secret,
      options
    );
  };

  const adminToken = generateToken();

  const createBaselineValidOrder = (): OrderRecoveryTreeDbRecord => {
    const rootTrip: OrderRecoveryTreeDbTripRecord = {
      id: 't1111111-1111-4111-a111-111111111111',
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
          id: 'c1111111-1111-4111-a111-111111111111',
          type: 'EMERGENCY',
          reason: 'VEHICLE_BREAKDOWN',
          description: 'EV powertrain high temperature alert',
          status: 'APPROVED',
          createdAt: new Date('2026-10-23T08:35:00.000Z'),
          latitude: 9.98,
          longitude: 76.29,
        },
      ],
    };

    const rescueTrip: OrderRecoveryTreeDbTripRecord = {
      id: 't2222222-2222-4222-a222-222222222222',
      code: 'TRP-20261023-0002',
      status: 'CLOSED',
      outcome: 'COMPLETED',
      driverId: driverId2,
      parentTripId: 't1111111-1111-4111-a111-111111111111',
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
    };

    return {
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
        id: vehicleId1,
        registrationNumber: 'KL-07-ZZ-7788',
        makeAndModel: 'Tata Ace Gold EV',
      },
      rootTrip,
      allTrips: [rootTrip, rescueTrip],
    };
  };

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repository);
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    // 1. Seed baseline valid order
    repository.seedRecoveryTreeRecord(createBaselineValidOrder());

    // 2. Seed empty execution state order (0 trips dispatched)
    repository.seedRecoveryTreeRecord({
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
    });

    // 3. Seed 4-tier deep rescue chain (Root -> Rescue 1 -> Rescue 2 -> Rescue 3 completed)
    const tier0Root: OrderRecoveryTreeDbTripRecord = {
      id: 't-tier-0',
      code: 'TRP-ROOT-0001',
      status: 'INTERRUPTED',
      outcome: 'INTERRUPTED',
      driverId: driverId1,
      parentTripId: null,
      scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
      startedAt: new Date('2026-10-23T08:10:00.000Z'),
      endedAt: new Date('2026-10-23T08:30:00.000Z'),
      startLatitude: 9.95,
      startLongitude: 76.27,
      strandedLatitude: 9.97,
      strandedLongitude: 76.28,
      requiresRescueDriver: true,
      interruptionReason: 'Tier 0: Alternator failure',
      interruptedAt: new Date('2026-10-23T08:25:00.000Z'),
      dispositionCode: 'VEHICLE_ISSUE',
      driver: {
        id: driverId1,
        driverCode: 'DRV-1001',
        fullName: 'Mohanlal Nair',
        phone: '+919876543201',
      },
      concerns: [],
    };

    const tier1Rescue: OrderRecoveryTreeDbTripRecord = {
      id: 't-tier-1',
      code: 'TRP-RESCUE-0001',
      status: 'INTERRUPTED',
      outcome: 'INTERRUPTED',
      driverId: driverId2,
      parentTripId: 't-tier-0',
      scheduledAt: new Date('2026-10-23T08:40:00.000Z'),
      startedAt: new Date('2026-10-23T08:50:00.000Z'),
      endedAt: new Date('2026-10-23T09:20:00.000Z'),
      startLatitude: 9.97,
      startLongitude: 76.28,
      strandedLatitude: 9.99,
      strandedLongitude: 76.3,
      requiresRescueDriver: true,
      interruptionReason: 'Tier 1: Transmission fault',
      interruptedAt: new Date('2026-10-23T09:15:00.000Z'),
      dispositionCode: 'VEHICLE_ISSUE',
      driver: {
        id: driverId2,
        driverCode: 'DRV-1002',
        fullName: 'Mammootty Panicker',
        phone: '+919876543202',
      },
      concerns: [],
    };

    const tier2Rescue: OrderRecoveryTreeDbTripRecord = {
      id: 't-tier-2',
      code: 'TRP-RESCUE-0002',
      status: 'INTERRUPTED',
      outcome: 'INTERRUPTED',
      driverId: driverId3,
      parentTripId: 't-tier-1',
      scheduledAt: new Date('2026-10-23T09:30:00.000Z'),
      startedAt: new Date('2026-10-23T09:40:00.000Z'),
      endedAt: new Date('2026-10-23T10:10:00.000Z'),
      startLatitude: 9.99,
      startLongitude: 76.3,
      strandedLatitude: 10.02,
      strandedLongitude: 76.32,
      requiresRescueDriver: true,
      interruptionReason: 'Tier 2: Severe tire blowout',
      interruptedAt: new Date('2026-10-23T10:05:00.000Z'),
      dispositionCode: 'VEHICLE_ISSUE',
      driver: {
        id: driverId3,
        driverCode: 'DRV-1003',
        fullName: 'Dulquer Salmaan',
        phone: '+919876543203',
      },
      concerns: [],
    };

    const tier3Rescue: OrderRecoveryTreeDbTripRecord = {
      id: 't-tier-3',
      code: 'TRP-RESCUE-0003',
      status: 'CLOSED',
      outcome: 'COMPLETED',
      driverId: driverId4,
      parentTripId: 't-tier-2',
      scheduledAt: new Date('2026-10-23T10:20:00.000Z'),
      startedAt: new Date('2026-10-23T10:30:00.000Z'),
      completedAt: new Date('2026-10-23T11:15:00.000Z'),
      endedAt: new Date('2026-10-23T11:15:00.000Z'),
      startLatitude: 10.02,
      startLongitude: 76.32,
      endLatitude: 10.05,
      endLongitude: 76.33,
      requiresRescueDriver: false,
      driver: {
        id: driverId4,
        driverCode: 'DRV-1004',
        fullName: 'Fahadh Faasil',
        phone: '+919876543204',
      },
      concerns: [],
    };

    repository.seedRecoveryTreeRecord({
      id: fourTierOrderId,
      code: 'ORD-20261023-FOUR-TIER',
      status: 'ACCEPTED',
      createdAt: new Date('2026-10-23T07:30:00.000Z'),
      scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
      pickupAddress: 'Willingdon Island',
      dropAddress: 'Kalamassery',
      pickupLatitude: 9.95,
      pickupLongitude: 76.27,
      dropLatitude: 10.05,
      dropLongitude: 76.33,
      company: { id: companyId, companyName: 'Oceanic Shipping Corp' },
      vehicle: null,
      rootTrip: tier0Root,
      allTrips: [tier0Root, tier1Rescue, tier2Rescue, tier3Rescue],
    });

    // 4. Seed active in-rescue order
    const activeRescueRoot: OrderRecoveryTreeDbTripRecord = {
      id: 't-active-root',
      code: 'TRP-ACTIVE-ROOT',
      status: 'INTERRUPTED',
      outcome: 'INTERRUPTED',
      driverId: driverId1,
      parentTripId: null,
      scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
      requiresRescueDriver: true,
      interruptionReason: 'Engine overheat warning',
      interruptedAt: new Date('2026-10-23T08:20:00.000Z'),
      driver: {
        id: driverId1,
        driverCode: 'DRV-1001',
        fullName: 'Mohanlal Nair',
        phone: '+919876543201',
      },
    };

    const activeRescueChild: OrderRecoveryTreeDbTripRecord = {
      id: 't-active-rescue',
      code: 'TRP-ACTIVE-RESCUE',
      status: 'ONGOING',
      outcome: null,
      driverId: driverId2,
      parentTripId: 't-active-root',
      scheduledAt: new Date('2026-10-23T08:30:00.000Z'),
      startedAt: new Date('2026-10-23T08:40:00.000Z'),
      requiresRescueDriver: false,
      driver: {
        id: driverId2,
        driverCode: 'DRV-1002',
        fullName: 'Mammootty Panicker',
        phone: '+919876543202',
      },
    };

    repository.seedRecoveryTreeRecord({
      id: activeRescueOrderId,
      code: 'ORD-20261023-IN-RESCUE',
      status: 'ACCEPTED',
      createdAt: new Date('2026-10-23T07:45:00.000Z'),
      scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
      company: { id: companyId, companyName: 'Oceanic Shipping Corp' },
      vehicle: null,
      rootTrip: activeRescueRoot,
      allTrips: [activeRescueRoot, activeRescueChild],
    });

    // 5. Seed failed order
    const failedRootTrip: OrderRecoveryTreeDbTripRecord = {
      id: 't-failed-root',
      code: 'TRP-FAILED-ROOT',
      status: 'FAILED',
      outcome: 'FAILED',
      driverId: driverId1,
      scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
      requiresRescueDriver: false,
      interruptionReason: 'Major road collision with total cargo loss',
      interruptedAt: new Date('2026-10-23T08:30:00.000Z'),
      cargoStatus: 'TOTAL_LOSS',
      closureNote: 'Police surveyed site, cargo written off',
      driver: {
        id: driverId1,
        driverCode: 'DRV-1001',
        fullName: 'Mohanlal Nair',
        phone: '+919876543201',
      },
    };

    repository.seedRecoveryTreeRecord({
      id: failedOrderId,
      code: 'ORD-20261023-FAILED',
      status: 'ACCEPTED',
      createdAt: new Date('2026-10-23T07:30:00.000Z'),
      rootTrip: failedRootTrip,
      allTrips: [failedRootTrip],
    });

    // 6. Seed cancelled order
    const cancelledRootTrip: OrderRecoveryTreeDbTripRecord = {
      id: 't-cancelled-root',
      code: 'TRP-CANCELLED-ROOT',
      status: 'CANCELLED',
      outcome: 'CANCELLED',
      driverId: driverId1,
      scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
      requiresRescueDriver: false,
      closureNote: 'Client cancelled delivery',
      driver: {
        id: driverId1,
        driverCode: 'DRV-1001',
        fullName: 'Mohanlal Nair',
        phone: '+919876543201',
      },
    };

    repository.seedRecoveryTreeRecord({
      id: cancelledOrderId,
      code: 'ORD-20261023-CANCELLED',
      status: 'CANCELLED',
      createdAt: new Date('2026-10-23T07:30:00.000Z'),
      rootTrip: cancelledRootTrip,
      allTrips: [cancelledRootTrip],
    });

    // 7. Seed cyclic order (Trip A -> Trip B -> Trip A circular parent reference)
    const cyclicTripA: OrderRecoveryTreeDbTripRecord = {
      id: 't-cycle-a',
      code: 'TRP-CYCLE-A',
      status: 'INTERRUPTED',
      outcome: 'INTERRUPTED',
      driverId: driverId1,
      parentTripId: 't-cycle-b', // Circular!
      scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
      driver: {
        id: driverId1,
        driverCode: 'DRV-1001',
        fullName: 'Mohanlal Nair',
        phone: '+919876543201',
      },
    };

    const cyclicTripB: OrderRecoveryTreeDbTripRecord = {
      id: 't-cycle-b',
      code: 'TRP-CYCLE-B',
      status: 'INTERRUPTED',
      outcome: 'INTERRUPTED',
      driverId: driverId2,
      parentTripId: 't-cycle-a', // Circular!
      scheduledAt: new Date('2026-10-23T08:30:00.000Z'),
      driver: {
        id: driverId2,
        driverCode: 'DRV-1002',
        fullName: 'Mammootty Panicker',
        phone: '+919876543202',
      },
    };

    repository.seedRecoveryTreeRecord({
      id: cyclicOrderId,
      code: 'ORD-20261023-CYCLIC',
      status: 'ACCEPTED',
      createdAt: new Date('2026-10-23T07:30:00.000Z'),
      rootTrip: cyclicTripA,
      allTrips: [cyclicTripA, cyclicTripB],
    });

    // 8. Seed self-referencing order (Trip points to itself)
    const selfRefTrip: OrderRecoveryTreeDbTripRecord = {
      id: 't-self-ref',
      code: 'TRP-SELF-REF',
      status: 'INTERRUPTED',
      outcome: 'INTERRUPTED',
      driverId: driverId1,
      parentTripId: 't-self-ref', // Self-reference!
      scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
      driver: {
        id: driverId1,
        driverCode: 'DRV-1001',
        fullName: 'Mohanlal Nair',
        phone: '+919876543201',
      },
    };

    repository.seedRecoveryTreeRecord({
      id: selfReferencingOrderId,
      code: 'ORD-20261023-SELF-REF',
      status: 'ACCEPTED',
      createdAt: new Date('2026-10-23T07:30:00.000Z'),
      rootTrip: selfRefTrip,
      allTrips: [selfRefTrip],
    });
  });

  // ============================================================================
  // SUITE 1: Path & Query Parameter Boundary, Type Confusion & Prototype Tampering
  // ============================================================================
  describe('Suite 1: Path & Query Parameter Boundary, Type Confusion & Prototype Tampering', () => {
    it('rejects malformed route param UUIDs with 400 VALIDATION_ERROR', async () => {
      const malformedUuids = [
        'not-a-uuid',
        '12345',
        'undefined',
        'null',
        'invalid-hex-zzzz',
        'a1111111-1111-4111-a111-11111111111g', // 'g' is non-hex
        '12345678-1234-1234-1234', // Incomplete UUID
        '00000000-0000-0000-0000-0000000000000', // 33 hex chars
        'false',
        'NaN',
        '{}',
        '[]',
        '; DROP TABLE orders; --', // SQL injection attempt
        '<script>alert("xss")</script>', // XSS attempt
      ];

      for (const malformedId of malformedUuids) {
        const res = await request(app)
          .get(`/api/v1/admin/orders/${encodeURIComponent(malformedId)}/recovery-tree`)
          .set('Authorization', `Bearer ${adminToken}`);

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
      }
    });

    it('safely handles whitespace and path traversal attempts without 500 errors', async () => {
      const dangerousPaths = [
        '/api/v1/admin/orders/%20%20%20/recovery-tree',
        `/api/v1/admin/orders/${validOrderId}%20/recovery-tree`,
        `/api/v1/admin/orders/%20${validOrderId}/recovery-tree`,
        '/api/v1/admin/orders/..%2F..%2Fetc%2Fpasswd/recovery-tree',
        '/api/v1/admin/orders/%2e%2e%2f..%2frecovery-tree',
        `/api/v1/admin/orders/..%2F..%2Fadmin%2Forders%2F${validOrderId}%2Frecovery-tree`,
      ];

      for (const path of dangerousPaths) {
        const res = await request(app)
          .get(path)
          .set('Authorization', `Bearer ${adminToken}`);

        // Must fail-closed with client error (400 or 404), NEVER crash server with 500
        expect([400, 404]).toContain(res.status);
        expect(res.status).not.toBe(500);
      }
    });

    it('neutralizes prototype tampering via query strings and confirms Object.prototype remains pristine', async () => {
      // Ensure clean prototype baseline
      expect((Object.prototype as any).polluted).toBeUndefined();
      expect((Object.prototype as any).isAdmin).toBeUndefined();

      const prototypeAttacks = [
        '?__proto__[polluted]=true',
        '?constructor[prototype][isAdmin]=true',
        '?__proto__.polluted=active',
        '?constructor.prototype.isAdmin=true',
      ];

      for (const query of prototypeAttacks) {
        const res = await request(app)
          .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree${query}`)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);

        // Strict assertion: Prototype must NOT be polluted
        expect((Object.prototype as any).polluted).toBeUndefined();
        expect((Object.prototype as any).isAdmin).toBeUndefined();
      }
    });

    it('safely executes under mass-query parameter fuzzing with zero private field leakage', async () => {
      const maliciousQueryParams =
        '?includeSecret=true&role=SUPER_ADMIN&bypassAuth=1&__internal=true&dropTable=true&admin=1&sql=SELECT%20*%20FROM%20users&filter[isDeleted]=false';

      const res = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree${maliciousQueryParams}`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.orderId).toBe(validOrderId);

      // Verify injected query parameters did NOT alter response structure or leak internal state
      const text = JSON.stringify(res.body);
      expect(text).not.toContain('includeSecret');
      expect(text).not.toContain('bypassAuth');
      expect(text).not.toContain('dropTable');
    });
  });

  // ============================================================================
  // SUITE 2: Authentication, Authorization & RBAC Attack Vectors
  // ============================================================================
  describe('Suite 2: Authentication, Authorization & RBAC Attack Vectors', () => {
    it('returns 401 UNAUTHORIZED when Authorization header is completely absent', async () => {
      const res = await request(app).get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`);

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(res.body.error.message).toMatch(/sign in|Invalid credntials/i);
    });

    it('returns 401 UNAUTHORIZED for malformed auth header formats (Basic, Token, empty/bare Bearer, corrupted token)', async () => {
      const malformedHeaders = [
        'Basic dXNlcjpwYXNzd29yZA==',
        'Token random-hex-token-string',
        'Bearer',
        'Bearer ',
        'Bearer    ',
        'CustomAuth abc.def.ghi',
        'Bearer invalid-token-without-jwt-segments',
        'Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.corrupted',
      ];

      for (const authHeader of malformedHeaders) {
        const res = await request(app)
          .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
          .set('Authorization', authHeader);

        expect(res.status).toBe(401);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('UNAUTHORIZED');
        expect(res.body.error.message).toMatch(/sign in|Invalid credntials/i);
      }
    });

    it('rejects expired tokens, forged secret signatures, and tampered token payloads with 401 UNAUTHORIZED', async () => {
      // 1. Expired token (-1s)
      const expiredToken = generateToken({}, { expiresIn: '-1s' });
      const resExpired = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(resExpired.status).toBe(401);
      expect(resExpired.body.error.code).toBe('UNAUTHORIZED');

      // 2. Forged signature (signed with untrusted secret key)
      const forgedToken = generateToken({}, { expiresIn: '15m' }, 'attacker-forged-untrusted-secret-key-999');
      const resForged = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${forgedToken}`);

      expect(resForged.status).toBe(401);
      expect(resForged.body.error.code).toBe('UNAUTHORIZED');

      // 3. Tampered payload/signature
      const tokenParts = adminToken.split('.');
      const tamperedToken = `${tokenParts[0]}.${tokenParts[1]}.tamperedSignatureByte123`;
      const resTampered = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${tamperedToken}`);

      expect(resTampered.status).toBe(401);
      expect(resTampered.body.error.code).toBe('UNAUTHORIZED');
    });

    it('strictly forbids privilege escalation attempts from unauthorized roles with 403 FORBIDDEN', async () => {
      const unauthorizedRoles = ['DRIVER', 'COMPANY_ADMIN', 'USER', 'CUSTOMER_SUPPORT', 'GUEST'];

      for (const role of unauthorizedRoles) {
        const token = generateToken({ role, isSuperAdmin: false });
        const res = await request(app)
          .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('FORBIDDEN');
        expect(res.body.error.message).toBe('You do not have permission to do that.');
      }
    });

    it('authorizes legitimate admin personas (SUPER_ADMIN, DISPATCHER, FINANCE_ADMIN, isSuperAdmin: true) with 200 OK', async () => {
      const authorizedConfigs = [
        { role: 'SUPER_ADMIN', isSuperAdmin: true },
        { role: 'DISPATCHER', isSuperAdmin: false },
        { role: 'FINANCE_ADMIN', isSuperAdmin: false },
        { role: 'ANALYST', isSuperAdmin: true }, // isSuperAdmin bypass flag
      ];

      for (const authConfig of authorizedConfigs) {
        const token = generateToken(authConfig);
        const res = await request(app)
          .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.orderId).toBe(validOrderId);
      }
    });
  });

  // ============================================================================
  // SUITE 3: Domain Invariants, Recovery Tree Edge Cases & Hierarchy Stress
  // ============================================================================
  describe('Suite 3: Domain Invariants, Recovery Tree Edge Cases & Hierarchy Stress', () => {
    it('returns 404 NOT_FOUND when valid UUID order does not exist in repository', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${nonExistentOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toBe('Order not found');
    });

    it('returns 200 OK with clean empty recovery tree for orders with 0 dispatched execution trips', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${emptyOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${adminToken}`);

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

      expect(res.body.data.timeline).toHaveLength(1);
      expect(res.body.data.timeline[0].type).toBe('ORDER_CREATED');
    });

    it('reconstructs arbitrary depth multi-hop rescue chain (4-tier deep: Root -> Rescue 1 -> Rescue 2 -> Rescue 3) with RECOVERED status', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${fourTierOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const data = res.body.data;
      expect(data.orderId).toBe(fourTierOrderId);
      expect(data.orderCode).toBe('ORD-20261023-FOUR-TIER');
      expect(data.totalTrips).toBe(4);
      expect(data.totalInterruptions).toBe(3);
      expect(data.hasActiveRescue).toBe(false);
      expect(data.isRecovered).toBe(true);
      expect(data.resolutionStatus).toBe('RECOVERED');
      expect(data.finalDeliveryTripCode).toBe('TRP-RESCUE-0003');

      // Verify progression string
      expect(data.visualProgression).toBe(
        'TRP-ROOT-0001 (INTERRUPTED) -> [RESCUE] TRP-RESCUE-0001 (INTERRUPTED) -> [RESCUE] TRP-RESCUE-0002 (INTERRUPTED) -> [RESCUE] TRP-RESCUE-0003 (COMPLETED)'
      );

      // Verify summary text
      expect(data.summary).toBe(
        'Order successfully recovered after 3 interruption(s). Final delivery completed by rescue trip TRP-RESCUE-0003.'
      );

      // Verify 4-tier tree nesting:
      // Tier 0: Root
      const tier0 = data.rootTrip;
      expect(tier0.tripCode).toBe('TRP-ROOT-0001');
      expect(tier0.isRescueTrip).toBe(false);
      expect(tier0.status).toBe('INTERRUPTED');
      expect(tier0.interruption.reason).toBe('Tier 0: Alternator failure');
      expect(tier0.childRescueTrips).toHaveLength(1);

      // Tier 1: Child of Root
      const tier1 = tier0.childRescueTrips[0];
      expect(tier1.tripCode).toBe('TRP-RESCUE-0001');
      expect(tier1.isRescueTrip).toBe(true);
      expect(tier1.parentTripId).toBe('t-tier-0');
      expect(tier1.status).toBe('INTERRUPTED');
      expect(tier1.interruption.reason).toBe('Tier 1: Transmission fault');
      expect(tier1.childRescueTrips).toHaveLength(1);

      // Tier 2: Child of Rescue 1
      const tier2 = tier1.childRescueTrips[0];
      expect(tier2.tripCode).toBe('TRP-RESCUE-0002');
      expect(tier2.isRescueTrip).toBe(true);
      expect(tier2.parentTripId).toBe('t-tier-1');
      expect(tier2.status).toBe('INTERRUPTED');
      expect(tier2.interruption.reason).toBe('Tier 2: Severe tire blowout');
      expect(tier2.childRescueTrips).toHaveLength(1);

      // Tier 3: Child of Rescue 2 (Completed delivery)
      const tier3 = tier2.childRescueTrips[0];
      expect(tier3.tripCode).toBe('TRP-RESCUE-0003');
      expect(tier3.isRescueTrip).toBe(true);
      expect(tier3.parentTripId).toBe('t-tier-2');
      expect(tier3.status).toBe('CLOSED');
      expect(tier3.outcome).toBe('COMPLETED');
      expect(tier3.interruption).toBeNull();
      expect(tier3.childRescueTrips).toHaveLength(0);

      // Verify timeline chronology
      const timeline = data.timeline;
      expect(timeline.length).toBeGreaterThanOrEqual(5);
      for (let i = 0; i < timeline.length - 1; i++) {
        const curr = new Date(timeline[i].timestamp).getTime();
        const next = new Date(timeline[i + 1].timestamp).getTime();
        expect(curr).toBeLessThanOrEqual(next);
      }
    });

    it('correctly classifies ongoing rescue operations with IN_RESCUE resolution status', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${activeRescueOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const data = res.body.data;
      expect(data.totalTrips).toBe(2);
      expect(data.totalInterruptions).toBe(1);
      expect(data.hasActiveRescue).toBe(true);
      expect(data.isRecovered).toBe(false);
      expect(data.resolutionStatus).toBe('IN_RESCUE');
      expect(data.finalDeliveryTripCode).toBeNull();
      expect(data.visualProgression).toBe(
        'TRP-ACTIVE-ROOT (INTERRUPTED) -> [RESCUE] TRP-ACTIVE-RESCUE (ONGOING)'
      );
      expect(data.summary).toContain('Active rescue operations in progress');
    });

    it('correctly classifies unrecoverable cargo failure with FAILED resolution status', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${failedOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const data = res.body.data;
      expect(data.totalTrips).toBe(1);
      expect(data.totalInterruptions).toBe(1);
      expect(data.hasActiveRescue).toBe(false);
      expect(data.isRecovered).toBe(false);
      expect(data.resolutionStatus).toBe('FAILED');
      expect(data.finalDeliveryTripCode).toBeNull();
      expect(data.visualProgression).toBe('TRP-FAILED-ROOT (FAILED)');
      expect(data.summary).toContain('Order recovery failed after 1 interruption(s)');
    });

    it('correctly classifies cancelled orders with CANCELLED resolution status', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${cancelledOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const data = res.body.data;
      expect(data.totalTrips).toBe(1);
      expect(data.resolutionStatus).toBe('CANCELLED');
      expect(data.finalDeliveryTripCode).toBeNull();
      expect(data.visualProgression).toBe('TRP-CANCELLED-ROOT (CANCELLED)');
      expect(data.summary).toContain('Order delivery was cancelled during recovery lifecycle');
    });

    it('demonstrates cycle prevention resilience: defensive cycle guard prevents infinite recursion on circular links', async () => {
      // Order with circular parentTripId links (Trip A <-> Trip B)
      const res = await request(app)
        .get(`/api/v1/admin/orders/${cyclicOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.orderId).toBe(cyclicOrderId);
      expect(res.body.data.rootTrip).not.toBeNull();
      // Ensure tree was constructed acyclically without call stack overflow
      expect(res.body.data.rootTrip.tripCode).toBe('TRP-CYCLE-A');
    });

    it('demonstrates cycle prevention resilience: handles self-referencing parentTripId gracefully', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${selfReferencingOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.rootTrip.childRescueTrips).toHaveLength(0);
    });

    it('enforces Commandment 5 Zero Credential Leakage via deep recursive audit of response payload', async () => {
      // Seed order with injected credentials in mock record
      const poisonedRecord = createBaselineValidOrder();
      poisonedRecord.id = poisonedSecretsOrderId;
      (poisonedRecord as any).password = 'superSecretPassword123';
      (poisonedRecord as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$someSecretHash';
      (poisonedRecord as any).deliveryOtp = '889900';
      (poisonedRecord as any).otp = '123456';
      (poisonedRecord.rootTrip!.driver as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$driverHash';
      (poisonedRecord.rootTrip!.driver as any).salt = 'driverSalt12345';
      (poisonedRecord.rootTrip!.driver as any).jwtSecret = 'secret-driver-jwt';
      (poisonedRecord.company as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$companyHash';

      repository.seedRecoveryTreeRecord(poisonedRecord);

      const res = await request(app)
        .get(`/api/v1/admin/orders/${poisonedSecretsOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);

      // Deep recursive check on every key and value
      const forbiddenKeyPatterns = [
        /^password$/i,
        /^passwordhash$/i,
        /^hash$/i,
        /^salt$/i,
        /^jwtsecret$/i,
        /^refreshtoken$/i,
        /^otp$/i,
        /^deliveryotp$/i,
        /^secret$/i,
      ];

      const forbiddenValuePatterns = [
        /\$argon2/i,
        /\$2[aby]\$/i,
        /supersecretpassword/i,
        /889900/,
      ];

      const leaks: Array<{ path: string; leak: string }> = [];

      const assertNoLeaksRecursively = (node: any, path = ''): void => {
        if (node === null || node === undefined) return;

        if (typeof node === 'string') {
          for (const pattern of forbiddenValuePatterns) {
            if (pattern.test(node)) {
              leaks.push({ path, leak: `Value matched pattern ${pattern}: ${node}` });
            }
          }
          return;
        }

        if (Array.isArray(node)) {
          node.forEach((item, index) => assertNoLeaksRecursively(item, `${path}[${index}]`));
          return;
        }

        if (typeof node === 'object') {
          for (const [key, value] of Object.entries(node)) {
            const currentPath = path ? `${path}.${key}` : key;
            for (const keyPattern of forbiddenKeyPatterns) {
              if (keyPattern.test(key)) {
                leaks.push({ path: currentPath, leak: `Key matched forbidden pattern ${keyPattern}` });
              }
            }
            assertNoLeaksRecursively(value, currentPath);
          }
        }
      };

      assertNoLeaksRecursively(res.body);
      expect(leaks).toHaveLength(0);

      // Raw JSON string boundary check
      const rawJson = JSON.stringify(res.body);
      expect(rawJson).not.toMatch(/\$argon2/i);
      expect(rawJson).not.toMatch(/"passwordHash"/i);
      expect(rawJson).not.toMatch(/"deliveryOtp"/i);
      expect(rawJson).not.toMatch(/"salt"/i);
    });
  });

  // ============================================================================
  // SUITE 4: HTTP Method Invariants & State Immutability
  // ============================================================================
  describe('Suite 4: HTTP Method Invariants & State Immutability', () => {
    it('strictly disallows POST, PUT, PATCH, and DELETE methods returning 404 or 405 without server error', async () => {
      const disallowedMethods = ['post', 'put', 'patch', 'delete'] as const;

      for (const method of disallowedMethods) {
        const res = await (request(app) as any)
          [method](`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ maliciousPayload: true });

        expect([404, 405]).toContain(res.status);
        expect(res.status).not.toBe(500);
      }
    });

    it('guarantees read-only state immutability: seeded repository records remain unmutated across requests', async () => {
      // 1. Fetch initial snapshot from repository
      const initialRecord = await repository.findOrderRecoveryTree(validOrderId);
      expect(initialRecord).not.toBeNull();
      const initialSnapshot = JSON.stringify(initialRecord);

      // 2. Perform multiple repeated GET requests with various headers and params
      await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree`)
        .set('Authorization', `Bearer ${adminToken}`);

      await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree?cacheBust=12345`)
        .set('Authorization', `Bearer ${adminToken}`);

      await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/recovery-tree?__proto__[polluted]=true`)
        .set('Authorization', `Bearer ${adminToken}`);

      // 3. Re-fetch from repository and assert exact deep equality
      const postRecord = await repository.findOrderRecoveryTree(validOrderId);
      const postSnapshot = JSON.stringify(postRecord);

      expect(postSnapshot).toBe(initialSnapshot);
      expect(postRecord).toEqual(initialRecord);
    });
  });
});
