import { randomUUID } from 'node:crypto';
import express from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { PrismaClient, type AdminRole } from '@prisma/client';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { escalateDriverReviews } from '@/jobs/driver-review-escalation.js';
import { calculateOperatingDueAt } from '@/shared/utils/operating-hours.util.js';
import { env } from '@/config/env.config.js';
import { ApprovalsService, PrismaApprovalsRepository, createApprovalsModule } from '@/modules/admin-approvals/index.js';
import { PriceChartsController } from '@/modules/admin-price-charts/controllers/price-charts.controller.js';
import { PrismaPriceChartsRepository } from '@/modules/admin-price-charts/repositories/price-charts.repository.js';
import { createStaffTripCommercialsRouter } from '@/modules/admin-price-charts/routes/price-charts.routes.js';
import { PriceChartsService } from '@/modules/admin-price-charts/services/price-charts.service.js';
import { PrismaDriverTripsRepository } from '@/modules/driver-trips/repositories/driver-trips.repository.js';
import { TripOdometerRepository } from '@/modules/trip-odometer/repositories/trip-odometer.repository.js';
import { TripOdometerService } from '@/modules/trip-odometer/services/trip-odometer.service.js';
import { reassignTripDriver } from '@/modules/admin-orders/repositories/admin-orders-dispatch.repository.js';
import { PrismaAdminTelemetryRepository } from '@/modules/admin-telemetry/repositories/admin-telemetry.repository.js';
import { OUTSOURCED_PAYOUT_HOLD_THRESHOLD } from '@/modules/admin-price-charts/services/price-charts.service.js';

// Use an explicitly configured, migrated test database with synthetic fixtures.
const url = vi.hoisted(() => {
  const testUrl = process.env.LEAD_HEAD_TEST_DATABASE_URL;
  if (testUrl) process.env.DATABASE_URL = testUrl;
  return testUrl;
});
const db = url ? new PrismaClient({ datasources: { db: { url } } }) : undefined;
afterAll(async () => { await db?.$disconnect(); });

async function fixture() {
  const database = db!;
  const createRegion = async () => {
    const code = randomUUID().slice(0, 16);
    return database.region.create({ data: { code, name: `Test region ${code}` } });
  };
  const [region, other] = await Promise.all([createRegion(), createRegion()]);
  const actor = async (role: AdminRole, regionIds: string[]) => {
    const staff = await database.admin.create({
      data: {
        role,
        user: { create: { email: `${randomUUID()}@example.test`, passwordHash: 'test-only', status: 'ACTIVE' } },
        regions: { create: regionIds.map(regionId => ({ regionId })) },
      },
    });
    return { id: staff.userId, token: jwt.sign({ sub: staff.userId, role, regionIds }, env.JWT_ACCESS_SECRET) };
  };
  const [ops, admin, lead, outside, unassigned, hr] = await Promise.all([
    actor('OPERATIONS_EXECUTIVE', [region.id]), actor('ADMIN', [region.id]),
    actor('LEAD_HEAD', [region.id]), actor('LEAD_HEAD', [other.id]), actor('LEAD_HEAD', []), actor('HR', [region.id]),
  ]);
  const driver = await database.driver.create({
    data: {
      driverCode: randomUUID().slice(0, 20),
      driverType: 'OUTSOURCED',
      user: { create: { email: `${randomUUID()}@example.test`, passwordHash: 'test-only' } },
    },
  });
  const trip = await database.trip.create({
    data: {
      code: randomUUID().slice(0, 20), driverId: driver.id, pickupRegionId: region.id,
      scheduledAt: new Date(), company: 'Lead/Head Test', status: 'CLOSED',
      closure: { create: { outcome: 'COMPLETED' } },
      odometerVerification: { create: { startOdometerReading: 10, isDiscrepancyHeld: true } },
    },
  });

  const approvals = createApprovalsModule(database);
  const app = express();
  app.use(express.json());
  app.use('/approvals', approvals.router);
  app.use('/trips', createStaffTripCommercialsRouter(new PriceChartsController(
    new PriceChartsService(new PrismaPriceChartsRepository(database), approvals.service),
  )));
  const api = request(app);
  const authorization = (staff: typeof lead) => ({ Authorization: `Bearer ${staff.token}` });
  const propose = (staff: typeof lead, amount: number, notes?: string, tripId = trip.id) =>
    api.patch(`/trips/${tripId}/outsourced-share`).set(authorization(staff)).send({ outsourcedAmount: amount, notes });
  const decide = (staff: typeof lead, id: string, decision: 'APPROVE' | 'REJECT' = 'APPROVE') =>
    api.post(`/approvals/${id}/decide`).set(authorization(staff)).send({ decision, ...(decision === 'REJECT' ? { rejectionReason: 'Share needs correction' } : {}) });
  const ledger = () => database.financialTransaction.findMany({ where: { partyId: driver.id, category: 'TRIP_EARNING' } });
  return { trip, admin, ops, lead, outside, unassigned, hr, actor, other, authorization, propose, decide, api, ledger };
}

