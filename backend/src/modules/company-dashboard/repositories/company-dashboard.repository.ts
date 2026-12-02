import { prisma as defaultPrisma } from '@shared/database/prisma';
import { OrderStatus, Prisma, PrismaClient, TripOutcome, TripStatus } from '@prisma/client';
import {
  CompanyBadgeCounts,
  CompanyDashboardLimits,
  DashboardAnalyticsPeriod,
} from '../types/company-dashboard.types';

export interface CompanyDashboardWindow {
  date: string;
  start: Date;
  end: Date;
  now: Date;
}

export interface DashboardAnalyticsWindow {
  start: Date;
  end: Date;
}

export interface DashboardAnalyticsAggregate {
  bucketKey: string;
  spending: Prisma.Decimal;
  expenses: Prisma.Decimal;
  tripsScheduled: bigint;
  tripsCompleted: bigint;
  avgCostPerTrip: Prisma.Decimal;
}

const departureOrderSelect = Prisma.validator<Prisma.OrderSelect>()({
  id: true,
  code: true,
  status: true,
  fare: { select: { amount: true } },
  route: { select: { scheduledAt: true, pickupAddress: true, dropAddress: true } },
  vehicleRequirement: {
    select: {
      vehicleNeeded: true,
      vehicle: {
        select: {
          id: true,
          companyId: true,
          makeAndModel: true,
          registrationNumber: true,
          vehicleType: true,
        },
      },
    },
  },
  trip: {
    select: {
      status: true,
      driver: {
        select: {
          id: true,
          profileImageUrl: true,
          user: { select: { fullName: true, phone: true } },
        },
      },
    },
  },
});

const activeTripSelect = Prisma.validator<Prisma.TripSelect>()({
  id: true,
  orderId: true,
  code: true,
  status: true,
  category: true,
  otpRequired: true,
  scheduledAt: true,
  createdAt: true,
  execution: {
    select: {
      startedAt: true,
      completedAt: true,
      dropOtp: true,
      yardReceiverOtp: true,
    },
  },
  order: {
    select: {
      id: true,
      code: true,
      category: true,
      otpRequired: true,
      deliveryOtp: true,
      yardReceiverOtp: true,
      fare: { select: { amount: true } },
      route: { select: { pickupAddress: true, dropAddress: true } },
      vehicleRequirement: {
        select: {
          vehicle: { select: { companyId: true, makeAndModel: true, registrationNumber: true } },
        },
      },
    },
  },
  driver: {
    select: {
      id: true,
      profileImageUrl: true,
      user: { select: { fullName: true, phone: true } },
      _count: { select: { trips: { where: { closure: { is: { outcome: TripOutcome.COMPLETED } } } } } },
    },
  },
});

const recentOrderSelect = Prisma.validator<Prisma.OrderSelect>()({
  id: true,
  code: true,
  status: true,
  fare: { select: { amount: true } },
  createdAt: true,
  route: { select: { scheduledAt: true, pickupAddress: true, dropAddress: true } },
  vehicleRequirement: {
    select: {
      vehicleNeeded: true,
      vehicle: { select: { companyId: true, vehicleType: true, makeAndModel: true } },
    },
  },
  trip: {
    select: {
      id: true,
      driverId: true,
      driver: {
        select: {
          profileImageUrl: true,
          user: { select: { fullName: true } },
        },
      },
    },
  },
});

type DepartureRecord = Prisma.OrderGetPayload<{ select: typeof departureOrderSelect }>;
type ActiveTripRecord = Prisma.TripGetPayload<{ select: typeof activeTripSelect }>;
type RecentOrderRecord = Prisma.OrderGetPayload<{ select: typeof recentOrderSelect }>;

export interface ICompanyDashboardRepository {
  getBadgeCounts(companyId: string): Promise<CompanyBadgeCounts>;
  getOverviewRecords(companyId: string, limits: CompanyDashboardLimits, window: CompanyDashboardWindow): Promise<{
    departures: DepartureRecord[];
    activeTrips: ActiveTripRecord[];
    recentOrders: RecentOrderRecord[];
  }>;
  getAnalyticsAggregates(
    companyId: string,
    period: DashboardAnalyticsPeriod,
    window: DashboardAnalyticsWindow
  ): Promise<DashboardAnalyticsAggregate[]>;
}

export class PrismaCompanyDashboardRepository implements ICompanyDashboardRepository {
  constructor(private readonly prisma: PrismaClient = defaultPrisma) {}

