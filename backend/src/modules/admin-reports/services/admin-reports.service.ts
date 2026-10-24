/**
 * ==============================================================================
 * Admin Reports Domain Analytics Service (EPIC-17: ADM-040 to ADM-046)
 * File: src/modules/admin-reports/services/admin-reports.service.ts
 * Architectural Blueprint: Section 5
 * ==============================================================================
 */

import { TripStatus, OrderStatus, OrderSource, TripOutcome } from '@prisma/client';
import {
  IAdminReportsService,
  IAdminReportsRepository,
  BillingIssuesQueryDto,
  BillingIssuesReportDto,
  BillingIssueItemDto,
  BillingIssuesSummaryDto,
  DriverDelaysQueryDto,
  DriverDelaysReportDto,
  DriverDelayItemDto,
  DriverDelaysSummaryDto,
  ClientPerformanceQueryDto,
  ClientPerformanceReportDto,
  ClientPerformanceItemDto,
  ClientPerformanceSummaryDto,
  DriverPayoutsQueryDto,
  DriverPayoutsReportDto,
  DriverPayoutItemDto,
  DriverPayoutsSummaryDto,
  TripsSummaryQueryDto,
  TripsSummaryDashboardDto,
  HourlyTripVolumeDto,
  TripStatusDistributionDto,
  OrdersSummaryQueryDto,
  OrdersSummaryReportDto,
  ChannelMetricsDto,
  OrderStatusCrossTabDto,
  DriverWorkActivityQueryDto,
  DriverWorkActivityReportDto,
  DriverWorkActivityItemDto,
  DriverWorkActivitySummaryDto,
  ReportPaginationMeta,
  DateRangeFilterDto,
} from '../types/admin-reports.types.js';

/**
 * Financial 2-decimal rounding helper (immune to IEEE-754 precision drift)
 */
export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

/**
 * 1-decimal rounding helper for hours & averages
 */
export function round1(value: number): number {
  return Math.round((value + Number.EPSILON) * 10) / 10;
}

/**
 * Percentage helper strictly clamped between 0.00% and 100.00%
 */
export function calculatePercentage(numerator: number, denominator: number): number {
  if (denominator <= 0 || isNaN(numerator) || isNaN(denominator) || numerator <= 0) {
    return 0;
  }
  const pct = (numerator / denominator) * 100;
  return Math.max(0, Math.min(100, round2(pct)));
}

/**
 * Generic array pagination slicing helper
 */
export function paginate<T>(
  items: T[],
  page: number = 1,
  limit: number = 20
): { paginatedItems: T[]; pagination: ReportPaginationMeta } {
  const total = items.length;
  const safePage = Math.max(1, page);
  const safeLimit = Math.max(1, Math.min(100, limit));
  const totalPages = Math.ceil(total / safeLimit) || 1;
  const offset = (safePage - 1) * safeLimit;
  const paginatedItems = items.slice(offset, offset + safeLimit);

  return {
    paginatedItems,
    pagination: {
      page: safePage,
      limit: safeLimit,
      total,
      totalPages,
    },
  };
}

/**
 * Normalizes ISO date filter strings to Date boundaries
 */
export function parseDateRange(dto: DateRangeFilterDto): { startDate?: Date; endDate?: Date } {
  let startDate: Date | undefined;
  let endDate: Date | undefined;

  if (dto.startDate) {
    startDate = dto.startDate.length === 10
      ? new Date(`${dto.startDate}T00:00:00.000Z`)
      : new Date(dto.startDate);
  }

  if (dto.endDate) {
    endDate = dto.endDate.length === 10
      ? new Date(`${dto.endDate}T23:59:59.999Z`)
      : new Date(dto.endDate);
  }

  return { startDate, endDate };
}

export class AdminReportsService implements IAdminReportsService {
  constructor(private readonly repository: IAdminReportsRepository) {}

  // ============================================================================
  // 1. ADM-040 (US-089): Billing Issues & Discrepancies Report
  // ============================================================================
  public async getBillingIssuesReport(dto: BillingIssuesQueryDto): Promise<BillingIssuesReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const trips = await this.repository.findTripsForReports({
      startDate,
      endDate,
      companyId: dto.companyId,
      driverId: dto.driverId,
    });

    const expenseThreshold = dto.expenseThreshold ?? 1000;
    const issues: BillingIssueItemDto[] = [];

