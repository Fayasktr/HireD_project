/**
 * ADM-044 (US-093): Central Operational Trip Dashboard
 */

import { TripStatus, TripOutcome } from '@prisma/client';
import {
  TripsSummaryQueryDto,
  TripsSummaryDashboardDto,
  HourlyTripVolumeDto,
  TripStatusDistributionDto,
} from '../../types/admin-reports.types.js';
import {
  IAdminReportsRepository,
  ITripsSummaryReportService,
} from '../../types/admin-reports.raw.types.js';
import { round1, parseDateRange, calculatePercentage } from '@/shared/reporting/reporting.helpers.js';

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
    const trips = await this.repository.findTripsForReports({ startDate, endDate, ...scope });
    const activeDriversOnline = dto.regionIds
      ? await this.repository.countActiveDrivers(dto.regionIds)
      : await this.repository.countActiveDrivers();
    const allDrivers = await this.repository.findDriversForReports(scope);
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
        ordersPlaced: hourOrders,
        completed: hourCompleted,
        inTransit: hourInTransit,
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
}
