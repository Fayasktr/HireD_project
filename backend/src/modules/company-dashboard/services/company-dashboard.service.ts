import { OrderStatus, TripStatus } from '@prisma/client';
import { resolveExistingB2bOtp } from '@shared/utils/otp.util';
import { ICompanyDashboardRepository } from '../repositories/company-dashboard.repository';
import {
  CompanyBadgeCounts,
  CompanyDashboardLimits,
  CompanyDashboardOverview,
  CompanyDashboardAnalytics,
  DashboardAnalyticsBucket,
  DashboardAnalyticsPeriod,
  ScheduledDepartureItem,
  ActiveJourneyItem,
  RecentTransportRequestItem,
} from '../types/company-dashboard.types';

const dayLabel = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', month: 'short', day: 'numeric' });
const monthLabel = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', month: 'short', year: 'numeric' });
const istDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit',
});

interface AnalyticsBucketWindow {
  key: string;
  label: string;
  startDate: string;
  endDate: string;
  start: Date;
  end: Date;
}

interface AnalyticsPeriodWindow {
  date: string;
  start: Date;
  end: Date;
  buckets: AnalyticsBucketWindow[];
}

function addCalendarDays(date: string, days: number): string {
  const [year, month, day] = date.split('-').map(Number);
  const result = utcDate(year, month, day + days);
  return `${result.getUTCFullYear()}-${String(result.getUTCMonth() + 1).padStart(2, '0')}-${String(result.getUTCDate()).padStart(2, '0')}`;
}

function dateFromUtcParts(year: number, month: number, day: number): string {
  const result = utcDate(year, month, day);
  return `${result.getUTCFullYear()}-${String(result.getUTCMonth() + 1).padStart(2, '0')}-${String(result.getUTCDate()).padStart(2, '0')}`;
}

function utcDate(year: number, month: number, day: number): Date {
  const result = new Date(0);
  result.setUTCHours(0, 0, 0, 0);
  result.setUTCFullYear(year, month - 1, day);
  return result;
}

function dateOnly(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  const instant = utcDate(year, month, day);
  instant.setUTCMinutes(instant.getUTCMinutes() - (5 * 60 + 30));
  return instant;
}

function displayDay(date: string): string {
  return dayLabel.format(new Date(`${date}T00:00:00.000Z`));
}

function makeWeekStart(date: string): string {
  const [year, month, day] = date.split('-').map(Number);
  const utcCalendarDate = utcDate(year, month, day);
  return addCalendarDays(date, -((utcCalendarDate.getUTCDay() + 6) % 7));
}

function currentIstDate(): string {
  return istCalendarDate(new Date());
}

function makeAnalyticsWindow(period: DashboardAnalyticsPeriod, date: string): AnalyticsPeriodWindow {
  const [year, month] = date.split('-').map(Number);
  let first: string;
  let bucketCount: number;
  let step: (index: number) => string;
  let keyFor: (startDate: string) => string;
  let labelFor: (startDate: string, index: number) => string;

  if (period === 'day') {
    first = addCalendarDays(date, -6);
    bucketCount = 7;
    step = (index) => addCalendarDays(first, index);
    keyFor = (startDate) => startDate;
    labelFor = (startDate) => displayDay(startDate);
  } else if (period === 'week') {
    const anchorMonday = makeWeekStart(date);
    first = addCalendarDays(anchorMonday, -49);
    bucketCount = 8;
    step = (index) => addCalendarDays(first, index * 7);
    keyFor = (startDate) => startDate;
    labelFor = (startDate, index) => {
      if (index === bucketCount - 1) {
        return makeWeekStart(currentIstDate()) === startDate ? 'Current week' : 'Selected week';
      }
      return `Week of ${displayDay(startDate)}`;
    };
  } else if (period === 'month') {
    first = dateFromUtcParts(year, month - 11, 1);
    bucketCount = 12;
    step = (index) => {
      return dateFromUtcParts(Number(first.slice(0, 4)), Number(first.slice(5, 7)) + index, 1);
    };
    keyFor = (startDate) => startDate.slice(0, 7);
    labelFor = (startDate) => monthLabel.format(new Date(`${startDate}T00:00:00.000Z`));
  } else {
    first = dateFromUtcParts(year - 3, 1, 1);
    bucketCount = 4;
    step = (index) => dateFromUtcParts(year - 3 + index, 1, 1);
    keyFor = (startDate) => startDate.slice(0, 4);
    labelFor = (_startDate, index) => String(year - 3 + index);
  }

  const buckets: AnalyticsBucketWindow[] = Array.from({ length: bucketCount }, (_, index) => {
    const startDate = step(index);
    const nextStartDate = period === 'day'
      ? addCalendarDays(startDate, 1)
      : period === 'week'
        ? addCalendarDays(startDate, 7)
        : period === 'month'
          ? dateFromUtcParts(Number(startDate.slice(0, 4)), Number(startDate.slice(5, 7)) + 1, 1)
          : dateFromUtcParts(Number(startDate.slice(0, 4)) + 1, 1, 1);
    return {
      key: keyFor(startDate),
      label: labelFor(startDate, index),
      startDate,
      endDate: addCalendarDays(nextStartDate, -1),
      start: dateOnly(startDate),
      end: dateOnly(nextStartDate),
    };
  });

  return { date, start: buckets[0].start, end: buckets[buckets.length - 1].end, buckets };
}

