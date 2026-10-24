/**
 * ==============================================================================
 * Adversarial QA & Bug Bounty Penetration Test Suite
 * Feature: Order Execution Attempt Tree & Multi-Attempt Visualizer (ADM-022 / US-052)
 * Endpoint: GET /api/v1/admin/orders/:id/attempts
 * File: tests/integration/admin-orders.attempts.adversarial.test.ts
 *
 * Exhaustive attack vector testing covering 4 penetration test suites:
 * - Suite 1: Path & Query Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 3: Domain Invariants, State Subversion & Edge Cases
 * - Suite 4: HTTP Method Invariants & State Immutability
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

describe('Adversarial QA & Security Penetration Suite: Order Execution Attempt Tree (ADM-022 / US-052)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const validOrderId = 'a1111111-1111-4111-a111-111111111111';
  const emptyReceivedOrderId = 'b2222222-2222-4222-a222-222222222222';
  const emptyAcceptedOrderId = 'b3333333-3333-4333-a333-333333333333';
  const nonExistentOrderId = '00000000-0000-4000-a000-000000000404';
  const multiAttemptOrderId = 'c4444444-4444-4444-a444-444444444444';
  const corruptedNotesOrderId = 'c5555555-5555-4555-a555-555555555555';
  const sequencingOrderId = 'c6666666-6666-4666-a666-666666666666';
  const poisonedSecretsOrderId = 'c7777777-7777-4777-a777-777777777777';

  const companyId = 'c1111111-1111-4111-a111-111111111111';
  const driverId1 = 'd1111111-1111-4111-a111-111111111111';
  const driverId2 = 'd2222222-2222-4222-a222-222222222222';
  const vehicleId1 = 'v1111111-1111-4111-a111-111111111111';
  const vehicleId2 = 'v2222222-2222-4222-a222-222222222222';

  const generateToken = (
    payloadOverrides: Record<string, unknown> = {},
    options: jwt.SignOptions = { expiresIn: '15m' },
    secret = jwtSecret
  ): string => {
    return jwt.sign(
      {
        sub: 'usr-admin-ops-1',
        email: 'ops.admin@hired.com',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
        ...payloadOverrides,
      },
      secret,
      options
    );
  };

  const adminToken = generateToken();

  const createBaselineValidOrder = (): OrderAttemptTreeDbRecord => ({
    id: validOrderId,
    code: 'ORD-20261023-BASE',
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
    trip: {
      id: 't1111111-1111-4111-a111-111111111111',
      code: 'TRP-20261023-0001',
      status: 'ONGOING',
      outcome: null,
      driverId: driverId1,
      driver: {
        id: driverId1,
        driverCode: 'DRV-1001',
        fullName: 'Mohanlal Nair',
        phone: '+919876543299',
        vehicleNumber: 'KL-07-ZZ-7788',
      },
      scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
      startedAt: new Date('2026-10-23T08:15:00.000Z'),
      startLatitude: 9.95,
      startLongitude: 76.27,
      notes:
        '[2026-10-23T08:35:00.000Z] Vehicle replaced from KL-07-AA-1111 (Tata Ace) to KL-07-ZZ-7788 (Tata Ace Gold EV). Reason: Engine overheating. Stranded coordinates: (9.985000, 76.295000).',
      closureNote: null,
      concerns: [
        {
          id: 'c1111111-1111-4111-a111-111111111111',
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
  });

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repository);
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    // 1. Seed baseline valid order
    repository.seedAttemptTreeRecord(createBaselineValidOrder());

    // 2. Seed empty execution orders (0 trips)
    repository.seedAttemptTreeRecord({
      id: emptyReceivedOrderId,
      code: 'ORD-20261023-EMPTY-RCV',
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
    });

    repository.seedAttemptTreeRecord({
      id: emptyAcceptedOrderId,
      code: 'ORD-20261023-EMPTY-ACC',
      status: 'ACCEPTED',
      createdAt: new Date('2026-10-23T08:30:00.000Z'),
      scheduledAt: new Date('2026-10-23T11:00:00.000Z'),
      pickupAddress: 'Ernakulam North, Kochi',
      dropAddress: 'Edappally Toll, Kochi',
      pickupLatitude: 9.99,
      pickupLongitude: 76.28,
      dropLatitude: 10.02,
      dropLongitude: 76.31,
      company: { id: companyId, companyName: 'Oceanic Shipping Corp' },
      vehicle: null,
      trip: null,
    });

    // 3. Seed multi-attempt history order (2 attempts: Trip 1 cancelled/interrupted -> Trip 2 completed)
    repository.seedAttemptTreeRecord({
      id: multiAttemptOrderId,
      code: 'ORD-20261023-MULTI',
      status: 'COMPLETED',
      createdAt: new Date('2026-10-23T06:00:00.000Z'),
      scheduledAt: new Date('2026-10-23T07:00:00.000Z'),
      pickupAddress: 'Fort Kochi, Kochi',
      dropAddress: 'Infopark Phase 2, Kakkanad',
      pickupLatitude: 9.965,
      pickupLongitude: 76.242,
      dropLatitude: 10.012,
      dropLongitude: 76.368,
      company: { id: companyId, companyName: 'Oceanic Shipping Corp' },
      vehicle: {
        id: vehicleId2,
        registrationNumber: 'KL-07-CC-3344',
        makeAndModel: 'Mahindra Bolero Maxi Truck',
      },
      trip: null,
      trips: [
        {
          id: 't2111111-1111-4111-a111-111111111111',
          code: 'TRP-20261023-ATTEMPT-1',
          status: 'CANCELLED',
          outcome: 'CANCELLED',
          driverId: driverId1,
          driver: {
            id: driverId1,
            driverCode: 'DRV-1001',
            fullName: 'Mohanlal Nair',
            phone: '+919876543299',
            vehicleNumber: 'KL-07-ZZ-7788',
          },
          scheduledAt: new Date('2026-10-23T07:15:00.000Z'),
          startedAt: new Date('2026-10-23T07:25:00.000Z'),
          endedAt: new Date('2026-10-23T07:50:00.000Z'),
          startLatitude: 9.965,
          startLongitude: 76.242,
          notes: '[2026-10-23T07:45:00.000Z] Trip interrupted: Transmission gearbox seized in transit',
          closureNote: 'Mechanical failure forced cancellation',
          concerns: [],
        },
        {
          id: 't2222222-2222-4222-a222-222222222222',
          code: 'TRP-20261023-ATTEMPT-2',
          status: 'COMPLETED',
          outcome: 'COMPLETED',
          driverId: driverId2,
          driver: {
            id: driverId2,
            driverCode: 'DRV-2002',
            fullName: 'Mammootty Panicker',
            phone: '+919876543211',
            vehicleNumber: 'KL-07-CC-3344',
          },
          scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
          startedAt: new Date('2026-10-23T08:10:00.000Z'),
          completedAt: new Date('2026-10-23T09:15:00.000Z'),
          endedAt: new Date('2026-10-23T09:15:00.000Z'),
          startLatitude: 9.965,
          startLongitude: 76.242,
          endLatitude: 10.012,
          endLongitude: 76.368,
          notes: 'Second dispatch proceeded smoothly without incident.',
          closureNote: 'Delivered and verified via consignee OTP',
          concerns: [],
        },
      ],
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
      ];

      for (const malformedId of malformedUuids) {
        const res = await request(app)
          .get(`/api/v1/admin/orders/${malformedId}/attempts`)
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
        '/api/v1/admin/orders/%20%20%20/attempts',
        `/api/v1/admin/orders/${validOrderId}%20/attempts`,
        `/api/v1/admin/orders/%20${validOrderId}/attempts`,
        '/api/v1/admin/orders/..%2F..%2Fetc%2Fpasswd/attempts',
        '/api/v1/admin/orders/%2e%2e%2f..%2fattempts',
        `/api/v1/admin/orders/..%2F..%2Fadmin%2Forders%2F${validOrderId}%2Fattempts`,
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
          .get(`/api/v1/admin/orders/${validOrderId}/attempts${query}`)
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
        .get(`/api/v1/admin/orders/${validOrderId}/attempts${maliciousQueryParams}`)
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
      const res = await request(app).get(`/api/v1/admin/orders/${validOrderId}/attempts`);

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
          .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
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
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(resExpired.status).toBe(401);
      expect(resExpired.body.error.code).toBe('UNAUTHORIZED');

      // 2. Forged signature (signed with untrusted secret key)
      const forgedToken = generateToken({}, { expiresIn: '15m' }, 'attacker-forged-untrusted-secret-key-999');
      const resForged = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', `Bearer ${forgedToken}`);

      expect(resForged.status).toBe(401);
      expect(resForged.body.error.code).toBe('UNAUTHORIZED');

      // 3. Tampered payload/signature
      const tokenParts = adminToken.split('.');
      const tamperedToken = `${tokenParts[0]}.${tokenParts[1]}.tamperedSignatureByte123`;
      const resTampered = await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', `Bearer ${tamperedToken}`);

      expect(resTampered.status).toBe(401);
      expect(resTampered.body.error.code).toBe('UNAUTHORIZED');
    });

    it('strictly forbids privilege escalation attempts from unauthorized roles with 403 FORBIDDEN', async () => {
      const unauthorizedRoles = ['DRIVER', 'COMPANY_ADMIN', 'USER', 'CUSTOMER_SUPPORT', 'GUEST'];

      for (const role of unauthorizedRoles) {
        const token = generateToken({ role, isSuperAdmin: false });
        const res = await request(app)
          .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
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
          .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.orderId).toBe(validOrderId);
      }
    });
  });

  // ============================================================================
  // SUITE 3: Domain Invariants, State Subversion & Edge Cases
  // ============================================================================
  describe('Suite 3: Domain Invariants, State Subversion & Edge Cases', () => {
    it('returns 404 NOT_FOUND when valid UUID order does not exist in repository', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${nonExistentOrderId}/attempts`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toBe('Order not found');
    });

    it('returns 200 OK with clean empty tree for orders in RECEIVED or ACCEPTED state with 0 execution attempts', async () => {
      // 1. Order in RECEIVED with 0 trips
      const resReceived = await request(app)
        .get(`/api/v1/admin/orders/${emptyReceivedOrderId}/attempts`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resReceived.status).toBe(200);
      expect(resReceived.body.success).toBe(true);
      expect(resReceived.body.data).toMatchObject({
        orderId: emptyReceivedOrderId,
        orderCode: 'ORD-20261023-EMPTY-RCV',
        orderStatus: 'RECEIVED',
        companyName: 'Oceanic Shipping Corp',
        totalAttempts: 0,
        progression: 'No execution attempts dispatched yet',
        attempts: [],
      });

      // 2. Order in ACCEPTED with 0 trips
      const resAccepted = await request(app)
        .get(`/api/v1/admin/orders/${emptyAcceptedOrderId}/attempts`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(resAccepted.status).toBe(200);
      expect(resAccepted.body.success).toBe(true);
      expect(resAccepted.body.data).toMatchObject({
        orderId: emptyAcceptedOrderId,
        orderCode: 'ORD-20261023-EMPTY-ACC',
        orderStatus: 'ACCEPTED',
        companyName: 'Oceanic Shipping Corp',
        totalAttempts: 0,
        progression: 'No execution attempts dispatched yet',
        attempts: [],
      });
    });

    it('exhibits total resilience to blank, whitespace, or corrupted trip notes without regex crashes', async () => {
      const corruptedNotes = [
        null,
        '',
        '   \n\r\t   ',
        '[invalid-date-format] Vehicle replaced from A to B (C). Reason: broken. Stranded coordinates: (not, a-num)',
        'Random corrupt text that does not match any audit regex\nAnother corrupt line',
        'Reassigned from driver without target driver',
        'Vehicle replaced without coordinates or format',
        '[2026-10-23T08:00:00.000Z] Trip interrupted without reason text',
      ];

      for (let i = 0; i < corruptedNotes.length; i++) {
        const noteSample = corruptedNotes[i];
        const corruptOrderId = `c5555555-5555-4555-a555-${String(i).padStart(12, '0')}`;

        repository.seedAttemptTreeRecord({
          id: corruptOrderId,
          code: `ORD-CORRUPT-${i}`,
          status: 'ONGOING',
          createdAt: new Date('2026-10-23T07:00:00.000Z'),
          scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
          pickupAddress: 'Kochi Port',
          dropAddress: 'Aluva Hub',
          company: { id: companyId, companyName: 'Oceanic Shipping Corp' },
          vehicle: null,
          trip: {
            id: `t5555555-5555-4555-a555-${String(i).padStart(12, '0')}`,
            code: `TRP-CORRUPT-${i}`,
            status: 'ONGOING',
            driverId: driverId1,
            driver: {
              id: driverId1,
              driverCode: 'DRV-1001',
              fullName: 'Mohanlal Nair',
              phone: '+919876543299',
            },
            scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
            startedAt: new Date('2026-10-23T08:15:00.000Z'),
            notes: noteSample,
            closureNote: null,
            concerns: [],
          },
        });

        const res = await request(app)
          .get(`/api/v1/admin/orders/${corruptOrderId}/attempts`)
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.totalAttempts).toBe(1);
        expect(res.body.data.attempts[0].events.length).toBeGreaterThanOrEqual(2); // ORDER_CREATED + TRIP_DISPATCHED
      }
    });

    it('enforces strict chronological ordering and accurate coordinate extraction across complex multi-event timelines', async () => {
      // Seed complex lifecycle with: ORDER_CREATED, TRIP_DISPATCHED, TRIP_STARTED, CONCERN_RAISED, VEHICLE_REPLACED, DRIVER_REASSIGNED, INTERRUPTED, TRIP_COMPLETED
      repository.seedAttemptTreeRecord({
        id: sequencingOrderId,
        code: 'ORD-20261023-TIMELINE',
        status: 'COMPLETED',
        createdAt: new Date('2026-10-23T07:00:00.000Z'),
        scheduledAt: new Date('2026-10-23T07:30:00.000Z'),
        pickupAddress: 'Willingdon Island',
        dropAddress: 'Kalamassery',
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
        trip: {
          id: 't6666666-6666-4666-a666-666666666666',
          code: 'TRP-20261023-TIMELINE',
          status: 'COMPLETED',
          outcome: 'COMPLETED',
          driverId: driverId1,
          driver: {
            id: driverId1,
            driverCode: 'DRV-1001',
            fullName: 'Mohanlal Nair',
            phone: '+919876543299',
            vehicleNumber: 'KL-07-ZZ-7788',
          },
          scheduledAt: new Date('2026-10-23T07:30:00.000Z'),
          startedAt: new Date('2026-10-23T07:45:00.000Z'),
          startLatitude: 9.95,
          startLongitude: 76.27,
          endLatitude: 10.05,
          endLongitude: 76.33,
          completedAt: new Date('2026-10-23T09:30:00.000Z'),
          notes: [
            '[2026-10-23T08:15:00.000Z] Vehicle replaced from KL-07-AA-1111 (Tata Ace) to KL-07-ZZ-7788 (Tata Ace Gold EV). Reason: Puncture. Stranded coordinates: (9.985000, 76.295000).',
            '[2026-10-23T08:20:00.000Z] Reassigned from driver d1111111-1111-4111-a111-111111111111 to d2222222-2222-4222-a222-222222222222. Reason: Shift handover',
            '[2026-10-23T08:25:00.000Z] Trip interrupted: Brief roadblock inspection by authorities',
          ].join('\n'),
          closureNote: null,
          concerns: [
            {
              id: 'c6666666-6666-4666-a666-666666666666',
              type: 'EMERGENCY',
              reason: 'TYRE_PUNCTURE',
              description: 'Rear left tyre burst on bridge',
              status: 'APPROVED',
              createdAt: new Date('2026-10-23T08:10:00.000Z'),
              latitude: 9.982,
              longitude: 76.291,
            },
          ],
        },
      });

      const res = await request(app)
        .get(`/api/v1/admin/orders/${sequencingOrderId}/attempts`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      const attempt = res.body.data.attempts[0];
      const events = attempt.events;

      expect(events.length).toBe(8);

      // Verify strictly ascending timestamp sequence: events[i] <= events[i+1]
      for (let i = 0; i < events.length - 1; i++) {
        const currentTs = new Date(events[i].timestamp).getTime();
        const nextTs = new Date(events[i + 1].timestamp).getTime();
        expect(currentTs).toBeLessThanOrEqual(nextTs);
      }

      // Verify coordinate extraction on events that carry geo-spatial coordinates
      const orderCreated = events.find((e: any) => e.type === 'ORDER_CREATED');
      expect(orderCreated.coordinates).toEqual({ latitude: 9.95, longitude: 76.27 });

      const tripStarted = events.find((e: any) => e.type === 'TRIP_STARTED');
      expect(tripStarted.coordinates).toEqual({ latitude: 9.95, longitude: 76.27 });

      const concernRaised = events.find((e: any) => e.type === 'CONCERN_RAISED');
      expect(concernRaised.coordinates).toEqual({ latitude: 9.982, longitude: 76.291 });

      const vehicleReplaced = events.find((e: any) => e.type === 'VEHICLE_REPLACED');
      expect(vehicleReplaced.coordinates).toEqual({ latitude: 9.985, longitude: 76.295 });

      const tripCompleted = events.find((e: any) => e.type === 'TRIP_COMPLETED');
      expect(tripCompleted.coordinates).toEqual({ latitude: 10.05, longitude: 76.33 });
    });

    it('accurately reconstructs multi-attempt execution history and chains progression with " -> "', async () => {
      const res = await request(app)
        .get(`/api/v1/admin/orders/${multiAttemptOrderId}/attempts`)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const data = res.body.data;
      expect(data.totalAttempts).toBe(2);
      expect(data.attempts).toHaveLength(2);

      // Verify attempt 1
      expect(data.attempts[0].attemptNumber).toBe(1);
      expect(data.attempts[0].tripCode).toBe('TRP-20261023-ATTEMPT-1');
      expect(data.attempts[0].status).toBe('CANCELLED');

      // Verify attempt 2
      expect(data.attempts[1].attemptNumber).toBe(2);
      expect(data.attempts[1].tripCode).toBe('TRP-20261023-ATTEMPT-2');
      expect(data.attempts[1].status).toBe('COMPLETED');

      // Verify progression chaining
      expect(data.progression).toContain('Attempt 1: TRP-20261023-ATTEMPT-1');
      expect(data.progression).toContain('Attempt 2: TRP-20261023-ATTEMPT-2');
      expect(data.progression).toContain(' -> ');
      expect(data.progression).toBe(
        'Attempt 1: TRP-20261023-ATTEMPT-1 (INTERRUPTED) -> TRP-20261023-ATTEMPT-1 (CANCELLED) -> Attempt 2: TRP-20261023-ATTEMPT-2 (COMPLETED)'
      );
    });

    it('enforces Commandment 5 Zero Credential Leakage via deep recursive audit of response payload', async () => {
      // Seed poisoned order with injected credentials in mock record
      const poisonedRecord = createBaselineValidOrder();
      poisonedRecord.id = poisonedSecretsOrderId;
      (poisonedRecord as any).password = 'superSecretPassword123';
      (poisonedRecord as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$someSecretHash';
      (poisonedRecord as any).deliveryOtp = '889900';
      (poisonedRecord as any).otp = '123456';
      (poisonedRecord.trip!.driver as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$driverHash';
      (poisonedRecord.trip!.driver as any).salt = 'driverSalt12345';
      (poisonedRecord.trip!.driver as any).jwtSecret = 'secret-driver-jwt';
      (poisonedRecord.company as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$companyHash';

      repository.seedAttemptTreeRecord(poisonedRecord);

      const res = await request(app)
        .get(`/api/v1/admin/orders/${poisonedSecretsOrderId}/attempts`)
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
          [method](`/api/v1/admin/orders/${validOrderId}/attempts`)
          .set('Authorization', `Bearer ${adminToken}`)
          .send({ maliciousPayload: true });

        expect([404, 405]).toContain(res.status);
        expect(res.status).not.toBe(500);
      }
    });

    it('guarantees read-only state immutability: seeded repository records remain unmutated across requests', async () => {
      // 1. Fetch initial snapshot from repository
      const initialRecord = await repository.findOrderAttemptTree(validOrderId);
      expect(initialRecord).not.toBeNull();
      const initialSnapshot = JSON.stringify(initialRecord);

      // 2. Perform multiple repeated GET requests with various headers and params
      await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts`)
        .set('Authorization', `Bearer ${adminToken}`);

      await request(app)
        .get(`/api/v1/admin/orders/${validOrderId}/attempts?cacheBust=12345`)
        .set('Authorization', `Bearer ${adminToken}`);

      // 3. Re-fetch from repository and assert exact deep equality
      const postRecord = await repository.findOrderAttemptTree(validOrderId);
      const postSnapshot = JSON.stringify(postRecord);

      expect(postSnapshot).toBe(initialSnapshot);
      expect(postRecord).toEqual(initialRecord);
    });
  });
});
