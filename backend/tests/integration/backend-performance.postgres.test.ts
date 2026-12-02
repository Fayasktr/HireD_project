import { randomUUID } from 'node:crypto';
import { PrismaClient, type DriverStatus, type TripStatus } from '@prisma/client';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import { PrismaCompaniesRepository } from '@modules/admin-company-management/repositories/companies.repository';
import { findDriverForDispatch, listCandidateDrivers } from '@modules/admin-orders/repositories/admin-orders-dispatch.repository';
import { PrismaAdminTelemetryRepository } from '@modules/admin-telemetry/repositories/admin-telemetry.repository';
import { PrismaLeaveRequestRepository } from '@modules/leave-requests/repositories/leave-request.repository';
import { PrismaDriverAvailabilityRepository } from '@modules/driver-availability/repositories/driver-availability.repository';
import { PrismaDriverOnlineStatusRepository } from '@modules/driver-online-status/repositories/driver-online-status.repository';
import { PrismaAdminReportsRepository } from '@modules/admin-reports/repositories/admin-reports.repository';
import { PrismaCompanyDashboardRepository } from '@modules/company-dashboard/repositories/company-dashboard.repository';
import { PrismaAdminExpensesRepository } from '@modules/admin-expenses/repositories/admin-expenses.repository';

const url = process.env.BACKEND_PERFORMANCE_TEST_DATABASE_URL;
const db = url ? new PrismaClient({ datasources: { db: { url } } }) : undefined;
afterAll(async () => { await db?.$disconnect(); });
afterEach(() => { vi.useRealTimers(); });

function region(database: PrismaClient) {
  const code = randomUUID().slice(0, 20);
  return database.region.create({ data: { code, name: `Performance test ${code}` } });
}

function driver(database: PrismaClient, regionId: string, status: DriverStatus = 'ACTIVE') {
  const code = randomUUID().slice(0, 20);
  return database.driver.create({
    data: {
      status,
      driverCode: code,
      region: { connect: { id: regionId } },
      user: { create: { email: `${code}@example.test`, passwordHash: 'test-only' } },
    },
  });
}