describe.skipIf(!url)('Regional Lead/Head approvals on PostgreSQL', () => {
  it('enforces region access, one proposal and both stages without releasing a discrepancy hold', async () => {
    const { trip, admin, ops, lead, outside, unassigned, propose, decide, api, authorization, ledger } = await fixture();
    const amount = OUTSOURCED_PAYOUT_HOLD_THRESHOLD + 100;
    expect((await propose(lead, amount)).status).toBe(403);
    const submitted = await propose(ops, amount);
    expect(submitted.status).toBe(200);
    const id = submitted.body.data.approvalRequestId as string;
    expect(id).toBeTruthy();
    expect((await propose(ops, amount, undefined, trip.id.toUpperCase())).status).toBe(409);
    expect((await decide(lead, id)).status).toBe(403);
    expect((await api.get(`/approvals/${id}`).set(authorization(outside))).status).toBe(403);
    const noAccess = await api.get('/approvals').set(authorization(unassigned));
    expect(noAccess.body.data).toMatchObject({ total: 0, items: [] });

    const confirmations = await Promise.all([decide(admin, id), decide(admin, id)]);
    expect(confirmations.filter(response => response.status === 200)).toHaveLength(1);
    expect([403, 409]).toContain(confirmations.find(response => response.status !== 200)?.status);
    const leadDetail = await api.get(`/approvals/${id}`).set(authorization(lead));
    expect(leadDetail.body.data).toMatchObject({
      reviewStage: 'LEAD_HEAD_SIGN_OFF', status: 'PENDING', confirmedById: admin.id,
      allowedActions: ['APPROVE', 'REJECT'],
    });
    expect(await ledger()).toHaveLength(0);
    expect((await decide(outside, id)).status).toBe(403);
    expect((await decide(lead, id)).body.data.status).toBe('APPROVED');
    expect(await ledger()).toHaveLength(0);

    const odometer = new TripOdometerRepository(db!);
    await odometer.resolveDiscrepancy(trip.id, {
      resolvedById: admin.id, resolutionNote: 'Evidence checked', resolvedAt: new Date(),
    });
    const earnings = await ledger();
    expect(earnings).toHaveLength(1);
    expect(earnings[0]?.amount.toNumber()).toBe(amount);
  });

  it('uses one Admin confirmation at the limit and requires Lead/Head for an Admin proposal above it', async () => {
    const first = await fixture();
    const atLimit = await first.propose(first.ops, OUTSOURCED_PAYOUT_HOLD_THRESHOLD);
    expect((await first.decide(first.admin, atLimit.body.data.approvalRequestId)).body.data).toMatchObject({
      status: 'APPROVED', reviewStage: 'ADMIN_CONFIRMATION',
    });

    const second = await fixture();
    const above = await second.propose(second.admin, OUTSOURCED_PAYOUT_HOLD_THRESHOLD + 1);
    const id = above.body.data.approvalRequestId;
    expect((await second.decide(second.admin, id)).status).toBe(403);
    expect((await second.decide(second.lead, id, 'REJECT')).body.data.status).toBe('REJECTED');
    expect(await second.ledger()).toHaveLength(0);

    const revised = await second.propose(second.ops, OUTSOURCED_PAYOUT_HOLD_THRESHOLD - 1, 'Corrected agreed amount');
    expect((await second.decide(second.admin, revised.body.data.approvalRequestId)).body.data.status).toBe('APPROVED');
  });
  it('holds a closed trip until sign-off when the outsourced share is the only review pending', async () => {
    const { trip, admin, lead, propose, decide, ledger } = await fixture();
    await db!.trip.update({
      where: { id: trip.id },
      data: { status: 'ONGOING', execution: { create: { dropOtp: '482193' } } },
    });
    await db!.tripOdometerVerification.update({
      where: { tripId: trip.id }, data: { isDiscrepancyHeld: false },
    });
    const amount = OUTSOURCED_PAYOUT_HOLD_THRESHOLD + 25;
    const submitted = await propose(admin, amount);
    expect(submitted.status).toBe(200);
    const approvalId = submitted.body.data.approvalRequestId as string;
    const trips = new PrismaDriverTripsRepository(db!);
    await trips.closeOngoingTrip({
      tripId: trip.id, driverId: trip.driverId, otp: '482193', otpChannel: 'RECEIVER_OTP',
      endOdometerReading: 25, endOdometerPhotoPath: 'test-odometer.jpg', odometerDistanceKm: 15,
      gpsDistanceKm: 15, discrepancyPercent: 0, gpsSignalPoor: false, driverExplanation: null, payoutHoldStatus: 'NONE',
      completedAt: new Date(), outcome: 'COMPLETED', closedBy: 'DRIVER', payoutStatus: 'NONE',
      confirmZeroExpenses: true,
    });
    expect(await ledger()).toHaveLength(0);
    expect(await db!.tripCommercial.findUnique({ where: { tripId: trip.id } })).toMatchObject({
      payoutStatus: 'HELD_FOR_REVIEW', payoutHoldStatus: 'PENDING_REVIEW', payoutCreditedAt: null,
    });
    expect((await decide(lead, approvalId)).body.data.status).toBe('APPROVED');
    expect((await ledger()).map(entry => entry.amount.toNumber())).toEqual([amount]);
  });

  it('reviews a driver-closed distance hold and posts the earning once', async () => {
    const { trip, admin, ledger } = await fixture();
    await db!.driver.update({ where: { id: trip.driverId }, data: { driverType: 'COMMISSION' } });
    await db!.trip.update({
      where: { id: trip.id },
      data: {
        status: 'ONGOING',
        odometerVerification: { delete: true },
        execution: { create: { dropOtp: '482193', startOdometerReading: 1000 } },
        commercial: { create: { tripAmount: 1000, driverSplitPercent: 70 } },
      },
    });
    const trips = new PrismaDriverTripsRepository(db!);
    await trips.closeOngoingTrip({
      tripId: trip.id, driverId: trip.driverId, otp: '482193', otpChannel: 'RECEIVER_OTP',
      endOdometerReading: 1100, endOdometerPhotoPath: 'test-odometer.jpg', odometerDistanceKm: 100,
      gpsDistanceKm: 5, discrepancyPercent: 1900, gpsSignalPoor: false, driverExplanation: null,
      payoutHoldStatus: 'PENDING_REVIEW', payoutStatus: 'DECIDED_BY_ADMIN',
      completedAt: new Date(), outcome: 'COMPLETED', closedBy: 'DRIVER', confirmZeroExpenses: true,
    });
    await trips.saveDiscrepancyExplanation(trip.id, trip.driverId, 'Confirmed detour.');

    const service = new TripOdometerService(new TripOdometerRepository(db!));
    expect(await service.getVerification(trip.id)).toMatchObject({
      discrepancyPercent: 1900, isDiscrepancyHeld: true, driverExplanation: 'Confirmed detour.',
    });
    expect(await ledger()).toHaveLength(0);

    const resolve = () => service.resolveDiscrepancy(admin.id, trip.id, {
      action: 'ACCEPT', resolutionNotes: 'Reviewed driver evidence.',
    });
    const results = await Promise.allSettled([resolve(), resolve()]);
    expect(results.filter(result => result.status === 'fulfilled')).toHaveLength(1);
    expect(results.find(result => result.status === 'rejected')).toMatchObject({
      reason: { statusCode: 409 },
    });
    expect(await db!.tripCommercial.findUnique({ where: { tripId: trip.id } })).toMatchObject({
      payoutStatus: 'CREDITED', payoutHoldStatus: 'APPROVED', payoutCreditedAt: expect.any(Date),
    });
    expect((await ledger()).map(entry => entry.amount.toNumber())).toEqual([700]);
  });

  it('requires full company coverage for a Lead/Head credit decision and reserves global charts for Admin', async () => {
    const { trip, lead, outside, actor, other, hr, authorization, decide, api } = await fixture();
    const sharedLead = await actor('LEAD_HEAD', [trip.pickupRegionId!, other.id]);
    const company = await db!.company.create({
      data: {
        companyName: 'Regional approval fixture', contactPerson: 'Test Contact', address: 'Test address',
        driverSplitPercent: 70, companySplitPercent: 30,
        user: { create: { email: `${randomUUID()}@example.test`, passwordHash: 'test-only' } },
        regions: { create: [{ regionId: trip.pickupRegionId! }, { regionId: other.id }] },
      },
    });
    const submit = (payload: object) => api.post('/approvals').set(authorization(hr)).send(payload);
    const credit = await submit({
      requestType: 'COMPANY_CREDIT_LIMIT', targetType: 'COMPANY', targetId: company.id,
      payloadJson: { creditLimit: 5000 },
    });
    expect(credit.status).toBe(201);
    expect((await decide(outside, credit.body.data.id)).status).toBe(403);
    const overlap = await api.get(`/approvals/${credit.body.data.id}`).set(authorization(lead));
    expect(overlap.body.data.allowedActions).toEqual([]);
    expect((await decide(lead, credit.body.data.id)).status).toBe(403);
    const fullScope = await api.get(`/approvals/${credit.body.data.id}`).set(authorization(sharedLead));
    expect(fullScope.body.data.allowedActions).toEqual(['APPROVE', 'REJECT']);
    expect((await decide(sharedLead, credit.body.data.id)).body.data.status).toBe('APPROVED');
    expect((await db!.companyCreditLimit.findUniqueOrThrow({ where: { companyId: company.id } })).creditLimit.toNumber()).toBe(5000);

    const chart = await submit({
      requestType: 'CLIENT_PRICE_CHART', targetType: 'COMPANY', targetId: 'GLOBAL',
      payloadJson: { name: 'Global review fixture', bands: [{ minDistanceKm: 0, ratePerKm: 30 }] },
    });
    expect(chart.status).toBe(201);
    expect((await decide(lead, chart.body.data.id)).status).toBe(403);
  });

  it('alerts Super Admin to assign a Lead/Head and keeps the payout pending', async () => {
    const { trip, lead, actor, propose, decide } = await fixture();
    const superAdmin = await actor('SUPER_ADMIN', []);
    await db!.adminRegion.deleteMany({ where: { adminId: lead.id } });
    const response = await propose(superAdmin, OUTSOURCED_PAYOUT_HOLD_THRESHOLD + 1);
    const id = response.body.data.approvalRequestId as string;
    const sendToAdmin = vi.fn().mockResolvedValue(undefined);
    const service = new ApprovalsService(new PrismaApprovalsRepository(db!), { notifier: { sendToAdmin } });
    const stale = new Date('2026-11-25T04:00:00Z');
    await db!.approvalRequest.update({ where: { id }, data: { createdAt: stale } });

    await service.runEscalationSweep(new Date('2026-11-25T08:00:00Z'));

    expect(sendToAdmin).toHaveBeenCalledWith(expect.objectContaining({
      userId: superAdmin.id,
      body: expect.stringContaining('Assign a reviewer'),
      data: expect.objectContaining({ approvalId: id }),
    }));
    expect((await decide(superAdmin, id)).status).toBe(403);
    expect(await db!.approvalRequest.findUnique({ where: { id } })).toMatchObject({ status: 'PENDING' });
    const replacement = await actor('LEAD_HEAD', [trip.pickupRegionId!]);
    expect((await decide(replacement, id)).body.data.status).toBe('APPROVED');
  });

  it('starts a new share after reassignment and retains the old proposal in history', async () => {
    const { trip, ops, propose } = await fixture();
    await db!.trip.update({ where: { id: trip.id }, data: { status: 'ASSIGNED' } });
    const initial = await propose(ops, OUTSOURCED_PAYOUT_HOLD_THRESHOLD + 1);
    const previousId = initial.body.data.approvalRequestId as string;
    const replacement = await db!.driver.create({
      data: {
        driverType: 'OUTSOURCED',
        driverCode: randomUUID().slice(0, 20),
        user: { create: { email: `${randomUUID()}@example.test`, passwordHash: 'test-only' } },
      },
    });

    await reassignTripDriver(db!, trip.id, { newDriverId: replacement.id, auditNote: 'Original driver unavailable' });
    const detail = await new PrismaAdminTelemetryRepository(db!).findLiveTripById(trip.id);
    expect(detail).toMatchObject({ outsourcedShareStatus: 'MISSING' });
    expect(await db!.approvalRequest.findUnique({ where: { id: previousId } })).toMatchObject({
      status: 'REJECTED', rejectionReason: 'Driver was reassigned',
    });
    expect((await propose(ops, OUTSOURCED_PAYOUT_HOLD_THRESHOLD)).body.data).toMatchObject({
      reviewStage: 'ADMIN_CONFIRMATION',
    });
  });

  it('preserves driver concerns and escalates only the overdue odometer review', async () => {
    const { trip, lead } = await fixture();
    const createdAt = new Date('2026-11-30T14:30:00.000Z');
    const concern = await db!.concern.create({
      data: {
        tripId: trip.id, driverId: trip.driverId, type: 'PRE_TRIP', reason: 'SCHEDULE_CONFLICT',
        description: 'Driver needs help with pickup timing', createdAt,
      },
    });
    const due = calculateOperatingDueAt(createdAt, env.LEAVE_ESCALATION_SLA_MINUTES * 60_000, {
      startTime: env.OPERATING_HOURS_START, endTime: env.OPERATING_HOURS_END, timeZone: env.AVAILABILITY_TIMEZONE,
    });
    await db!.tripOdometerVerification.update({
      where: { tripId: trip.id },
      data: { updatedAt: createdAt },
    });
    const concernNotifications = () => db!.notification.findMany({
      where: { type: 'DRIVER_CONCERN_ESCALATED', data: { path: ['concernId'], equals: concern.id } },
      select: { userId: true },
    });
    const odometerNotifications = () => db!.notification.findMany({
      where: { type: 'ODOMETER_REVIEW_ESCALATED', data: { path: ['tripId'], equals: trip.id } },
      select: { userId: true },
    });

    await escalateDriverReviews(db!, new Date(due.getTime() - 1_000));
    expect(await odometerNotifications()).toHaveLength(0);
    await Promise.all([escalateDriverReviews(db!, due), escalateDriverReviews(db!, due)]);
    expect(await odometerNotifications()).toEqual([{ userId: lead.id }]);
    expect(await concernNotifications()).toHaveLength(0);
    expect(await db!.concern.findUnique({ where: { id: concern.id } })).toMatchObject({
      status: 'PENDING_REVIEW', slaEscalatedAt: null,
    });
  });

});