  async getBadgeCounts(companyId: string): Promise<CompanyBadgeCounts> {
    const [fleetCount, orderCounts, activeTripsCount] = await Promise.all([
      this.prisma.companyVehicle.count({ where: { companyId, deletedAt: null } }),
      this.prisma.order.groupBy({
        by: ['status'],
        where: { companyId, status: { not: OrderStatus.DRAFT } },
        _count: { _all: true },
      }),
      this.prisma.trip.count({
        where: {
          status: { in: [TripStatus.ASSIGNED, TripStatus.ONGOING] },
          order: { companyId },
        },
      }),
    ]);

    let pendingRequestsCount = 0;
    let totalRequestsCount = 0;
    for (const { status, _count } of orderCounts) {
      totalRequestsCount += _count._all;
      if (status === OrderStatus.RECEIVED || status === OrderStatus.HELD_FOR_CREDIT_APPROVAL) {
        pendingRequestsCount += _count._all;
      }
    }
    return { fleetCount, pendingRequestsCount, activeTripsCount, totalRequestsCount };
  }

  async getOverviewRecords(companyId: string, limits: CompanyDashboardLimits, window: CompanyDashboardWindow) {
    const [departures, activeTrips, recentOrders] = await Promise.all([
      this.prisma.order.findMany({
        where: {
          companyId,
          status: { in: [OrderStatus.ACCEPTED, OrderStatus.DRIVER_ASSIGNED] },
          route: { is: { scheduledAt: { gte: window.start, lt: window.end } } },
          OR: [
            { trip: null },
            { trip: { is: { status: TripStatus.ASSIGNED } } },
          ],
        },
        select: departureOrderSelect,
        orderBy: { route: { scheduledAt: 'asc' } },
        take: limits.scheduledLimit,
      }),
      this.prisma.trip.findMany({
        where: {
          status: {
            in: [
              TripStatus.DRIVER_REACHED_PICKUP,
              TripStatus.ONGOING,
              TripStatus.DRIVER_REACHED_DESTINATION,
            ],
          },
          scheduledAt: { lte: window.now },
          execution: { is: { completedAt: null } },
          order: {
            is: {
              companyId,
              status: { notIn: [OrderStatus.COMPLETED, OrderStatus.CANCELLED, OrderStatus.REJECTED] },
            },
          },
        },
        select: activeTripSelect,
        orderBy: [{ execution: { startedAt: { sort: 'desc', nulls: 'last' } } }, { createdAt: 'desc' }],
        take: limits.activeLimit,
      }),
      this.prisma.order.findMany({
        where: {
          companyId,
          status: { in: [OrderStatus.RECEIVED, OrderStatus.ACCEPTED, OrderStatus.DRIVER_ASSIGNED] },
        },
        select: recentOrderSelect,
        orderBy: { createdAt: 'desc' },
        take: limits.recentRequestLimit,
      }),
    ]);
    return { departures, activeTrips, recentOrders };
  }

