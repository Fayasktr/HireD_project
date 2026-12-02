import { describe, it, expect, beforeEach } from 'vitest';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { env } from '@/config/env.config.js';
import { errorHandlerMiddleware } from '@/shared/middleware/error.handler.middleware.js';
import type { RecordTripActivityInput } from '@/shared/ports/trip-activity-logger.port.js';
import { TripLogsController } from '@/modules/trip-logs/controllers/trip-logs.controller.js';
import {
  createTripLogsRouter,
  createTripTimelineRouter,
} from '@/modules/trip-logs/routes/trip-logs.routes.js';
import { TripLogsService } from '@/modules/trip-logs/services/trip-logs.service.js';
import type {
  ITripLogsRepository,
  TripActivityLogRow,
  TripLegacyAuditSource,
  TripLogsQueryDto,
} from '@/modules/trip-logs/types/trip-logs.types.js';
import type { TripActivityEventType } from '@/shared/ports/trip-activity-logger.port.js';
import { OrderDispatchService } from '@/modules/admin-orders/services/order-dispatch.service.js';
import { noopNotificationService } from '@/modules/notifications/index.js';

const TRIP_ID = '11111111-1111-4111-8111-111111111111';
const LEGACY_TRIP_ID = '22222222-2222-4222-8222-222222222222';
const REGION_A = '33333333-3333-4333-8333-333333333333';
const REGION_B = '44444444-4444-4444-8444-444444444444';
const DRIVER_1 = '55555555-5555-4555-8555-555555555555';
const DRIVER_2 = '66666666-6666-4666-8666-666666666666';
const ADMIN_1 = '77777777-7777-4777-8777-777777777777';

function signStaffToken(payload: {
  id: string;
  role: string;
  canViewPrices?: boolean;
  regionIds?: string[];
}) {
  const secret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';
  return jwt.sign({ sub: payload.id, ...payload }, secret, { expiresIn: '1h' });
}

class InMemoryTripLogsRepository implements ITripLogsRepository {
  public rows: TripActivityLogRow[] = [];
  public trips = new Map<string, TripLegacyAuditSource>();

  async insertLog(input: RecordTripActivityInput): Promise<void> {
    const trip = this.trips.get(input.tripId) ?? {
      id: input.tripId,
      code: 'TRP-20261127-1001',
      company: 'Acme Logistics',
      status: 'ASSIGNED',
      pickupRegionId: REGION_A,
      createdAt: new Date('2026-11-27T04:00:00.000Z'),
      isBackdated: false,
      creatorAdmin: null,
      driver: null,
      execution: null,
      closure: null,
      editAuditLog: [],
    };

    const drivers: Record<string, { id: string; driverCode: string; user: { fullName: string; phone: string } }> = {
      [DRIVER_1]: { id: DRIVER_1, driverCode: 'DRV-001', user: { fullName: 'Ramesh Kumar', phone: '9876543210' } },
      [DRIVER_2]: { id: DRIVER_2, driverCode: 'DRV-002', user: { fullName: 'Suresh Nair', phone: '9876543211' } },
    };

    this.rows.push({
      id: `log-${this.rows.length + 1}`,
      tripId: input.tripId,
      eventType: input.eventType,
      actorType: input.actorType,
      actorUserId: input.actorUserId ?? null,
      actorName: input.actorName ?? 'Priya Ops',
      actorRole: input.actorRole ?? 'OPERATIONS_EXECUTIVE',
      fromDriverId: input.fromDriverId ?? null,
      toDriverId: input.toDriverId ?? null,
      summary: input.summary,
      reason: input.reason ?? null,
      metadata: input.metadata ?? {},
      createdAt: new Date(Date.UTC(2026, 10, 27, 5, this.rows.length, 0)),
      trip: {
        id: trip.id,
        code: trip.code,
        company: trip.company,
        pickupRegionId: trip.pickupRegionId,
      },
      actorUser: input.actorUserId
        ? { id: input.actorUserId, fullName: input.actorName ?? 'Priya Ops', admin: { role: input.actorRole ?? 'OPERATIONS_EXECUTIVE' } }
        : null,
      fromDriver: input.fromDriverId ? (drivers[input.fromDriverId] ?? null) : null,
      toDriver: input.toDriverId ? (drivers[input.toDriverId] ?? null) : null,
    });
  }