describe.skipIf(!db)('Backend performance query parity on PostgreSQL', () => {
  it('returns unique IST assignment dates, a scoped leave calendar, and the indexed offline guard', async () => {
    const database = db!;
    const location = await region(database);
    const worker = await driver(database, location.id);
    await database.trip.createMany({
      data: ([
        { status: 'ASSIGNED', scheduledAt: new Date('2045-01-03T18:29:59.999Z') },
        { status: 'ASSIGNED', scheduledAt: new Date('2045-01-03T18:30:00.000Z') },
        { status: 'ASSIGNED', scheduledAt: new Date('2045-01-04T01:00:00.000Z') },
        { status: 'ONGOING', scheduledAt: new Date('2045-01-08T01:00:00.000Z') },
      ] as const).map((trip) => ({
        ...trip, code: randomUUID().slice(0, 24), driverId: worker.id, company: 'Test', pickupRegionId: location.id,
      })),
    });
    await database.leaveRequest.createMany({
      data: ([
        { date: '2045-01-02', responseStatus: 'NO' },
        { date: '2045-01-03', responseStatus: 'YES' },
        { date: '2045-01-04', responseStatus: 'YES' },
        { date: '2045-01-05', responseStatus: 'NO' },
      ] as const).map(({ date, responseStatus }) => ({
        driverId: worker.id, forDate: new Date(`${date}T00:00:00Z`), responseStatus,
      } as const)),
    });
    const availability = new PrismaDriverAvailabilityRepository(database);
    await expect(availability.findTripAssignedDates(worker.id)).resolves.toEqual(['2045-01-03', '2045-01-04']);
    const online = new PrismaDriverOnlineStatusRepository(database);
    await expect(online.findOfflineGuard(worker.id)).resolves.toEqual({ hasOngoingTrip: true });
    await expect(online.findOfflineGuard(randomUUID())).resolves.toBeNull();
    const activity = await new PrismaAdminReportsRepository(database).findDriversForWorkActivity({
      driverId: worker.id, regionIds: [location.id],
      startDate: new Date('2045-01-04T00:00:00Z'), endDate: new Date('2045-01-05T00:00:00Z'),
    });
    expect(activity).toHaveLength(1);
    expect(activity[0].trips).toEqual([{
      status: 'ASSIGNED', scheduledAt: new Date('2045-01-04T01:00:00Z'),
      outcome: null, startedAt: null, completedAt: null, etaMinutes: 0, distanceKm: 0,
    }]);
    const leave = new PrismaLeaveRequestRepository(database);
    expect((await leave.findDriverCalendarRows(worker.id, '2045-01-03', '2045-01-04')).map(({ forDate }) => forDate))
      .toEqual(['2045-01-04', '2045-01-05']);
    const trip = await database.trip.findFirstOrThrow({ where: { driverId: worker.id } });
    await database.tripExpense.createMany({
      data: ([
        { status: 'SUBMITTED', amount: 100 },
        { status: 'APPROVED', amount: 200 },
        { status: 'APPROVED', amount: 300 },
      ] as const).map((expense) => ({ ...expense, tripId: trip.id, driverId: worker.id, type: 'FUEL' })),
    });
    const expenses = new PrismaAdminExpensesRepository(database);
    await expect(expenses.countByStatus([location.id])).resolves.toEqual({
      totalSubmitted: 1, totalApproved: 2, totalRejected: 0,
    });
    await expect(expenses.countByStatus([])).resolves.toEqual({
      totalSubmitted: 0, totalApproved: 0, totalRejected: 0,
    });
  });

  it('groups orders with the existing date, company, source, and pickup-region predicates', async () => {
    const database = db!;
    const location = await region(database);
    const outside = await region(database);
    const company = await database.company.create({
      data: {
        companyName: 'Order summary test', contactPerson: 'Test', address: 'Test',
        driverSplitPercent: 25, companySplitPercent: 75,
        user: { create: { email: `${randomUUID()}@example.test`, passwordHash: 'test-only' } },
      },
    });
    const today = new Date('2045-03-01T00:00:00Z');
    await database.order.createMany({
      data: ([
        { pickupRegionId: location.id, status: 'RECEIVED' },
        { pickupRegionId: location.id, status: 'RECEIVED' },
        { pickupRegionId: location.id, status: 'DRAFT' },
        { pickupRegionId: outside.id, status: 'HELD_FOR_CREDIT_APPROVAL' },
        { pickupRegionId: location.id, status: 'ACCEPTED', source: 'PHONE_WHATSAPP' },
        { pickupRegionId: location.id, status: 'ACCEPTED', createdAt: new Date('2045-02-28T23:59:59.999Z') },
      ] as const).map((order) => ({ code: randomUUID().slice(0, 24), companyId: company.id, createdAt: today, ...order })),
    });
    const reports = new PrismaAdminReportsRepository(database);
    const counts = await reports.countOrdersForSummary({
      companyId: company.id, regionIds: [location.id], startDate: today, endDate: today, source: 'B2B_PORTAL',
    });
    expect(counts).toHaveLength(2);
    expect(counts).toEqual(expect.arrayContaining([
      { source: 'B2B_PORTAL', status: 'RECEIVED', tripStatus: null, outcome: null, count: 2 },
      { source: 'B2B_PORTAL', status: 'DRAFT', tripStatus: null, outcome: null, count: 1 },
    ]));
    await expect(new PrismaCompanyDashboardRepository(database).getBadgeCounts(company.id)).resolves.toEqual({
      fleetCount: 0, activeTripsCount: 0, pendingRequestsCount: 3, totalRequestsCount: 5,
    });
  });

  it('selects only the dispatch date and seeds missing leave rows once while retrying existing prompts', async () => {
    const database = db!;
    const location = await region(database);
    const otherLocation = await region(database);
    const [waiting, approved, missing, inactive, sent, outside] = await Promise.all([
      driver(database, location.id),
      driver(database, location.id),
      driver(database, location.id),
      driver(database, location.id, 'SUSPENDED'),
      driver(database, location.id),
      driver(database, otherLocation.id),
    ]);
    const date = new Date('2045-01-04T00:00:00.000Z');
    const priorDate = new Date('2045-01-03T00:00:00.000Z');
    await database.leaveRequest.createMany({
      data: [
        { driverId: waiting.id, forDate: priorDate, responseStatus: 'NO', requestStatus: 'APPROVED' },
        { driverId: waiting.id, forDate: date, responseStatus: 'YES' },
        { driverId: approved.id, forDate: date, responseStatus: 'NO', requestStatus: 'APPROVED' },
        { driverId: sent.id, forDate: date, promptSentAt: date },
        { driverId: outside.id, forDate: date, promptSentAt: date },
      ],
    });

    const candidates = await listCandidateDrivers(database, { forDate: date, regionId: location.id });
    expect(candidates.map(({ id }) => id).sort()).toEqual([waiting.id, approved.id, missing.id, sent.id].sort());
    expect(candidates.find(({ id }) => id === waiting.id)?.leaveRequests).toMatchObject([
      { forDate: date, responseStatus: 'YES' },
    ]);
    expect((await findDriverForDispatch(database, waiting.id, priorDate))?.leaveRequests).toMatchObject([
      { forDate: priorDate, responseStatus: 'NO', requestStatus: 'APPROVED' },
    ]);
    expect((await findDriverForDispatch(database, waiting.id))?.leaveRequests).toEqual([]);

    const repository = new PrismaLeaveRequestRepository(database);
    const runs = await Promise.all([
      repository.seedEveningPromptsForDate('2045-01-04'),
      repository.seedEveningPromptsForDate('2045-01-04'),
    ]);
    const affectedIds = [waiting.id, approved.id, missing.id, inactive.id, sent.id, outside.id];
    for (const { candidates: prompts } of runs) {
      expect(prompts.filter(({ driverId }) => affectedIds.includes(driverId)).map(({ driverId }) => driverId).sort())
        .toEqual([waiting.id, missing.id].sort());
    }
    expect(await database.leaveRequest.count({ where: { driverId: missing.id, forDate: date } })).toBe(1);
    expect(await database.leaveRequest.count({ where: { driverId: inactive.id, forDate: date } })).toBe(0);
  });

  it('keeps global live counters with a scoped page and the legacy full-minute delay boundary', async () => {
    const database = db!;
    const location = await region(database);
    const outside = await region(database);
    const assignedDriver = await driver(database, location.id);
    const now = new Date('2045-02-01T12:00:00.000Z');
    const repository = new PrismaAdminTelemetryRepository(database);
    vi.useFakeTimers({ toFake: ['Date'], now });
    const query = { regionId: location.id, status: 'ALL_ACTIVE' as const, limit: 1 };
    const baseline = await repository.findLiveTrips(query);

    const createTrip = (status: TripStatus, regionId: string, time: Date, startedAt?: Date) =>
      database.trip.create({
        data: {
          code: randomUUID().slice(0, 24),
          company: 'Performance test',
          pickupRegionId: regionId,
          driverId: assignedDriver.id,
          status,
          scheduledAt: time,
          execution: startedAt ? { create: { startedAt } } : undefined,
        },
      });
    const ongoingAtBoundary = await createTrip('ONGOING', location.id, now, new Date(+now - 61 * 60_000));
    const ongoingBeforeBoundary = await createTrip('ONGOING', location.id, now, new Date(+now - 61 * 60_000 + 1));
    await database.$executeRaw`
      UPDATE trip_executions SET started_at = started_at + INTERVAL '1 microsecond'
      WHERE trip_id = ${ongoingAtBoundary.id}::uuid
    `;
    await database.tripRoute.createMany({
      data: [ongoingAtBoundary, ongoingBeforeBoundary].map(({ id }) => ({
        tripId: id, etaMinutes: 60, distanceKm: 10, pickupAddress: 'Pickup', dropAddress: 'Drop',
        pickupLatitude: 10, pickupLongitude: 76, destinationLatitude: 10, destinationLongitude: 76,
        vehicleNeeded: 'Car',
      })),
    });
    await createTrip('ONGOING', location.id, now, new Date(+now - 60_000));
    await createTrip('ONGOING', location.id, now);
    await createTrip('ASSIGNED', outside.id, new Date(+now - 1));
    await createTrip('ASSIGNED', outside.id, now);
    await createTrip('CLOSED', location.id, new Date(+now - 120_000));

    const result = await repository.findLiveTrips(query);
    expect(result.total).toBe(4);
    expect(result.records).toHaveLength(1);
    expect(result.summary).toEqual({
      totalOngoing: baseline.summary.totalOngoing + 4,
      totalAssigned: baseline.summary.totalAssigned + 2,
      totalDelayed: baseline.summary.totalDelayed + 3,
    });
  });

  it('groups company statuses with the existing region filter and suspension precedence', async () => {
    const database = db!;
    const location = await region(database);
    const otherLocation = await region(database);
    const createCompany = (regionId: string, isActive: boolean, isSuspended: boolean, mustChangePassword: boolean) =>
      database.company.create({
        data: {
          companyName: 'Performance test', contactPerson: 'Test contact', address: 'Test address',
          driverSplitPercent: 25, companySplitPercent: 75, isActive, isSuspended, mustChangePassword,
          user: { create: { email: `${randomUUID()}@example.test`, passwordHash: 'test-only' } },
          regions: { create: { regionId } },
        },
      });
    await Promise.all([
      createCompany(location.id, true, false, true),
      createCompany(location.id, true, false, false),
      createCompany(location.id, false, false, true),
      createCompany(location.id, false, false, false),
      createCompany(location.id, true, true, false),
      createCompany(otherLocation.id, false, true, false),
    ]);
    const repository = new PrismaCompaniesRepository(database);
    await expect(repository.countStatusSummary([location.id])).resolves.toEqual({
      totalCompanies: 5, activeCompanies: 2, invitedCompanies: 1, inactiveCompanies: 1,
      pendingCompanies: 2, suspendedCompanies: 1,
    });
    await expect(repository.countStatusSummary([])).resolves.toEqual({
      totalCompanies: 0, activeCompanies: 0, invitedCompanies: 0, inactiveCompanies: 0,
      pendingCompanies: 0, suspendedCompanies: 0,
    });
  });
});
