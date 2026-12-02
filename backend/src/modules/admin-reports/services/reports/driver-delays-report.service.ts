/**
 * ADM-041 (US-090): Driver Delay & SLA Breach Report
 */

import {
  DriverDelaysQueryDto,
  DriverDelaysReportDto,
  DriverDelayItemDto,
  DriverDelaysSummaryDto,
} from '../../types/admin-reports.types.js';
import {
  IAdminReportsRepository,
  IDriverDelaysReportService,
} from '../../types/admin-reports.raw.types.js';
import { round2, paginate, parseDateRange, calculatePercentage } from '@/shared/reporting/reporting.helpers.js';

export class DriverDelaysReportService implements IDriverDelaysReportService {
  constructor(private readonly repository: IAdminReportsRepository) {}


  public async getDriverDelaysReport(dto: DriverDelaysQueryDto): Promise<DriverDelaysReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const trips = await this.repository.findTripsForReports({
      ...(dto.regionIds && { regionIds: dto.regionIds }),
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
}
