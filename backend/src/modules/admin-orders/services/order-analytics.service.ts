import {
  IAdminOrdersRepository,
  OrderAnalyticsQueryDto,
  OrderAnalyticsResponseDto,
  OrderAnalyticsTimeframe,
} from '../types/admin-orders.types';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const weekLabel = new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: '2-digit', timeZone: 'UTC' });
const dayLabel = new Intl.DateTimeFormat('en', { month: 'short', day: '2-digit', timeZone: 'UTC' });
const monthLabel = new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' });

function utcDayStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function utcHourStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), 0, 0));
}

function defaultAnalyticsStart(timeframe: OrderAnalyticsTimeframe, endDate: Date): Date {
  if (timeframe === 'DAY') return utcDayStart(endDate);
  if (timeframe === 'WEEK') return new Date(utcDayStart(endDate).getTime() - 6 * DAY_MS);
  if (timeframe === 'MONTH') return new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), 1));
  return new Date(Date.UTC(endDate.getUTCFullYear(), 0, 1));
}

function bucketStartFor(date: Date, timeframe: OrderAnalyticsTimeframe): Date {
  if (timeframe === 'DAY') return utcHourStart(date);
  if (timeframe === 'WEEK' || timeframe === 'MONTH') return utcDayStart(date);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function analyticsLabel(date: Date, timeframe: OrderAnalyticsTimeframe): string {
  if (timeframe === 'DAY') {
    return `${String(date.getUTCHours()).padStart(2, '0')}:00`;
  }
  if (timeframe === 'WEEK') {
    return weekLabel.format(date);
  }
  if (timeframe === 'MONTH') {
    return dayLabel.format(date);
  }
  return monthLabel.format(date);
}

export class OrderAnalyticsService {
  constructor(private readonly repo: IAdminOrdersRepository) {}

  // compute time-bucketed order analytics and trend metrics
  public async getOrderAnalytics(
    query: OrderAnalyticsQueryDto,
    now: Date = new Date()
  ): Promise<OrderAnalyticsResponseDto> {
    const timeframe: OrderAnalyticsTimeframe = query.timeframe
      ? (String(query.timeframe).toUpperCase() as OrderAnalyticsTimeframe)
      : 'WEEK';

    let endDate: Date;
    if (query.endDate) {
      endDate = new Date(query.endDate);
      if (timeframe === 'DAY' && query.endDate.length <= 10) {
        endDate = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate(), 23, 59, 59, 999));
      }
    } else if (timeframe === 'DAY' && query.startDate) {
      const d = new Date(query.startDate);
      endDate = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
    } else {
      endDate = now;
    }

    let startDate: Date;
    if (query.startDate) {
      startDate = new Date(query.startDate);
      if (timeframe === 'DAY' && query.startDate.length <= 10) {
        startDate = utcDayStart(startDate);
      }
    } else {
      startDate = defaultAnalyticsStart(timeframe, endDate);
    }

    const rangeDuration = endDate.getTime() - startDate.getTime() + 1;
    const precedingEndDate = new Date(startDate.getTime() - 1);
    const precedingStartDate = new Date(precedingEndDate.getTime() - rangeDuration + 1);

    const [records, precedingCounts] = await Promise.all([
      this.repo.getOrderAnalyticsBuckets({
        startDate,
        endDate,
        precedingStartDate,
        precedingEndDate,
        timeframe,
        companyId: query.companyId,
        ...(query.regionIds && { regionIds: query.regionIds }),
      }),
      query.regionIds
        ? this.repo.getOrderAnalyticsCounts(precedingStartDate, precedingEndDate, query.companyId, query.regionIds)
        : this.repo.getOrderAnalyticsCounts(precedingStartDate, precedingEndDate, query.companyId),
    ]);

    const bucketStarts: Date[] = [];
    let cursor = bucketStartFor(startDate, timeframe);
    let displayEndDate = endDate;
    if (timeframe === 'DAY') {
      displayEndDate = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate(), 23, 0, 0, 0));
    } else if (timeframe === 'YEAR') {
      displayEndDate = new Date(Date.UTC(startDate.getUTCFullYear(), 11, 1));
    }

    while (cursor.getTime() <= displayEndDate.getTime()) {
      bucketStarts.push(cursor);
      if (timeframe === 'DAY') {
        cursor = new Date(cursor.getTime() + HOUR_MS);
      } else if (timeframe === 'YEAR') {
        cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
      } else {
        cursor = new Date(cursor.getTime() + DAY_MS);
      }
    }

    const countsByBucket = new Map<number, { completed: number; rejected: number; cancelled: number; pending: number; confirmed: number }>();
    for (const record of records) {
      const bucketStart = bucketStartFor(record.bucketTime, timeframe).getTime();
      const counts = countsByBucket.get(bucketStart) ?? { completed: 0, rejected: 0, cancelled: 0, pending: 0, confirmed: 0 };
      counts.completed += record.completed || 0;
      counts.rejected += record.rejected || 0;
      counts.cancelled += record.cancelled || 0;
      counts.pending += record.pending || 0;
      counts.confirmed += record.confirmed || 0;
      countsByBucket.set(bucketStart, counts);
    }

    const points = bucketStarts.map((bucketStart) => {
      const counts = countsByBucket.get(bucketStart.getTime()) ?? { completed: 0, rejected: 0, cancelled: 0, pending: 0, confirmed: 0 };
      const total = counts.completed + counts.rejected + counts.cancelled + counts.pending + counts.confirmed;
      return {
        label: analyticsLabel(bucketStart, timeframe),
        timestamp: bucketStart.toISOString(),
        ...counts,
        total,
      };
    });

    const completedOrders = points.reduce((sum, p) => sum + p.completed, 0);
    const rejectedOrders = points.reduce((sum, p) => sum + p.rejected, 0);
    const cancelledOrders = points.reduce((sum, p) => sum + p.cancelled, 0);
    const pendingOrders = points.reduce((sum, p) => sum + p.pending, 0);
    const confirmedOrders = points.reduce((sum, p) => sum + p.confirmed, 0);
    const totalOrders = completedOrders + rejectedOrders + cancelledOrders + pendingOrders + confirmedOrders;

    const precedingTotal =
      (precedingCounts.completed || 0) +
      (precedingCounts.rejected || 0) +
      (precedingCounts.cancelled || 0) +
      (precedingCounts.pending || 0) +
      (precedingCounts.confirmed || 0);

    const defaultPeak = points[0] || { label: 'N/A', total: 0 };
    const peak = points.reduce((best, p) => (p.total > best.total ? p : best), defaultPeak);

    return {
      timeframe,
      summary: {
        totalOrders,
        completedOrders,
        rejectedOrders,
        cancelledOrders,
        pendingOrders,
        confirmedOrders,
        fulfillmentRate: totalOrders > 0 ? Number(((completedOrders / totalOrders) * 100).toFixed(1)) : 0,
        rejectionRate: totalOrders > 0 ? Number(((rejectedOrders / totalOrders) * 100).toFixed(1)) : 0,
        cancellationRate: totalOrders > 0 ? Number(((cancelledOrders / totalOrders) * 100).toFixed(1)) : 0,
        trendPercentage: Number((((totalOrders - precedingTotal) / Math.max(precedingTotal, 1)) * 100).toFixed(1)),
        peakPeriod: { label: peak.label, count: peak.total },
      },
      points,
    };
  }
}
