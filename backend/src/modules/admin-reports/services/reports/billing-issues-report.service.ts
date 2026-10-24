/**
 * ADM-040 (US-089): Billing Issues & Discrepancies Report
 */

import {
  IAdminReportsRepository,
  IBillingIssuesReportService,
  BillingIssuesQueryDto,
  BillingIssuesReportDto,
  BillingIssueItemDto,
  BillingIssuesSummaryDto,
} from '../../types/admin-reports.types.js';
import { round2, paginate, parseDateRange } from '../../../../shared/reporting/index.js';

export class BillingIssuesReportService implements IBillingIssuesReportService {
  constructor(private readonly repository: IAdminReportsRepository) {}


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
}
