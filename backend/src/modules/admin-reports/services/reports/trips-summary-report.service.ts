/**
 * ADM-044 (US-093): Central Operational Trip Dashboard
 */

import { TripStatus, TripOutcome } from '@prisma/client';
import {
  IAdminReportsRepository,
  ITripsSummaryReportService,
  TripsSummaryQueryDto,
  TripsSummaryDashboardDto,
  HourlyTripVolumeDto,
  TripStatusDistributionDto,
} from '../../types/admin-reports.types';
import { round1, parseDateRange, calculatePercentage } from '../../../../shared/reporting/index';

export class TripsSummaryReportService implements ITripsSummaryReportService {
  constructor(private readonly repository: IAdminReportsRepository) {}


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

    const scope = dto.regionIds ? { regionIds: dto.regionIds } : {};
    const [trips, fleet] = await Promise.all([
      this.repository.findTripsForSummary({ startDate, endDate, ...scope }),
      this.repository.countFleet(dto.regionIds),
    ]);

    const todayOrders = trips.length;
    let completedToday = 0;
    let cancelledToday = 0;
    let missedToday = 0;
    let totalCompletedDurationMinutes = 0;
    let completedDurationCount = 0;
    const statusCounts = new Map<TripStatus, number>();
    const hourlyCounts = Array.from({ length: 24 }, () => ({ orders: 0, completed: 0, inTransit: 0 }));

    for (const trip of trips) {
      const scheduledAt = new Date(trip.scheduledAt);
      const startedAt = trip.startedAt ? new Date(trip.startedAt) : null;
      const completedAt = trip.completedAt ? new Date(trip.completedAt) : null;
      const scheduledHour = hourlyCounts[scheduledAt.getUTCHours()];
      if (scheduledHour) scheduledHour.orders++;
      if (completedAt) {
        const completedHour = hourlyCounts[completedAt.getUTCHours()];
        if (completedHour) completedHour.completed++;
      }
      statusCounts.set(trip.status, (statusCounts.get(trip.status) ?? 0) + 1);
      if (trip.status === TripStatus.ONGOING) {
        const startedHour = startedAt && hourlyCounts[startedAt.getUTCHours()];
        if (startedHour) startedHour.inTransit++;
      }
      if (trip.status === TripStatus.CLOSED || trip.outcome === TripOutcome.COMPLETED) {
        completedToday++;
        if (startedAt && completedAt) {
          const duration = Math.max(0, Math.round((completedAt.getTime() - startedAt.getTime()) / 60000));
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

    const assignedCount = statusCounts.get(TripStatus.ASSIGNED) ?? 0;
    const inTransitCount = statusCounts.get(TripStatus.ONGOING) ?? 0;
    const fleetUtilizationRate = calculatePercentage(inTransitCount + assignedCount, fleet.totalDrivers);
    const hourlyActivity: HourlyTripVolumeDto[] = hourlyCounts.map(({ orders, completed, inTransit }, hour) => ({
      hour: `${hour.toString().padStart(2, '0')}:00`,
      ordersCount: orders,
      completedCount: completed,
      inTransitCount: inTransit,
      ordersPlaced: orders,
      completed,
      inTransit,
    }));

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
      const count = statusCounts.get(status) ?? 0;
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
        activeDriversOnline: fleet.activeDrivers,
        totalFleetSize: fleet.totalDrivers,
        fleetUtilizationRate,
      },
      hourlyActivity,
      statusDistribution,
    };
  }
}
