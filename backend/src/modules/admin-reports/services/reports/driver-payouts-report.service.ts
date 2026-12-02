/**
 * ADM-043 (US-092): Driver Payout & Earnings Report
 */

import { TripStatus, TripOutcome } from '@prisma/client';
import {
  DriverPayoutsQueryDto,
  DriverPayoutsReportDto,
  DriverPayoutItemDto,
  DriverPayoutTripItemDto,
  DriverPayoutsSummaryDto,
} from '../../types/admin-reports.types.js';
import {
  IAdminReportsRepository,
  IDriverPayoutsReportService,
} from '../../types/admin-reports.raw.types.js';
import { round2, paginate, parseDateRange, resolveEffectiveRegions } from '@/shared/reporting/reporting.helpers.js';

export class DriverPayoutsReportService implements IDriverPayoutsReportService {
  constructor(private readonly repository: IAdminReportsRepository) {}


  public async getDriverPayoutsReport(dto: DriverPayoutsQueryDto): Promise<DriverPayoutsReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const effectiveRegions = resolveEffectiveRegions(dto.regionId, dto.regionIds);
    const drivers = await this.repository.findDriversForReports({
      ...(effectiveRegions && { regionIds: effectiveRegions }),
      driverId: dto.driverId,
      startDate,
      endDate,
    });

    const items: DriverPayoutItemDto[] = [];

    for (const driver of drivers) {
      const driverType = driver.driverType ?? 'COMMISSION';
      if (dto.driverType && dto.driverType !== 'ALL' && driverType !== dto.driverType) {
        continue;
      }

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
      const fixedSalary = driverType === 'SALARIED' ? round2(driver.monthlySalary ?? 0) : 0;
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
        driverType,
        phone: driver.phone,
        fixedSalary,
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
    const totalFixedSalaries = round2(items.reduce((acc, d) => acc + (d.fixedSalary ?? 0), 0));
    const totalGrossEarnings = round2(items.reduce((acc, d) => acc + d.grossTripEarnings, 0));
    const totalExpensesApproved = round2(items.reduce((acc, d) => acc + d.expensesReimbursed, 0));
    const totalNetPayable = round2(items.reduce((acc, d) => acc + d.netPayable, 0));
    const totalPaidOut = round2(items.reduce((acc, d) => acc + d.paidAmount, 0));
    const totalPendingSettlement = round2(items.reduce((acc, d) => acc + d.pendingBalance, 0));

    const breakdownByType = {
      salaried: round2(items.filter((d) => d.driverType === 'SALARIED').reduce((acc, d) => acc + d.netPayable, 0)),
      commission: round2(items.filter((d) => d.driverType === 'COMMISSION').reduce((acc, d) => acc + d.netPayable, 0)),
      outsourced: round2(items.filter((d) => d.driverType === 'OUTSOURCED').reduce((acc, d) => acc + d.netPayable, 0)),
    };

    const summary: DriverPayoutsSummaryDto = {
      totalDriversActive,
      totalTripsCompleted,
      totalFixedSalaries,
      totalGrossEarnings,
      totalExpensesApproved,
      totalNetPayable,
      totalPaidOut,
      totalPendingSettlement,
      breakdownByType,
    };

    const { paginatedItems, pagination } = paginate(items, dto.page, dto.limit);

    return {
      summary,
      pagination,
      items: paginatedItems,
    };
  }

  public async getDriverPayoutTrips(dto: {
    driverId: string;
    startDate?: string;
    endDate?: string;
    regionId?: string;
    regionIds?: string[];
  }): Promise<DriverPayoutTripItemDto[]> {
    const { startDate, endDate } = parseDateRange(dto);
    const effectiveRegions = resolveEffectiveRegions(dto.regionId, dto.regionIds);
    const drivers = await this.repository.findDriversForReports({
      ...(effectiveRegions && { regionIds: effectiveRegions }),
      driverId: dto.driverId,
      startDate,
      endDate,
    });

    const driver = drivers[0];
    if (!driver) return [];

    const driverType = driver.driverType ?? 'COMMISSION';
    return driver.trips
      .filter((t) => t.status === TripStatus.CLOSED || t.outcome === TripOutcome.COMPLETED)
      .map((t) => {
        const snapshot = t.payoutSnapshot ?? {};
        const chartVersion =
          typeof snapshot.chartVersion === 'string'
            ? snapshot.chartVersion
            : typeof snapshot.chartName === 'string'
              ? snapshot.chartName
              : null;
        const timeBand = typeof snapshot.timeBand === 'string' ? snapshot.timeBand : null;
        const appliedSharePercent =
          typeof snapshot.percentage === 'number'
            ? snapshot.percentage
            : t.driverSplitPercent ?? null;

        return {
          tripId: t.id,
          tripCode: t.code,
          scheduledAt: t.scheduledAt.toISOString(),
          completedAt: (t.completedAt || t.endedAt)?.toISOString() ?? null,
          driverType,
          startOdometerReading: t.startOdometerReading ?? null,
          endOdometerReading: t.endOdometerReading ?? null,
          odometerDistanceKm: t.odometerDistanceKm ?? null,
          gpsDistanceKm: t.gpsDistanceKm ?? null,
          discrepancyPercent: t.discrepancyPercent ?? null,
          isDiscrepancyHeld: Boolean(t.isDiscrepancyHeld),
          chartVersion,
          timeBand,
          appliedSharePercent,
          walletCreditAmount: round2(t.walletCreditAmount ?? 0),
          expensesAmount: round2(t.expenses.reduce((acc, e) => acc + e.amount, 0)),
          payoutStatus: t.payoutStatus,
          payoutHoldStatus: t.payoutHoldStatus ?? null,
        };
      });
  }
}