function istCalendarDate(now: Date): string {
  const parts = istDateFormatter.formatToParts(now);
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
  return `${value('year')}-${value('month')}-${value('day')}`;
}

function getIstDayWindow(now: Date): { date: string; start: Date; end: Date } {
  const date = istCalendarDate(now);
  const nextDate = addCalendarDays(date, 1);
  const start = new Date(`${date}T00:00:00+05:30`);
  const end = new Date(`${nextDate}T00:00:00+05:30`);
  return { date, start, end };
}

function statusLabel(status: OrderStatus): string {
  const labels: Record<OrderStatus, string> = {
    [OrderStatus.DRAFT]: 'Draft',
    [OrderStatus.RECEIVED]: 'Received',
    [OrderStatus.ACCEPTED]: 'Accepted',
    [OrderStatus.DRIVER_ASSIGNED]: 'Driver assigned',
    [OrderStatus.ONGOING]: 'Ongoing',
    [OrderStatus.REJECTED]: 'Rejected',
    [OrderStatus.CANCELLED]: 'Cancelled',
    [OrderStatus.COMPLETED]: 'Completed',
    [OrderStatus.HELD_FOR_CREDIT_APPROVAL]: 'Held for credit approval',
  };
  return labels[status];
}

function tripStatusText(status: TripStatus): string {
  const labels: Partial<Record<TripStatus, string>> = {
    [TripStatus.DRIVER_REACHED_PICKUP]: 'Driver reached pickup',
    [TripStatus.ONGOING]: 'Journey in progress',
    [TripStatus.DRIVER_REACHED_DESTINATION]: 'Driver reached destination',
  };
  return labels[status] ?? status;
}

const recentTransportRequestStatuses = new Set<OrderStatus>([
  OrderStatus.RECEIVED,
  OrderStatus.ACCEPTED,
  OrderStatus.DRIVER_ASSIGNED,
]);

export interface ICompanyDashboardService {
  getBadgeCounts(companyId: string): Promise<CompanyBadgeCounts>;
  getOverview(companyId: string, limits: CompanyDashboardLimits): Promise<CompanyDashboardOverview>;
  getAnalytics(
    companyId: string,
    period: DashboardAnalyticsPeriod,
    date?: string
  ): Promise<CompanyDashboardAnalytics>;
}

export class CompanyDashboardService implements ICompanyDashboardService {
  constructor(private readonly repository: ICompanyDashboardRepository) {}

  async getBadgeCounts(companyId: string): Promise<CompanyBadgeCounts> {
    return this.repository.getBadgeCounts(companyId);
  }