  async getAnalyticsAggregates(
    companyId: string,
    period: DashboardAnalyticsPeriod,
    window: DashboardAnalyticsWindow
  ): Promise<DashboardAnalyticsAggregate[]> {
    const format = period === 'day' || period === 'week' ? 'YYYY-MM-DD' : period === 'month' ? 'YYYY-MM' : 'YYYY';
    return this.prisma.$queryRaw<DashboardAnalyticsAggregate[]>(Prisma.sql`
      WITH scoped_orders AS (
        SELECT o.id, o.status, o.updated_at, r.scheduled_at, f.amount AS order_amount,
               t.id AS trip_id, t.status AS trip_status, cl.outcome AS trip_outcome,
               ex.completed_at, ex.ended_at, tc.trip_amount, tc.wallet_credit_amount,
               tc.company_share_amount, tc.driver_split_percent,
               co.driver_split_percent AS default_driver_split_percent
        FROM orders o
        JOIN companies co ON co.id = o.company_id
        LEFT JOIN order_routes r ON r.order_id = o.id
        LEFT JOIN order_fares f ON f.order_id = o.id
        LEFT JOIN trips t ON t.order_id = o.id
        LEFT JOIN trip_closures cl ON cl.trip_id = t.id
        LEFT JOIN trip_executions ex ON ex.trip_id = t.id
        LEFT JOIN trip_commercials tc ON tc.trip_id = t.id
        WHERE o.company_id = ${companyId}::uuid
          AND (
            (r.scheduled_at >= ${window.start}::timestamptz AND r.scheduled_at < ${window.end}::timestamptz)
            OR (o.updated_at >= ${window.start}::timestamptz AND o.updated_at < ${window.end}::timestamptz)
            OR (ex.completed_at >= ${window.start}::timestamptz AND ex.completed_at < ${window.end}::timestamptz)
            OR (ex.ended_at >= ${window.start}::timestamptz AND ex.ended_at < ${window.end}::timestamptz)
          )
      ), scheduled AS (
        SELECT to_char(
                 date_trunc(${period}, scheduled_at AT TIME ZONE 'Asia/Kolkata'),
                 ${format}
               ) AS bucket_key,
               COUNT(DISTINCT id)::bigint AS trips_scheduled
        FROM scoped_orders
        WHERE scheduled_at >= ${window.start}::timestamptz
          AND scheduled_at < ${window.end}::timestamptz
          AND status::text IN ('RECEIVED', 'ACCEPTED', 'DRIVER_ASSIGNED', 'ONGOING', 'COMPLETED')
        GROUP BY bucket_key
      ), completed_events AS (
        SELECT id,
               CASE
                 WHEN trip_status::text = 'CLOSED' AND trip_outcome::text = 'COMPLETED'
                   THEN COALESCE(completed_at, ended_at, updated_at)
                 ELSE updated_at
               END AS completion_time,
               CASE
                 WHEN trip_amount IS NOT NULL THEN trip_amount
                 WHEN wallet_credit_amount IS NOT NULL AND company_share_amount IS NOT NULL
                   THEN wallet_credit_amount + company_share_amount
                 WHEN wallet_credit_amount IS NOT NULL THEN
                   CASE
                     WHEN COALESCE(driver_split_percent, default_driver_split_percent, 80.00) > 0
                       THEN ROUND(
                         wallet_credit_amount /
                         (COALESCE(driver_split_percent, default_driver_split_percent, 80.00) / 100.00),
                         2
                       )
                     ELSE ROUND(wallet_credit_amount, 2)
                   END
                  ELSE COALESCE(order_amount, 0.00::numeric)
               END AS billable_amount
        FROM scoped_orders
        WHERE status::text NOT IN ('DRAFT', 'CANCELLED', 'REJECTED')
          AND (trip_id IS NULL OR (
            COALESCE(trip_status::text, '') NOT IN ('CANCELLED', 'FAILED', 'MISSED', 'INTERRUPTED')
            AND COALESCE(trip_outcome::text, '') NOT IN ('CANCELLED', 'FAILED', 'MISSED', 'INTERRUPTED')
          ))
          AND (
            status::text = 'COMPLETED'
            OR (trip_status::text = 'CLOSED' AND trip_outcome::text = 'COMPLETED')
          )
      ), completed AS (
        SELECT to_char(
                 date_trunc(${period}, completion_time AT TIME ZONE 'Asia/Kolkata'),
                 ${format}
               ) AS bucket_key,
               COUNT(DISTINCT id)::bigint AS trips_completed,
               COALESCE(SUM(billable_amount), 0.00::numeric) AS spending,
               CASE WHEN COUNT(DISTINCT id) = 0 THEN 0.00::numeric
                 ELSE ROUND(COALESCE(SUM(billable_amount), 0.00::numeric) / COUNT(DISTINCT id), 2)
               END AS avg_cost_per_trip
        FROM completed_events
        WHERE completion_time >= ${window.start}::timestamptz
          AND completion_time < ${window.end}::timestamptz
        GROUP BY bucket_key
      ), expenses AS (
        SELECT to_char(
                 date_trunc(${period}, e.created_at AT TIME ZONE 'Asia/Kolkata'),
                 ${format}
               ) AS bucket_key,
               COALESCE(SUM(e.amount), 0.00::numeric) AS expenses
        FROM trip_expenses e
        JOIN trips t ON t.id = e.trip_id
        JOIN orders o ON o.id = t.order_id
        WHERE o.company_id = ${companyId}::uuid
          AND e.status::text <> 'REJECTED'
          AND e.created_at >= ${window.start}::timestamptz
          AND e.created_at < ${window.end}::timestamptz
        GROUP BY bucket_key
      )
      SELECT COALESCE(scheduled.bucket_key, completed.bucket_key, expenses.bucket_key) AS "bucketKey",
             COALESCE(completed.spending, 0.00::numeric) AS spending,
             COALESCE(expenses.expenses, 0.00::numeric) AS expenses,
             COALESCE(scheduled.trips_scheduled, 0)::bigint AS "tripsScheduled",
             COALESCE(completed.trips_completed, 0)::bigint AS "tripsCompleted",
             COALESCE(completed.avg_cost_per_trip, 0.00::numeric) AS "avgCostPerTrip"
      FROM scheduled
      FULL OUTER JOIN completed USING (bucket_key)
      FULL OUTER JOIN expenses USING (bucket_key)
      ORDER BY "bucketKey" ASC
    `);
  }
}
