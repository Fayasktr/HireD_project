/**
 * Revenue Summary & Margin Intelligence Report
 */

import { TripStatus, TripOutcome } from '@prisma/client';
import {
  RevenueSummaryQueryDto,
  RevenueSummaryReportDto,
  RevenueTrendPointDto,
  TopRevenueClientDto,
} from '../../types/admin-reports.types.js';
import {
  IAdminReportsRepository,
  IRevenueSummaryReportService,
} from '../../types/admin-reports.raw.types.js';
import { round2, parseDateRange, calculatePercentage, resolveEffectiveRegions } from '@/shared/reporting/reporting.helpers.js';

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

function toIstDateKey(date: Date | string): string {
  return new Date(new Date(date).getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export class RevenueSummaryReportService implements IRevenueSummaryReportService {
  constructor(private readonly repository: IAdminReportsRepository) {}

  public async getRevenueSummaryReport(dto: RevenueSummaryQueryDto): Promise<RevenueSummaryReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const effectiveRegions = resolveEffectiveRegions(dto.regionId, dto.regionIds);
    const trips = await this.repository.findTripsForReports({
      ...(effectiveRegions && { regionIds: effectiveRegions }),
      startDate,
      endDate,
    });

    let b2bRevenue = 0;
    let b2cRevenue = 0;
    let b2bTripsCount = 0;
    let b2cTripsCount = 0;
    let driverPayouts = 0;
    let approvedExpenses = 0;
    let disbursedPayouts = 0;

    const trendMap = new Map<string, RevenueTrendPointDto>();
    const clientMap = new Map<string, { companyId: string; companyName: string; revenue: number; tripsCount: number }>();

    for (const trip of trips) {
      const isBilled =
        trip.status === TripStatus.CLOSED ||
        trip.outcome === TripOutcome.COMPLETED;
      if (!isBilled) continue;

      const tripAmount = trip.tripAmount ?? 0;
      const payout = trip.walletCreditAmount ?? 0;
      const expSum = trip.expenses.reduce((acc, e) => acc + e.amount, 0);

      const isB2B = Boolean(trip.order?.companyId);
      if (isB2B) {
        b2bRevenue += tripAmount;
        b2bTripsCount++;
        const companyId = trip.order!.companyId!;
        const companyName = trip.order?.company?.companyName || trip.company || 'Corporate Client';
        const existing = clientMap.get(companyId) ?? { companyId, companyName, revenue: 0, tripsCount: 0 };
        existing.revenue += tripAmount;
        existing.tripsCount += 1;
        clientMap.set(companyId, existing);
      } else {
        b2cRevenue += tripAmount;
        b2cTripsCount++;
      }

      driverPayouts += payout;
      approvedExpenses += expSum;
      if (trip.payoutStatus === 'CREDITED') {
        disbursedPayouts += payout;
      }

      const dateKey = toIstDateKey(trip.completedAt || trip.endedAt || trip.scheduledAt);
      const bucket = trendMap.get(dateKey) ?? {
        date: dateKey,
        grossRevenue: 0,
        driverPayouts: 0,
        expenses: 0,
        netMargin: 0,
        tripsCount: 0,
      };
      bucket.grossRevenue += tripAmount;
      bucket.driverPayouts += payout;
      bucket.expenses += expSum;
      bucket.netMargin += tripAmount - payout - expSum;
      bucket.tripsCount += 1;
      trendMap.set(dateKey, bucket);
    }

    const grossRevenue = round2(b2bRevenue + b2cRevenue);
    const roundedB2B = round2(b2bRevenue);
    const roundedB2C = round2(b2cRevenue);
    const roundedPayouts = round2(driverPayouts);
    const roundedExpenses = round2(approvedExpenses);
    const netMargin = round2(grossRevenue - roundedPayouts - roundedExpenses);
    const marginPercent = grossRevenue > 0 ? round2((netMargin / grossRevenue) * 100) : 0;
    const billedTripsCount = b2bTripsCount + b2cTripsCount;
    const averageRevenuePerTrip = billedTripsCount > 0 ? round2(grossRevenue / billedTripsCount) : 0;
    const roundedDisbursed = round2(disbursedPayouts);
    const pendingPayouts = round2(Math.max(0, roundedPayouts - roundedDisbursed));

    const trend = Array.from(trendMap.values())
      .map((t) => ({
        ...t,
        grossRevenue: round2(t.grossRevenue),
        driverPayouts: round2(t.driverPayouts),
        expenses: round2(t.expenses),
        netMargin: round2(t.netMargin),
      }))
      .sort((a, b) => a.date.localeCompare(b.date));

    const channelSplit = [
      {
        channel: 'B2B' as const,
        label: 'B2B Corporate',
        revenue: roundedB2B,
        tripsCount: b2bTripsCount,
        percentage: calculatePercentage(roundedB2B, grossRevenue),
      },
      {
        channel: 'B2C' as const,
        label: 'B2C Direct',
        revenue: roundedB2C,
        tripsCount: b2cTripsCount,
        percentage: calculatePercentage(roundedB2C, grossRevenue),
      },
    ];

    const topClients: TopRevenueClientDto[] = Array.from(clientMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5)
      .map((c) => ({
        companyId: c.companyId,
        companyName: c.companyName,
        revenue: round2(c.revenue),
        tripsCount: c.tripsCount,
        sharePercent: calculatePercentage(c.revenue, grossRevenue),
      }));

    return {
      summary: {
        grossRevenue,
        b2bRevenue: roundedB2B,
        b2cRevenue: roundedB2C,
        driverPayouts: roundedPayouts,
        approvedExpenses: roundedExpenses,
        netMargin,
        marginPercent,
        billedTripsCount,
        averageRevenuePerTrip,
        disbursedPayouts: roundedDisbursed,
        pendingPayouts,
      },
      trend,
      channelSplit,
      topClients,
    };
  }
}