  async getOverview(companyId: string, limits: CompanyDashboardLimits): Promise<CompanyDashboardOverview> {
    const now = new Date();
    const window = { ...getIstDayWindow(now), now };
    const records = await this.repository.getOverviewRecords(companyId, limits, window);

    const scheduledItems: ScheduledDepartureItem[] = records.departures.flatMap((order) => {
      if (!order.route?.scheduledAt) return [];
      const orderVehicle = order.vehicleRequirement?.vehicle;
      const vehicle = orderVehicle?.companyId === companyId ? orderVehicle : null;
      const trip = order.trip;
      const driver = trip?.driver;
      return [{
        id: order.id,
        reference: order.code,
        scheduledDepartureAt: order.route!.scheduledAt!.toISOString(),
        amount: order.fare?.amount?.toNumber() ?? null,
        pickupLocation: order.route?.pickupAddress ?? null,
        pickupSub: null,
        destination: order.route?.dropAddress ?? null,
        dropSub: null,
        vehicleCategory: order.vehicleRequirement?.vehicleNeeded ?? vehicle?.vehicleType ?? null,
        status: order.status,
        statusLabel: statusLabel(order.status),
        driver: driver ? {
          id: driver.id,
          name: driver.user.fullName ?? '',
          phone: driver.user.phone ?? '',
          avatarUrl: driver.profileImageUrl,
          vehicleModel: vehicle?.makeAndModel ?? null,
          plateNumber: vehicle?.registrationNumber ?? null,
        } : null,
        vehicle: vehicle ? {
          id: vehicle.id,
          model: vehicle.makeAndModel,
          plateNumber: vehicle.registrationNumber,
          category: vehicle.vehicleType,
        } : null,
      }];
    });

    const activeItems: ActiveJourneyItem[] = records.activeTrips.flatMap((trip) => {
      if (!trip.order) return [];
      const tripVehicle = trip.order.vehicleRequirement?.vehicle;
      const vehicle = tripVehicle?.companyId === companyId ? tripVehicle : null;
      const resolvedOtp = resolveExistingB2bOtp({
        category: trip.category ?? trip.order.category,
        otpRequired: trip.otpRequired ?? trip.order.otpRequired,
        dropOtp: trip.execution?.dropOtp,
        yardReceiverOtp: trip.execution?.yardReceiverOtp,
        orderDeliveryOtp: trip.order.deliveryOtp,
        orderYardReceiverOtp: trip.order.yardReceiverOtp,
      });
      return [{
        id: trip.id,
        orderId: trip.order.id,
        amount: trip.order.fare?.amount?.toNumber() ?? null,
        reference: trip.order.code,
        startedAt: trip.execution?.startedAt?.toISOString() ?? null,
        status: trip.status,
        statusText: tripStatusText(trip.status),
        pickupLocation: trip.order.route?.pickupAddress ?? null,
        destination: trip.order.route?.dropAddress ?? null,
        // The schema's etaMinutes is a route estimate, not live remaining time.
        estimatedArrivalMinutes: null,
        distanceRemainingKm: null,
        currentSpeedKmh: null,
        // Only surface an already-issued OTP on an active trip; never generate one here.
        verificationOtp: resolvedOtp.otp,
        timeline: {
          assignedAt: trip.createdAt.toISOString(),
          arrivedAt: null,
          startedAt: trip.execution?.startedAt?.toISOString() ?? null,
          destinationEta: null,
        },
        driver: {
          id: trip.driver.id,
          name: trip.driver.user.fullName ?? '',
          phone: trip.driver.user.phone ?? '',
          rating: null,
          completedTrips: trip.driver._count.trips,
          avatarUrl: trip.driver.profileImageUrl,
        },
        vehicle: vehicle ? { model: vehicle.makeAndModel, plateNumber: vehicle.registrationNumber } : null,
      }];
    });

    const requestItems: RecentTransportRequestItem[] = records.recentOrders
      .filter((order) => recentTransportRequestStatuses.has(order.status))
      .map((order) => {
        const orderVehicle = order.vehicleRequirement?.vehicle;
        return {
          id: order.id,
          reference: order.code,
          createdAt: order.createdAt.toISOString(),
          amount: order.fare?.amount?.toNumber() ?? null,
          scheduledAt: order.route?.scheduledAt?.toISOString() ?? null,
          pickupLocation: order.route?.pickupAddress ?? null,
          destination: order.route?.dropAddress ?? null,
          vehicleCategory: order.vehicleRequirement?.vehicleNeeded
            ?? (orderVehicle?.companyId === companyId ? orderVehicle.vehicleType : null),
          driverName: order.status === OrderStatus.DRIVER_ASSIGNED
            ? order.trip?.driver.user.fullName ?? null
            : null,
          driverProfileImageUrl: order.status === OrderStatus.DRIVER_ASSIGNED
            ? order.trip?.driver.profileImageUrl ?? null
            : null,
          vehicleName: order.status === OrderStatus.DRIVER_ASSIGNED && orderVehicle?.companyId === companyId
            ? orderVehicle.makeAndModel
            : null,
          status: order.status,
          canCancel: order.status === OrderStatus.RECEIVED && order.trip === null,
        };
      });

    return {
      scheduledDepartures: { date: window.date, count: scheduledItems.length, limit: limits.scheduledLimit, items: scheduledItems },
      activeJourneys: { count: activeItems.length, limit: limits.activeLimit, items: activeItems },
      recentTransportRequests: { count: requestItems.length, limit: limits.recentRequestLimit, items: requestItems },
    };
  }

  async getAnalytics(
    companyId: string,
    period: DashboardAnalyticsPeriod,
    date = currentIstDate()
  ): Promise<CompanyDashboardAnalytics> {
    const periodWindow = makeAnalyticsWindow(period, date);
    const aggregates = await this.repository.getAnalyticsAggregates(companyId, period, {
      start: periodWindow.start,
      end: periodWindow.end,
    });
    const aggregateByKey = new Map(aggregates.map((aggregate) => [aggregate.bucketKey, aggregate]));

    const buckets: DashboardAnalyticsBucket[] = periodWindow.buckets.map((bucket) => {
      const aggregate = aggregateByKey.get(bucket.key);
      return {
        key: bucket.key,
        label: bucket.label,
        startDate: bucket.startDate,
        endDate: bucket.endDate,
        spending: aggregate?.spending.toFixed(2) ?? '0.00',
        completedTripAmount: aggregate?.spending.toFixed(2) ?? '0.00',
        expenses: aggregate?.expenses.toFixed(2) ?? '0.00',
        tripsScheduled: Number(aggregate?.tripsScheduled ?? 0n),
        tripsCompleted: Number(aggregate?.tripsCompleted ?? 0n),
        avgCostPerTrip: aggregate?.avgCostPerTrip.toFixed(2) ?? '0.00',
      };
    });

    return { period, date, buckets };
  }
}
