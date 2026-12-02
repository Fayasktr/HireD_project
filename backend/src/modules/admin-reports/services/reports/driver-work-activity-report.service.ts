/**
 * ADM-046 (US-095): Driver Staff Work & Shift Activity
 */

import { TripStatus, TripOutcome } from '@prisma/client';
import {
  DriverWorkActivityQueryDto,
  DriverWorkActivityReportDto,
  DriverWorkActivityItemDto,
  DriverWorkActivitySummaryDto,
} from '../../types/admin-reports.types.js';
import {
  IAdminReportsRepository,
  IDriverWorkActivityReportService,
} from '../../types/admin-reports.raw.types.js';
import { round2, round1, paginate, parseDateRange, calculatePercentage } from '@/shared/reporting/reporting.helpers.js';

export class DriverWorkActivityReportService implements IDriverWorkActivityReportService {
  constructor(private readonly repository: IAdminReportsRepository) {}


  public async getDriverWorkActivityReport(dto: DriverWorkActivityQueryDto): Promise<DriverWorkActivityReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const drivers = await this.repository.findDriversForReports({
      ...(dto.regionIds && { regionIds: dto.regionIds }),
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