    for (const trip of trips) {
      const companyName = trip.order?.company?.companyName || trip.company || 'Unknown Company';
      const companyId = trip.order?.companyId || null;
      const driverName = trip.driver.fullName;
      const driverId = trip.driverId;
      const tripAmount = trip.tripAmount ?? 0;
      const walletCredit = trip.walletCreditAmount ?? 0;
      const companyShare = trip.companyShareAmount ?? 0;
      const driverSplitPercent = trip.driverSplitPercent ?? 0;
      const companySplitPercent = trip.companySplitPercent ?? 0;

      // A. Excessive Expenses Check
      for (const expense of trip.expenses) {
        if (expense.amount > expenseThreshold) {
          const variance = round2(expense.amount - expenseThreshold);
          issues.push({
            issueId: `exp-${expense.id}`,
            issueType: 'EXPENSE_OVER_THRESHOLD',
            tripId: trip.id,
            tripCode: trip.code,
            orderId: trip.orderId,
            orderCode: trip.order?.code || null,
            companyId,
            companyName,
            driverId,
            driverName,
            expectedAmount: round2(expenseThreshold),
            actualAmount: round2(expense.amount),
            varianceAmount: variance,
            reason: `Expense amount (₹${expense.amount}) exceeded allowed policy threshold of ₹${expenseThreshold} (${expense.type}${expense.description ? ': ' + expense.description : ''})`,
            closureNote: trip.closureNote,
            occurredAt: expense.createdAt.toISOString(),
          });
        }
      }

      // B. Split Mismatch Check
      if (tripAmount > 0 && (driverSplitPercent > 0 || companySplitPercent > 0)) {
        const expectedDriverShare = round2((tripAmount * driverSplitPercent) / 100);
        const expectedCompanyShare = round2((tripAmount * companySplitPercent) / 100);
        const driverShareDiff = Math.abs(walletCredit - expectedDriverShare);
        const companyShareDiff = Math.abs(companyShare - expectedCompanyShare);
        const totalShareDiff = Math.abs(round2(walletCredit + companyShare) - tripAmount);

        if (driverShareDiff > 0.05 || companyShareDiff > 0.05 || totalShareDiff > 0.05) {
          const variance = round2(Math.max(driverShareDiff, companyShareDiff, totalShareDiff));
          issues.push({
            issueId: `splt-${trip.id}`,
            issueType: 'SPLIT_MISMATCH',
            tripId: trip.id,
            tripCode: trip.code,
            orderId: trip.orderId,
            orderCode: trip.order?.code || null,
            companyId,
            companyName,
            driverId,
            driverName,
            expectedAmount: expectedDriverShare,
            actualAmount: walletCredit,
            varianceAmount: variance,
            reason: `Revenue split discrepancy: expected driver share ₹${expectedDriverShare} (${driverSplitPercent}%), recorded wallet credit ₹${walletCredit}`,
            closureNote: trip.closureNote,
            occurredAt: (trip.completedAt || trip.endedAt || trip.scheduledAt).toISOString(),
          });
        }
      }

      // C. Admin Closed Payout Check
      if (trip.closedBy === 'ADMIN' || trip.outcome === 'CLOSED_BY_ADMIN' || trip.payoutStatus === 'DECIDED_BY_ADMIN') {
        const isFareOverride =
          trip.closureNote &&
          (trip.closureNote.toLowerCase().includes('overrid') || trip.closureNote.toLowerCase().includes('fare'));

        if (!isFareOverride) {
          const variance = round2(Math.abs(tripAmount - walletCredit));
          issues.push({
            issueId: `admc-${trip.id}`,
            issueType: 'ADMIN_CLOSED_PAYOUT',
            tripId: trip.id,
            tripCode: trip.code,
            orderId: trip.orderId,
            orderCode: trip.order?.code || null,
            companyId,
            companyName,
            driverId,
            driverName,
            expectedAmount: round2(tripAmount),
            actualAmount: round2(walletCredit),
            varianceAmount: variance,
            reason: `Trip payout determined by administrator: ${trip.closureNote || 'Administrative closure override'}`,
            closureNote: trip.closureNote,
            occurredAt: (trip.completedAt || trip.endedAt || trip.scheduledAt).toISOString(),
          });
        }
      }

      // D. Fare Override Check
      if (
        trip.closureNote &&
        (trip.closureNote.toLowerCase().includes('overrid') || trip.closureNote.toLowerCase().includes('fare'))
      ) {
        const expectedAmt = trip.walletCreditAmount ? round2(trip.walletCreditAmount / (trip.driverSplitPercent ? trip.driverSplitPercent / 100 : 0.8)) : tripAmount;
        const variance = round2(Math.abs(expectedAmt - tripAmount));
        issues.push({
          issueId: `frov-${trip.id}`,
          issueType: 'FARE_OVERRIDE',
          tripId: trip.id,
          tripCode: trip.code,
          orderId: trip.orderId,
          orderCode: trip.order?.code || null,
          companyId,
          companyName,
          driverId,
          driverName,
          expectedAmount: expectedAmt,
          actualAmount: tripAmount,
          varianceAmount: variance,
          reason: `Fare manually overridden: ${trip.closureNote}`,
          closureNote: trip.closureNote,
          occurredAt: (trip.completedAt || trip.endedAt || trip.scheduledAt).toISOString(),
        });
      }
    }

