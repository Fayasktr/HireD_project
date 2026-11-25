import { OrderStatus, Prisma, TripStatus } from '@prisma/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ICompanyDashboardRepository,
} from '../../src/modules/company-dashboard/repositories/company-dashboard.repository.js';
import { CompanyDashboardService } from '../../src/modules/company-dashboard/services/company-dashboard.service.js';
import { CompanyDashboardLimits } from '../../src/modules/company-dashboard/types/company-dashboard.types.js';

const companyId = 'c0000000-0000-0000-0000-000000000001';
const limits: CompanyDashboardLimits = { scheduledLimit: 4, activeLimit: 2, recentRequestLimit: 4 };

describe('CompanyDashboardService', () => {
  afterEach(() => vi.useRealTimers());

  it('builds IST day bounds and preserves actual IDs and unavailable telemetry as null', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-10-26T19:00:00.000Z'));
    const scheduledAt = new Date('2026-10-27T04:30:00.000Z');
    const startedAt = new Date('2026-10-27T03:00:00.000Z');
    const records: Awaited<ReturnType<ICompanyDashboardRepository['getOverviewRecords']>> = {
      departures: [{
        id: 'order-1',
        code: 'ORD-1',
        status: OrderStatus.ACCEPTED,
        fare: { amount: new Prisma.Decimal('1250.50') },
        route: { scheduledAt, pickupAddress: 'Pickup', dropAddress: 'Drop' },
        vehicleRequirement: { vehicleNeeded: 'VAN', vehicle: null },
        trip: null,
      }],
      activeTrips: [{
        id: 'trip-1',
        orderId: 'order-2',
        code: 'TRIP-1',
        status: TripStatus.ONGOING,
        category: 'DELIVERY',
        otpRequired: true,
        scheduledAt,
        createdAt: new Date('2026-10-27T02:00:00.000Z'),
        execution: { startedAt, completedAt: null, dropOtp: null, yardReceiverOtp: null },
        order: {
          id: 'order-2',
          code: 'ORD-2',
          category: 'DELIVERY',
          otpRequired: true,
          deliveryOtp: '123456',
          yardReceiverOtp: null,
          fare: { amount: new Prisma.Decimal('2500.75') },
          route: { pickupAddress: 'A', dropAddress: 'B' },
          vehicleRequirement: { vehicle: null },
        },
        driver: {
          id: 'driver-1',
          profileImageUrl: null,
          user: { fullName: 'Driver', phone: '9999999999' },
          _count: { trips: 7 },
        },
      }],
      recentOrders: [{
        id: 'order-3',
        code: 'ORD-3',
        status: OrderStatus.RECEIVED,
        fare: null,
        createdAt: new Date('2026-10-27T03:00:00.000Z'),
        route: { scheduledAt, pickupAddress: 'C', dropAddress: 'D' },
        vehicleRequirement: { vehicleNeeded: null, vehicle: null },
        trip: null,
      }],
    };
    records.departures.push({
      ...records.departures[0],
      id: 'assigned-order',
      status: OrderStatus.DRIVER_ASSIGNED,
      fare: { amount: new Prisma.Decimal('0') },
    });
    records.recentOrders.push({
      ...records.recentOrders[0],
      id: 'recent-assigned-order',
      status: OrderStatus.DRIVER_ASSIGNED,
      fare: { amount: new Prisma.Decimal('1250.50') },
    });
    const getOverviewRecords = vi.fn<ICompanyDashboardRepository['getOverviewRecords']>().mockResolvedValue(records);
    const repository: ICompanyDashboardRepository = {
      getBadgeCounts: vi.fn(),
      getOverviewRecords,
      getAnalyticsAggregates: vi.fn().mockResolvedValue([]),
    };
    const service = new CompanyDashboardService(repository);

    const result = await service.getOverview(companyId, limits);

    const window = getOverviewRecords.mock.calls[0][2];
    expect(window.date).toBe('2026-10-27');
    expect(window.start.toISOString()).toBe('2026-10-26T18:30:00.000Z');
    expect(window.end.toISOString()).toBe('2026-10-27T18:30:00.000Z');
    expect(result.scheduledDepartures.items[0]).toMatchObject({ id: 'order-1', driver: null, vehicle: null, amount: 1250.5 });
    expect(result.scheduledDepartures.items[1].amount).toBe(0);
    expect(result.activeJourneys.items[0]).toMatchObject({
      id: 'trip-1', orderId: 'order-2', reference: 'ORD-2', estimatedArrivalMinutes: null,
      distanceRemainingKm: null, currentSpeedKmh: null, verificationOtp: '123456',
      amount: 2500.75,
      driver: { completedTrips: 7, rating: null },
    });
    expect(result.recentTransportRequests.items[0]).toMatchObject({ id: 'order-3', canCancel: true, amount: null });
    expect(result.recentTransportRequests.items[1].amount).toBe(1250.5);
  });

  it('returns only RECEIVED, ACCEPTED, and DRIVER_ASSIGNED recent requests', async () => {
    const statuses = [
      OrderStatus.RECEIVED,
      OrderStatus.ACCEPTED,
      OrderStatus.DRIVER_ASSIGNED,
      OrderStatus.ONGOING,
      OrderStatus.REJECTED,
      OrderStatus.CANCELLED,
      OrderStatus.COMPLETED,
    ];
    const recentOrders = statuses.map((status, index) => ({
      id: `order-${index}`,
      code: `ORD-${index}`,
      status,
      createdAt: new Date(`2026-10-27T0${index}:00:00.000Z`),
      scheduledAt: null,
      pickupAddress: null,
      dropAddress: null,
      vehicleNeeded: null,
      vehicle: null,
      trip: null,
    }));
    const repository: ICompanyDashboardRepository = {
      getBadgeCounts: vi.fn(),
      getOverviewRecords: vi.fn().mockResolvedValue({ departures: [], activeTrips: [], recentOrders }),
      getAnalyticsAggregates: vi.fn().mockResolvedValue([]),
    };

    const result = await new CompanyDashboardService(repository).getOverview(companyId, limits);

    expect(result.recentTransportRequests.count).toBe(3);
    expect(result.recentTransportRequests.items.map((item) => item.status)).toEqual([
      OrderStatus.RECEIVED,
      OrderStatus.ACCEPTED,
      OrderStatus.DRIVER_ASSIGNED,
    ]);
  });

  it.each([
    { period: 'day' as const, date: '2026-01-01', count: 7, start: '2025-12-26', end: '2026-01-01' },
    { period: 'week' as const, date: '2021-01-01', count: 8, start: '2020-11-09', end: '2020-12-28' },
    { period: 'month' as const, date: '2024-02-29', count: 12, start: '2023-03', end: '2024-02' },
    { period: 'year' as const, date: '2024-06-01', count: 4, start: '2021', end: '2024' },
  ])('creates correctly bounded $period buckets across calendar boundaries', async ({ period, date, count, start, end }) => {
    const getAnalyticsAggregates = vi.fn<ICompanyDashboardRepository['getAnalyticsAggregates']>().mockResolvedValue([]);
    const repository: ICompanyDashboardRepository = {
      getBadgeCounts: vi.fn(),
      getOverviewRecords: vi.fn().mockResolvedValue({ departures: [], activeTrips: [], recentOrders: [] }),
      getAnalyticsAggregates,
    };
    const result = await new CompanyDashboardService(repository).getAnalytics(companyId, period, date);

    expect(result.buckets).toHaveLength(count);
    expect(result.buckets.map((bucket) => bucket.key)).toEqual([...result.buckets.map((bucket) => bucket.key)].sort());
    expect(result.buckets[0].key).toContain(start);
    expect(result.buckets.at(-1)?.key).toContain(end);
    expect(result.buckets.every((bucket) => bucket.spending === '0.00' && bucket.completedTripAmount === '0.00' && bucket.expenses === '0.00' && bucket.avgCostPerTrip === '0.00')).toBe(true);
    expect(getAnalyticsAggregates).toHaveBeenCalledWith(companyId, period, expect.objectContaining({
      start: new Date(`${period === 'year' ? '2021-01-01' : period === 'month' ? '2023-03-01' : period === 'week' ? '2020-11-09' : '2025-12-26'}T00:00:00+05:30`),
    }));
  });

  it('serializes database decimal values without floating point conversion', async () => {
    const getAnalyticsAggregates = vi.fn<ICompanyDashboardRepository['getAnalyticsAggregates']>().mockResolvedValue([{
      bucketKey: '2026-10',
      spending: new Prisma.Decimal('200.00'),
      expenses: new Prisma.Decimal('35.50'),
      tripsScheduled: 3n,
      tripsCompleted: 2n,
      avgCostPerTrip: new Prisma.Decimal('100.00'),
    }]);
    const repository: ICompanyDashboardRepository = {
      getBadgeCounts: vi.fn(),
      getOverviewRecords: vi.fn().mockResolvedValue({ departures: [], activeTrips: [], recentOrders: [] }),
      getAnalyticsAggregates,
    };

    const result = await new CompanyDashboardService(repository).getAnalytics(companyId, 'month', '2026-10-15');
    const october = result.buckets.find((bucket) => bucket.key === '2026-10');

    expect(october).toMatchObject({
      spending: '200.00',
      completedTripAmount: '200.00',
      expenses: '35.50',
      tripsScheduled: 3,
      tripsCompleted: 2,
      avgCostPerTrip: '100.00',
    });
  });

  it('resolves verificationOtp by category (yardReceiverOtp for RETURN, null for OTP-exempt OTHER_WORKS, and 6-digit padding)', async () => {
    const scheduledAt = new Date('2026-10-27T04:30:00.000Z');
    const startedAt = new Date('2026-10-27T03:00:00.000Z');
    const repository: ICompanyDashboardRepository = {
      getBadgeCounts: vi.fn(),
      getAnalyticsAggregates: vi.fn().mockResolvedValue([]),
      getOverviewRecords: vi.fn().mockResolvedValue({
        departures: [],
        recentOrders: [],
        activeTrips: [
          {
            id: 'trip-return',
            orderId: 'ord-return',
            code: 'TRP-RET',
            status: TripStatus.ONGOING,
            category: 'RETURN',
            otpRequired: true,
            scheduledAt,
            createdAt: startedAt,
            execution: { startedAt, completedAt: null, dropOtp: '111111', yardReceiverOtp: '654321' },
            order: {
              id: 'ord-return',
              code: 'ORD-RET',
              category: 'RETURN',
              otpRequired: true,
              deliveryOtp: '111111',
              yardReceiverOtp: '654321',
              fare: null,
              route: { pickupAddress: 'Site', dropAddress: 'Yard' },
              vehicleRequirement: { vehicle: null },
            },
            driver: { id: 'd1', profileImageUrl: null, user: { fullName: 'D1', phone: '999' }, _count: { trips: 1 } },
          },
          {
            id: 'trip-other',
            orderId: 'ord-other',
            code: 'TRP-OTH',
            status: TripStatus.ONGOING,
            category: 'OTHER_WORKS',
            otpRequired: false,
            scheduledAt,
            createdAt: startedAt,
            execution: { startedAt, completedAt: null, dropOtp: '999999', yardReceiverOtp: null },
            order: {
              id: 'ord-other',
              code: 'ORD-OTH',
              category: 'OTHER_WORKS',
              otpRequired: false,
              deliveryOtp: '999999',
              yardReceiverOtp: null,
              fare: null,
              route: { pickupAddress: 'Yard', dropAddress: 'RTO' },
              vehicleRequirement: { vehicle: null },
            },
            driver: { id: 'd2', profileImageUrl: null, user: { fullName: 'D2', phone: '888' }, _count: { trips: 2 } },
          },
          {
            id: 'trip-legacy',
            orderId: 'ord-legacy',
            code: 'TRP-LEG',
            status: TripStatus.ONGOING,
            category: 'DELIVERY',
            otpRequired: true,
            scheduledAt,
            createdAt: startedAt,
            execution: { startedAt, completedAt: null, dropOtp: null, yardReceiverOtp: null },
            order: {
              id: 'ord-legacy',
              code: 'ORD-LEG',
              category: 'DELIVERY',
              otpRequired: true,
              deliveryOtp: '4321',
              yardReceiverOtp: null,
              fare: null,
              route: { pickupAddress: 'Yard', dropAddress: 'Customer' },
              vehicleRequirement: { vehicle: null },
            },
            driver: { id: 'd3', profileImageUrl: null, user: { fullName: 'D3', phone: '777' }, _count: { trips: 3 } },
          },
        ],
      }),
    };

    const result = await new CompanyDashboardService(repository).getOverview(companyId, limits);
    expect(result.activeJourneys.items.map((item) => item.verificationOtp)).toEqual([
      '654321',
      null,
      '004321',
    ]);
  });
});
