/**
 * ADM-043 (US-092): Driver Payout & Earnings Report
 */

import { TripStatus, TripOutcome } from '@prisma/client';
import {
  IAdminReportsRepository,
  IDriverPayoutsReportService,
  DriverPayoutsQueryDto,
  DriverPayoutsReportDto,
  DriverPayoutItemDto,
  DriverPayoutsSummaryDto,
} from '../../types/admin-reports.types.js';
import { round2, paginate, parseDateRange } from '../../../../shared/reporting/index.js';

export class DriverPayoutsReportService implements IDriverPayoutsReportService {
  constructor(private readonly repository: IAdminReportsRepository) {}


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
}