    // Apply Filter DTOs
    let filteredIssues = issues;
    if (dto.issueType && dto.issueType !== 'ALL') {
      filteredIssues = filteredIssues.filter((i) => i.issueType === dto.issueType);
    }
    if (dto.minVariance !== undefined && dto.minVariance > 0) {
      filteredIssues = filteredIssues.filter((i) => i.varianceAmount >= dto.minVariance!);
    }

    // Summary Statistics
    const totalDiscrepancies = filteredIssues.length;
    const totalVarianceAmount = round2(filteredIssues.reduce((sum, item) => sum + item.varianceAmount, 0));
    const fareOverridesCount = filteredIssues.filter((i) => i.issueType === 'FARE_OVERRIDE').length;
    const excessiveExpensesCount = filteredIssues.filter((i) => i.issueType === 'EXPENSE_OVER_THRESHOLD').length;
    const splitMismatchesCount = filteredIssues.filter((i) => i.issueType === 'SPLIT_MISMATCH').length;
    const adminClosuresCount = filteredIssues.filter((i) => i.issueType === 'ADMIN_CLOSED_PAYOUT').length;

    const summary: BillingIssuesSummaryDto = {
      totalDiscrepancies,
      totalVarianceAmount,
      fareOverridesCount,
      excessiveExpensesCount,
      splitMismatchesCount,
      adminClosuresCount,
    };

    const { paginatedItems, pagination } = paginate(filteredIssues, dto.page, dto.limit);