  private filterRows(query: TripLogsQueryDto & { eventTypes?: TripActivityEventType[] }) {
    return this.rows.filter((r) => {
      if (query.tripId && r.tripId !== query.tripId) return false;
      if (query.eventType && r.eventType !== query.eventType) return false;
      if (!query.eventType && query.eventTypes?.length && !query.eventTypes.includes(r.eventType)) return false;
      if (query.actorType && r.actorType !== query.actorType) return false;
      if (query.driverId && r.fromDriverId !== query.driverId && r.toDriverId !== query.driverId) return false;
      if (query.regionIds?.length && (!r.trip.pickupRegionId || !query.regionIds.includes(r.trip.pickupRegionId))) {
        return false;
      }
      if (query.search) {
        const q = query.search.toLowerCase();
        const hay = `${r.trip.code} ${r.trip.company} ${r.summary} ${r.reason ?? ''} ${r.actorName ?? ''} ${r.fromDriver?.user.fullName ?? ''} ${r.toDriver?.user.fullName ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  async findGlobalLogs(query: TripLogsQueryDto & { eventTypes?: TripActivityEventType[] }) {
    const filtered = this.filterRows(query).sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const page = query.page ?? 1;
    const limit = query.limit ?? 25;
    const start = (page - 1) * limit;
    return {
      rows: filtered.slice(start, start + limit),
      total: filtered.length,
    };
  }

  async findLogsForExport(query: TripLogsQueryDto & { eventTypes?: TripActivityEventType[] }, maxRows = 5000) {
    return this.filterRows(query)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .slice(0, maxRows);
  }

  async findTripWithLogs(tripId: string) {
    return {
      trip: this.trips.get(tripId) ?? null,
      rows: this.rows
        .filter((r) => r.tripId === tripId)
        .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()),
    };
  }
}

describe('Trip Activity Logs Module', () => {
  let repo: InMemoryTripLogsRepository;
  let service: TripLogsService;
  let app: express.Application;

  beforeEach(async () => {
    repo = new InMemoryTripLogsRepository();
    repo.trips.set(TRIP_ID, {
      id: TRIP_ID,
      code: 'TRP-20261127-1001',
      company: 'Acme Logistics',
      status: 'CLOSED',
      pickupRegionId: REGION_A,
      createdAt: new Date('2026-11-27T04:00:00.000Z'),
      isBackdated: false,
      creatorAdmin: { userId: ADMIN_1, role: 'OPERATIONS_EXECUTIVE', user: { fullName: 'Priya Ops' } },
      driver: { id: DRIVER_2, driverCode: 'DRV-002', user: { fullName: 'Suresh Nair', phone: '9876543211' } },
      execution: null,
      closure: null,
      editAuditLog: [],
    });

    repo.trips.set(LEGACY_TRIP_ID, {
      id: LEGACY_TRIP_ID,
      code: 'TRP-20261001-0009',
      company: 'Legacy Corp',
      status: 'CLOSED',
      pickupRegionId: REGION_B,
      createdAt: new Date('2026-10-01T06:00:00.000Z'),
      isBackdated: false,
      creatorAdmin: { userId: ADMIN_1, role: 'ADMIN', user: { fullName: 'Admin One' } },
      driver: { id: DRIVER_1, driverCode: 'DRV-001', user: { fullName: 'Ramesh Kumar', phone: '9876543210' } },
      execution: {
        startedAt: new Date('2026-10-01T07:00:00.000Z'),
        completedAt: new Date('2026-10-01T09:00:00.000Z'),
        endedAt: new Date('2026-10-01T09:00:00.000Z'),
        startOdometerReading: 1200,
        endOdometerReading: 1245,
      },
      closure: { outcome: 'COMPLETED', closedBy: 'DRIVER', closureNote: null, closureNotedAt: null },
      editAuditLog: [
        {
          editedByAdminId: ADMIN_1,
          editedAt: '2026-10-01T06:30:00.000Z',
          changes: { notes: { from: 'Old', to: 'New' } },
        },
      ],
    });

    service = new TripLogsService(repo);
    const controller = new TripLogsController(service);

    app = express();
    app.use(express.json());
    app.use('/api/v1/staff/trip-logs', createTripLogsRouter(controller));
    app.use('/api/v1/staff/trips', createTripTimelineRouter(controller));
    app.use(errorHandlerMiddleware);

    await service.record({
      tripId: TRIP_ID,
      eventType: 'TRIP_CREATED',
      actorType: 'ADMIN',
      actorUserId: ADMIN_1,
      actorName: 'Priya Ops',
      actorRole: 'OPERATIONS_EXECUTIVE',
      toDriverId: DRIVER_1,
      summary: 'Direct trip TRP-20261127-1001 created and assigned to Ramesh Kumar',
    });
    await service.record({
      tripId: TRIP_ID,
      eventType: 'DRIVER_REASSIGNED',
      actorType: 'ADMIN',
      actorUserId: ADMIN_1,
      actorName: 'Vikram Lead',
      actorRole: 'LEAD_HEAD',
      fromDriverId: DRIVER_1,
      toDriverId: DRIVER_2,
      summary: 'Driver reassigned to Suresh Nair',
      reason: '=Driver vehicle breakdown near hub',
    });
    await service.record({
      tripId: TRIP_ID,
      eventType: 'OUTSOURCED_SHARE_UPDATED',
      actorType: 'ADMIN',
      actorUserId: ADMIN_1,
      actorName: 'Accounts User',
      actorRole: 'ACCOUNTS',
      summary: 'Outsourced driver payout set to ₹1500',
      metadata: { outsourcedAmount: 1500, isHeldForReview: true },
    });
  });

  it('rejects HR role with 403 Forbidden and unauthenticated requests with 401', async () => {
    const unauth = await request(app).get('/api/v1/staff/trip-logs');
    expect(unauth.status).toBe(401);

    const hrToken = signStaffToken({ id: ADMIN_1, role: 'HR', regionIds: [REGION_A] });
    const hrRes = await request(app)
      .get('/api/v1/staff/trip-logs')
      .set('Authorization', `Bearer ${hrToken}`);
    expect(hrRes.status).toBe(403);
  });

  it('rejects unknown query parameters via Zod strict validation', async () => {
    const token = signStaffToken({ id: ADMIN_1, role: 'SUPER_ADMIN' });
    const res = await request(app)
      .get('/api/v1/staff/trip-logs?unknownParam=foo')
      .set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  it('returns complete trip timeline with driver handoff and masks prices when canViewPrices is false', async () => {
    const opsToken = signStaffToken({
      id: ADMIN_1,
      role: 'OPERATIONS_EXECUTIVE',
      canViewPrices: false,
      regionIds: [REGION_A],
    });

    const res = await request(app)
      .get(`/api/v1/staff/trips/${TRIP_ID}/logs`)
      .set('Authorization', `Bearer ${opsToken}`);

    expect(res.status).toBe(200);
    const logs = res.body.data.logs;
    expect(logs).toHaveLength(3);
    expect(logs[0].eventType).toBe('TRIP_CREATED');
    expect(logs[1].eventType).toBe('DRIVER_REASSIGNED');
    expect(logs[1].fromDriver.driverCode).toBe('DRV-001');
    expect(logs[1].toDriver.driverCode).toBe('DRV-002');
    expect(logs[1].actor.name).toBe('Vikram Lead');
    expect(logs[2].summary).toContain('₹[Restricted]');
    expect(logs[2].metadata.outsourcedAmount).toBe('[Restricted]');
  });

  it('enforces region isolation on per-trip timeline and synthesizes legacy trips', async () => {
    const regionAToken = signStaffToken({
      id: ADMIN_1,
      role: 'ADMIN',
      canViewPrices: true,
      regionIds: [REGION_A],
    });
    const denied = await request(app)
      .get(`/api/v1/staff/trips/${LEGACY_TRIP_ID}/logs`)
      .set('Authorization', `Bearer ${regionAToken}`);
    expect(denied.status).toBe(403);

    const superToken = signStaffToken({ id: ADMIN_1, role: 'SUPER_ADMIN' });
    const legacyRes = await request(app)
      .get(`/api/v1/staff/trips/${LEGACY_TRIP_ID}/logs`)
      .set('Authorization', `Bearer ${superToken}`);
    expect(legacyRes.status).toBe(200);
    const eventTypes = legacyRes.body.data.logs.map((l: any) => l.eventType);
    expect(eventTypes).toEqual(['TRIP_CREATED', 'TRIP_EDITED', 'TRIP_STARTED', 'TRIP_CLOSED']);
    expect(legacyRes.body.data.logs.every((l: any) => l.isSynthesized)).toBe(true);
  });

  it('exports CSV with IST timestamps, formula-injection escaping, and price masking', async () => {
    const opsToken = signStaffToken({
      id: ADMIN_1,
      role: 'OPERATIONS_EXECUTIVE',
      canViewPrices: false,
      regionIds: [REGION_A],
    });

    const csvRes = await request(app)
      .get('/api/v1/staff/trip-logs/export')
      .set('Authorization', `Bearer ${opsToken}`);

    expect(csvRes.status).toBe(200);
    expect(csvRes.headers['content-type']).toContain('text/csv');
    expect(csvRes.text).toContain('Timestamp (IST),Trip Code,Client,Category,Event');
    expect(csvRes.text).toContain("'=Driver vehicle breakdown near hub");
    expect(csvRes.text).toContain('₹[Restricted]');
    expect(csvRes.text).not.toContain('₹1500');
  });

  it('records DRIVER_REASSIGNED via OrderDispatchService.reassignTrip with actor, fromDriver, toDriver, and reason', async () => {
    const fakeRepo: any = {
      findTripById: async () => ({
        id: TRIP_ID,
        code: 'TRP-20261127-1001',
        orderId: null,
        driverId: DRIVER_1,
        status: 'ASSIGNED',
        scheduledAt: new Date('2026-11-28T10:00:00.000Z'),
      }),
      findDriverForDispatch: async (id: string) => ({
        id,
        driverCode: 'DRV-002',
        fullName: 'Suresh Nair',
        phone: '9876543211',
        vehicleNumber: null,
        status: 'ACTIVE',
        leaveRequests: [],
        activeTrips: [],
      }),
      reassignTripDriver: async () => ({
        trip: { id: TRIP_ID, code: 'TRP-20261127-1001', orderId: null, status: 'ASSIGNED' },
        newDriver: { id: DRIVER_2, driverCode: 'DRV-002', fullName: 'Suresh Nair', phone: '9876543211' },
      }),
    };

    const dispatchService = new OrderDispatchService(fakeRepo, noopNotificationService, service);
    await dispatchService.reassignTrip(
      TRIP_ID,
      { newDriverId: DRIVER_2, reason: 'Original driver unavailable' },
      ADMIN_1,
    );

    const lastLog = repo.rows[repo.rows.length - 1];
    expect(lastLog.eventType).toBe('DRIVER_REASSIGNED');
    expect(lastLog.fromDriverId).toBe(DRIVER_1);
    expect(lastLog.toDriverId).toBe(DRIVER_2);
    expect(lastLog.actorUserId).toBe(ADMIN_1);
    expect(lastLog.reason).toBe('Original driver unavailable');
  });
});