    return {
      summary,
      pagination,
      items: paginatedItems,
    };
  }

  // ============================================================================
  // 2. ADM-041 (US-090): Driver Delay & SLA Breach Report
  // ============================================================================
  public async getDriverDelaysReport(dto: DriverDelaysQueryDto): Promise<DriverDelaysReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const trips = await this.repository.findTripsForReports({
      startDate,
      endDate,
      driverId: dto.driverId,
    });

    const minDelayMinutes = dto.minDelayMinutes ?? 30;
    const allEvaluated: DriverDelayItemDto[] = [];

    for (const trip of trips) {
      const scheduledAt = new Date(trip.scheduledAt);
      const startedAt = trip.startedAt ? new Date(trip.startedAt) : null;
      const completedAt = trip.completedAt ? new Date(trip.completedAt) : null;
      const estimatedEtaMinutes = trip.etaMinutes || 0;

      const pickupDelayMinutes = startedAt
        ? Math.max(0, Math.round((startedAt.getTime() - scheduledAt.getTime()) / 60000))
        : 0;

      let actualDurationMinutes = 0;
      if (startedAt && completedAt) {
        actualDurationMinutes = Math.max(0, Math.round((completedAt.getTime() - startedAt.getTime()) / 60000));
      } else if (completedAt) {
        actualDurationMinutes = Math.max(0, Math.round((completedAt.getTime() - scheduledAt.getTime()) / 60000));
      }

      const delayMinutes = completedAt
        ? Math.max(0, Math.round((completedAt.getTime() - scheduledAt.getTime()) / 60000 - estimatedEtaMinutes))
        : Math.max(0, actualDurationMinutes - estimatedEtaMinutes);

      const slaBreached = delayMinutes >= minDelayMinutes;
      const severity: 'NORMAL' | 'MODERATE' | 'CRITICAL' =
        delayMinutes >= 60 ? 'CRITICAL' : delayMinutes >= 30 ? 'MODERATE' : 'NORMAL';

      const interruptionOccurred = trip.concerns && trip.concerns.length > 0;
      const incidentReason = interruptionOccurred ? trip.concerns[0].reason : null;

      allEvaluated.push({
        tripId: trip.id,
        tripCode: trip.code,
        driverId: trip.driverId,
        driverName: trip.driver.fullName,
        driverCode: trip.driver.driverCode,
        companyName: trip.order?.company?.companyName || trip.company || 'Direct Dispatch',
        routeLabel: trip.routeShortLabel || `${trip.pickupAddress} -> ${trip.dropAddress}`,
        scheduledAt: scheduledAt.toISOString(),
        startedAt: startedAt ? startedAt.toISOString() : null,
        completedAt: completedAt ? completedAt.toISOString() : null,
        estimatedEtaMinutes,
        actualDurationMinutes,
        delayMinutes,
        pickupDelayMinutes,
        slaBreached,
        severity,
        interruptionOccurred,
        incidentReason,
      });
    }

    // Filter to delayed trips according to query criteria
    let delayedItems = allEvaluated.filter((item) => item.delayMinutes >= minDelayMinutes);

    if (dto.severity && dto.severity !== 'ALL') {
      delayedItems = delayedItems.filter((item) => item.severity === dto.severity);
    }
    if (dto.hasIncident !== undefined) {
      delayedItems = delayedItems.filter((item) => item.interruptionOccurred === dto.hasIncident);
    }

    const totalTripsEvaluated = allEvaluated.length;
    const totalDelayedTrips = delayedItems.length;
    const slaBreachRate = calculatePercentage(totalDelayedTrips, totalTripsEvaluated);
    const totalDelayMinutes = delayedItems.reduce((acc, item) => acc + item.delayMinutes, 0);
    const averageDelayMinutes = totalDelayedTrips > 0 ? round2(totalDelayMinutes / totalDelayedTrips) : 0;
    const criticalDelaysCount = delayedItems.filter((item) => item.severity === 'CRITICAL').length;
    const incidentsCorrelatedCount = delayedItems.filter((item) => item.interruptionOccurred).length;

    const summary: DriverDelaysSummaryDto = {
      totalTripsEvaluated,
      totalDelayedTrips,
      slaBreachRate,
      totalDelayMinutes,
      averageDelayMinutes,
      criticalDelaysCount,
      incidentsCorrelatedCount,
    };

    const { paginatedItems, pagination } = paginate(delayedItems, dto.page, dto.limit);

    return {
      summary,
      pagination,
      items: paginatedItems,
    };
  }

  // ============================================================================
  // 3. ADM-042 (US-091): Client Order Volume & Success Report
  // ============================================================================
  public async getClientPerformanceReport(dto: ClientPerformanceQueryDto): Promise<ClientPerformanceReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const companies = await this.repository.findCompaniesForReports({
      companyId: dto.companyId,
      startDate,
      endDate,
    });

    const items: ClientPerformanceItemDto[] = [];

    for (const company of companies) {
      const orders = company.orders;
      const totalOrders = orders.length;

      if (dto.minOrders !== undefined && totalOrders < dto.minOrders) {
        continue;
      }

      let completedOrders = 0;
      let cancelledOrders = 0;
      let totalSpend = 0;

      for (const order of orders) {
        const isCompleted =
          order.trip?.outcome === 'COMPLETED' ||
          (order.trip?.status === 'CLOSED' && order.trip?.outcome !== 'CANCELLED' && order.trip?.outcome !== 'MISSED') ||
          order.status === OrderStatus.ACCEPTED && order.trip?.status === TripStatus.CLOSED;

        const isCancelled =
          order.status === OrderStatus.CANCELLED ||
          order.status === OrderStatus.REJECTED ||
          order.trip?.status === TripStatus.CANCELLED ||
          order.trip?.outcome === TripOutcome.CANCELLED;

        if (isCompleted) {
          completedOrders++;
          totalSpend += order.trip?.tripAmount ?? 0;
        } else if (isCancelled) {
          cancelledOrders++;
        }
      }

      const inProgressOrders = Math.max(0, totalOrders - completedOrders - cancelledOrders);
      const completionRate = calculatePercentage(completedOrders, totalOrders);
      const cancellationRate = calculatePercentage(cancelledOrders, totalOrders);
      const roundedSpend = round2(totalSpend);
      const averageOrderValue = completedOrders > 0 ? round2(roundedSpend / completedOrders) : 0;

      items.push({
        companyId: company.id,
        companyName: company.companyName,
        contactPerson: company.contactPerson,
        contactEmail: company.contactEmail,
        totalOrders,
        completedOrders,
        cancelledOrders,
        inProgressOrders,
        completionRate,
        cancellationRate,
        totalSpend: roundedSpend,
        averageOrderValue,
      });
    }

    // Sorting
    const sortBy = dto.sortBy || 'totalOrders';
    const sortOrder = dto.sortOrder || 'desc';
    items.sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'companyName') {
        comparison = a.companyName.localeCompare(b.companyName);
      } else {
        comparison = a[sortBy] - b[sortBy];
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    const totalClientsCount = items.length;
    const totalOrdersAllClients = items.reduce((acc, c) => acc + c.totalOrders, 0);
    const totalCompletedAllClients = items.reduce((acc, c) => acc + c.completedOrders, 0);
    const totalCancelledAllClients = items.reduce((acc, c) => acc + c.cancelledOrders, 0);
    const overallPlatformCompletionRate = calculatePercentage(totalCompletedAllClients, totalOrdersAllClients);
    const totalPlatformRevenue = round2(items.reduce((acc, c) => acc + c.totalSpend, 0));

    const summary: ClientPerformanceSummaryDto = {
      totalClientsCount,
      totalOrdersAllClients,
      totalCompletedAllClients,
      totalCancelledAllClients,
      overallPlatformCompletionRate,
      totalPlatformRevenue,
    };

    const { paginatedItems, pagination } = paginate(items, dto.page, dto.limit);

    return {
      summary,
      pagination,
      items: paginatedItems,
    };
  }

  // ============================================================================
  // 4. ADM-043 (US-092): Driver Payout & Earnings Report
  // ============================================================================
  public async getDriverPayoutsReport(dto: DriverPayoutsQueryDto): Promise<DriverPayoutsReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const drivers = await this.repository.findDriversForReports({
      driverId: dto.driverId,
      startDate,
      endDate,
    });

    const items: DriverPayoutItemDto[] = [];

    for (const driver of drivers) {
      let tripsCompleted = 0;
      let grossTripEarnings = 0;
      let paidAmount = 0;
      let lastCompletedDate: Date | null = null;

      for (const trip of driver.trips) {
        const isCompleted = trip.status === TripStatus.CLOSED || trip.outcome === TripOutcome.COMPLETED;
        if (isCompleted) {
          tripsCompleted++;
          const walletCredit = trip.walletCreditAmount ?? 0;
          grossTripEarnings += walletCredit;

          if (trip.payoutStatus === 'CREDITED') {
            paidAmount += walletCredit;
          }

          const completionTime = trip.completedAt || trip.endedAt;
          if (completionTime) {
            if (!lastCompletedDate || new Date(completionTime).getTime() > lastCompletedDate.getTime()) {
              lastCompletedDate = new Date(completionTime);
            }
          }
        }
      }

      // Sum driver's approved expenses
      let expensesReimbursed = 0;
      for (const exp of driver.tripExpenses) {
        expensesReimbursed += exp.amount;
      }

      const roundedGross = round2(grossTripEarnings);
      const roundedExpenses = round2(expensesReimbursed);
      const netPayable = round2(roundedGross + roundedExpenses);
      const roundedPaid = round2(paidAmount);
      const pendingBalance = round2(Math.max(0, netPayable - roundedPaid));

      // Payout status filtering
      if (dto.payoutStatus === 'CREDITED' && (pendingBalance > 0 || netPayable === 0)) {
        continue;
      }
      if (dto.payoutStatus === 'PENDING' && pendingBalance === 0) {
        continue;
      }

      items.push({
        driverId: driver.id,
        driverCode: driver.driverCode,
        driverName: driver.fullName,
        phone: driver.phone,
        tripsCompleted,
        grossTripEarnings: roundedGross,
        expensesReimbursed: roundedExpenses,
        netPayable,
        paidAmount: roundedPaid,
        pendingBalance,
        lastTripCompletedAt: lastCompletedDate ? lastCompletedDate.toISOString() : null,
      });
    }

    // Sorting
    const sortBy = dto.sortBy || 'netPayable';
    const sortOrder = dto.sortOrder || 'desc';
    items.sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'driverName') {
        comparison = a.driverName.localeCompare(b.driverName);
      } else if (sortBy === 'grossEarnings') {
        comparison = a.grossTripEarnings - b.grossTripEarnings;
      } else if (sortBy === 'tripsCompleted') {
        comparison = a.tripsCompleted - b.tripsCompleted;
      } else {
        comparison = a.netPayable - b.netPayable;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    const totalDriversActive = items.filter((d) => d.tripsCompleted > 0).length;
    const totalTripsCompleted = items.reduce((acc, d) => acc + d.tripsCompleted, 0);
    const totalGrossEarnings = round2(items.reduce((acc, d) => acc + d.grossTripEarnings, 0));
    const totalExpensesApproved = round2(items.reduce((acc, d) => acc + d.expensesReimbursed, 0));
    const totalNetPayable = round2(items.reduce((acc, d) => acc + d.netPayable, 0));
    const totalPaidOut = round2(items.reduce((acc, d) => acc + d.paidAmount, 0));
    const totalPendingSettlement = round2(items.reduce((acc, d) => acc + d.pendingBalance, 0));

    const summary: DriverPayoutsSummaryDto = {
      totalDriversActive,
      totalTripsCompleted,
      totalGrossEarnings,
      totalExpensesApproved,
      totalNetPayable,
      totalPaidOut,
      totalPendingSettlement,
    };

    const { paginatedItems, pagination } = paginate(items, dto.page, dto.limit);

    return {
      summary,
      pagination,
      items: paginatedItems,
    };
  }

  // ============================================================================
  // 5. ADM-044 (US-093): Central Operational Trip Dashboard
  // ============================================================================
  public async getTripsSummaryReport(dto: TripsSummaryQueryDto): Promise<TripsSummaryDashboardDto> {
    let targetDateStr: string;
    let startDate: Date;
    let endDate: Date;

    if (dto.date) {
      targetDateStr = dto.date;
      startDate = new Date(`${dto.date}T00:00:00.000Z`);
      endDate = new Date(`${dto.date}T23:59:59.999Z`);
    } else if (dto.startDate || dto.endDate) {
      const parsed = parseDateRange(dto);
      startDate = parsed.startDate ?? new Date(new Date().setHours(0, 0, 0, 0));
      endDate = parsed.endDate ?? new Date(new Date().setHours(23, 59, 59, 999));
      targetDateStr = startDate.toISOString().slice(0, 10);
    } else {
      const now = new Date();
      targetDateStr = now.toISOString().slice(0, 10);
      startDate = new Date(`${targetDateStr}T00:00:00.000Z`);
      endDate = new Date(`${targetDateStr}T23:59:59.999Z`);
    }

    const trips = await this.repository.findTripsForReports({ startDate, endDate });
    const activeDriversOnline = await this.repository.countActiveDrivers();
    const allDrivers = await this.repository.findDriversForReports({});
    const totalFleetSize = allDrivers.length;

    let todayOrders = trips.length;
    let inTransitCount = 0;
    let assignedCount = 0;
    let completedToday = 0;
    let cancelledToday = 0;
    let missedToday = 0;
    let totalCompletedDurationMinutes = 0;
    let completedDurationCount = 0;

    for (const trip of trips) {
      if (trip.status === TripStatus.ASSIGNED) assignedCount++;
      if (trip.status === TripStatus.ONGOING) inTransitCount++;
      if (trip.status === TripStatus.CLOSED || trip.outcome === TripOutcome.COMPLETED) {
        completedToday++;
        if (trip.startedAt && trip.completedAt) {
          const duration = Math.max(0, Math.round((new Date(trip.completedAt).getTime() - new Date(trip.startedAt).getTime()) / 60000));
          totalCompletedDurationMinutes += duration;
          completedDurationCount++;
        }
      }
      if (trip.status === TripStatus.CANCELLED || trip.outcome === TripOutcome.CANCELLED) cancelledToday++;
      if (trip.status === TripStatus.MISSED || trip.outcome === TripOutcome.MISSED) missedToday++;
    }

    const avgDurationMinutes = completedDurationCount > 0
      ? round1(totalCompletedDurationMinutes / completedDurationCount)
      : 0;

    const activeWorkingDrivers = inTransitCount + assignedCount;
    const fleetUtilizationRate = calculatePercentage(activeWorkingDrivers, totalFleetSize);

    // 24-Hour Activity Buckets
    const hourlyActivity: HourlyTripVolumeDto[] = [];
    for (let h = 0; h < 24; h++) {
      const hourLabel = `${h.toString().padStart(2, '0')}:00`;
      let hourOrders = 0;
      let hourCompleted = 0;
      let hourInTransit = 0;

      for (const trip of trips) {
        const schedHour = new Date(trip.scheduledAt).getUTCHours();
        if (schedHour === h) {
          hourOrders++;
        }
        if (trip.completedAt && new Date(trip.completedAt).getUTCHours() === h) {
          hourCompleted++;
        }
        if (trip.startedAt && new Date(trip.startedAt).getUTCHours() === h && trip.status === TripStatus.ONGOING) {
          hourInTransit++;
        }
      }

      hourlyActivity.push({
        hour: hourLabel,
        ordersCount: hourOrders,
        completedCount: hourCompleted,
        inTransitCount: hourInTransit,
      });
    }

    // Status Distribution
    const statuses: TripStatus[] = [
      TripStatus.ASSIGNED,
      TripStatus.ONGOING,
      TripStatus.CLOSED,
      TripStatus.REASSIGNED,
      TripStatus.MISSED,
      TripStatus.CANCELLED,
    ];

    const statusDistribution: TripStatusDistributionDto[] = statuses.map((status) => {
      const count = trips.filter((t) => t.status === status).length;
      return {
        status,
        count,
        percentage: calculatePercentage(count, todayOrders),
      };
    });

    return {
      date: targetDateStr,
      overview: {
        todayOrders,
        inTransitCount,
        assignedCount,
        completedToday,
        cancelledToday,
        missedToday,
        avgDurationMinutes,
        activeDriversOnline,
        totalFleetSize,
        fleetUtilizationRate,
      },
      hourlyActivity,
      statusDistribution,
    };
  }

  // ============================================================================
  // 6. ADM-045 (US-094): Orders by Status & Intake Source
  // ============================================================================
  public async getOrdersSummaryReport(dto: OrdersSummaryQueryDto): Promise<OrdersSummaryReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const sourceFilter = dto.source && dto.source !== 'ALL' ? (dto.source as OrderSource) : undefined;

    const orders = await this.repository.findOrdersForReports({
      startDate,
      endDate,
      companyId: dto.companyId,
      source: sourceFilter,
    });

    const totalOrders = orders.length;

    // Channel Analytics Breakdown
    const channelsList: OrderSource[] = [OrderSource.B2B_PORTAL, OrderSource.PHONE_WHATSAPP];
    const channels: ChannelMetricsDto[] = channelsList.map((channel) => {
      const channelOrders = orders.filter((o) => o.source === channel);
      const chTotal = channelOrders.length;
      const chCompleted = channelOrders.filter(
        (o) =>
          o.trip?.outcome === 'COMPLETED' ||
          (o.trip?.status === 'CLOSED' && o.trip?.outcome !== 'CANCELLED' && o.trip?.outcome !== 'MISSED') ||
          (o.status === OrderStatus.ACCEPTED && o.trip?.status === TripStatus.CLOSED)
      ).length;
      const chCancelled = channelOrders.filter(
        (o) =>
          o.status === OrderStatus.CANCELLED ||
          o.status === OrderStatus.REJECTED ||
          o.trip?.status === TripStatus.CANCELLED ||
          o.trip?.outcome === TripOutcome.CANCELLED
      ).length;

      return {
        channel,
        channelLabel: channel === OrderSource.B2B_PORTAL ? 'B2B Client Portal' : 'Phone / WhatsApp Desk',
        totalOrders: chTotal,
        percentage: calculatePercentage(chTotal, totalOrders),
        completedOrders: chCompleted,
        cancelledOrders: chCancelled,
        conversionRate: calculatePercentage(chCompleted, chTotal),
      };
    });

    // Cross-tab breakdown of status by channel
    const statusList: OrderStatus[] = [
      OrderStatus.RECEIVED,
      OrderStatus.ACCEPTED,
      OrderStatus.DRIVER_ASSIGNED,
      OrderStatus.ONGOING,
      OrderStatus.REJECTED,
      OrderStatus.CANCELLED,
      OrderStatus.DRAFT,
    ];

    const statusBreakdown: OrderStatusCrossTabDto[] = statusList.map((status) => {
      const matching = orders.filter((o) => o.status === status);
      const portalCount = matching.filter((o) => o.source === OrderSource.B2B_PORTAL).length;
      const phoneCount = matching.filter((o) => o.source === OrderSource.PHONE_WHATSAPP).length;

      return {
        status,
        total: matching.length,
        portalCount,
        phoneCount,
        percentageOfTotal: calculatePercentage(matching.length, totalOrders),
      };
    });

    return {
      dateRange: {
        startDate: startDate ? startDate.toISOString() : 'ALL_TIME',
        endDate: endDate ? endDate.toISOString() : 'ALL_TIME',
      },
      totalOrders,
      channels,
      statusBreakdown,
    };
  }

  // ============================================================================
  // 7. ADM-046 (US-095): Driver Staff Work & Shift Activity
  // ============================================================================
  public async getDriverWorkActivityReport(dto: DriverWorkActivityQueryDto): Promise<DriverWorkActivityReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const drivers = await this.repository.findDriversForReports({
      driverId: dto.driverId,
      vehicleType: dto.vehicleType,
      startDate,
      endDate,
    });

    const items: DriverWorkActivityItemDto[] = [];

    for (const driver of drivers) {
      let tripsExecuted = 0;
      let tripsCancelled = 0;
      let totalKm = 0;
      let totalHours = 0;
      let onTimeTrips = 0;

      for (const trip of driver.trips) {
        const isExecuted = trip.status === TripStatus.CLOSED || trip.outcome === TripOutcome.COMPLETED;
        const isCancelled =
          trip.status === TripStatus.CANCELLED ||
          trip.outcome === TripOutcome.CANCELLED ||
          trip.status === TripStatus.MISSED ||
          trip.outcome === TripOutcome.MISSED;

        if (isExecuted) {
          tripsExecuted++;
          totalKm += trip.distanceKm;

          let tripHours = 0;
          if (trip.startedAt && trip.completedAt) {
            tripHours = (new Date(trip.completedAt).getTime() - new Date(trip.startedAt).getTime()) / (1000 * 3600);
          } else if (trip.etaMinutes) {
            tripHours = trip.etaMinutes / 60;
          }
          totalHours += Math.max(0, tripHours);

          // On-time SLA check (completed on or before ETA + 30 min)
          if (trip.completedAt) {
            const schedTime = new Date(trip.scheduledAt).getTime();
            const compTime = new Date(trip.completedAt).getTime();
            const delayMinutes = Math.max(0, Math.round((compTime - schedTime) / 60000 - trip.etaMinutes));
            if (delayMinutes < 30) {
              onTimeTrips++;
            }
          } else {
            onTimeTrips++;
          }
        } else if (isCancelled) {
          tripsCancelled++;
        }
      }

      if (dto.minTrips !== undefined && tripsExecuted < dto.minTrips) {
        continue;
      }

      const totalTrips = tripsExecuted + tripsCancelled;
      const successRate = calculatePercentage(tripsExecuted, totalTrips > 0 ? totalTrips : tripsExecuted);
      const onTimeRate = calculatePercentage(onTimeTrips, tripsExecuted);
      const roundedDutyHours = round1(totalHours);
      const roundedKm = round2(totalKm);
      const averageTripDurationMinutes = tripsExecuted > 0 ? round2((roundedDutyHours * 60) / tripsExecuted) : 0;

      items.push({
        driverId: driver.id,
        driverCode: driver.driverCode,
        driverName: driver.fullName,
        driverStatus: driver.status,
        vehicleType: driver.vehicleType,
        vehicleNumber: driver.vehicleNumber,
        totalDutyHours: roundedDutyHours,
        tripsExecuted,
        tripsCancelled,
        totalKmDriven: roundedKm,
        successRate,
        onTimeRate,
        averageTripDurationMinutes,
      });
    }

    // Sorting
    const sortBy = dto.sortBy || 'dutyHours';
    const sortOrder = dto.sortOrder || 'desc';
    items.sort((a, b) => {
      let comparison = 0;
      if (sortBy === 'driverName') {
        comparison = a.driverName.localeCompare(b.driverName);
      } else if (sortBy === 'dutyHours') {
        comparison = a.totalDutyHours - b.totalDutyHours;
      } else if (sortBy === 'tripsCompleted') {
        comparison = a.tripsExecuted - b.tripsExecuted;
      } else if (sortBy === 'totalKm') {
        comparison = a.totalKmDriven - b.totalKmDriven;
      } else if (sortBy === 'successRate') {
        comparison = a.successRate - b.successRate;
      }
      return sortOrder === 'asc' ? comparison : -comparison;
    });

    const totalDriversCount = items.length;
    const totalDutyHoursLogged = round1(items.reduce((acc, d) => acc + d.totalDutyHours, 0));
    const totalKmDriven = round2(items.reduce((acc, d) => acc + d.totalKmDriven, 0));
    const totalTripsExecuted = items.reduce((acc, d) => acc + d.tripsExecuted, 0);
    const averageTripsPerDriver = totalDriversCount > 0 ? round1(totalTripsExecuted / totalDriversCount) : 0;
    const averageDutyHoursPerDriver = totalDriversCount > 0 ? round1(totalDutyHoursLogged / totalDriversCount) : 0;
    const averageSuccessRate = totalDriversCount > 0 ? round2(items.reduce((acc, d) => acc + d.successRate, 0) / totalDriversCount) : 0;

    const summary: DriverWorkActivitySummaryDto = {
      totalDriversCount,
      totalDutyHoursLogged,
      totalKmDriven,
      totalTripsExecuted,
      averageTripsPerDriver,
      averageDutyHoursPerDriver,
      averageSuccessRate,
    };

    const { paginatedItems, pagination } = paginate(items, dto.page, dto.limit);

    return {
      summary,
      pagination,
      items: paginatedItems,
    };
  }
}
