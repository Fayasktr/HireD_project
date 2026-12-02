/**
 * ADM-042 (US-091): Client Order Volume & Success Report
 */

import { TripStatus, OrderStatus, TripOutcome } from '@prisma/client';
import {
  ClientPerformanceQueryDto,
  ClientPerformanceReportDto,
  ClientPerformanceItemDto,
  ClientPerformanceSummaryDto,
} from '../../types/admin-reports.types.js';
import {
  IAdminReportsRepository,
  IClientPerformanceReportService,
} from '../../types/admin-reports.raw.types.js';
import { round2, paginate, parseDateRange, calculatePercentage, resolveEffectiveRegions } from '@/shared/reporting/reporting.helpers.js';

export class ClientPerformanceReportService implements IClientPerformanceReportService {
  constructor(private readonly repository: IAdminReportsRepository) {}


  public async getClientPerformanceReport(dto: ClientPerformanceQueryDto): Promise<ClientPerformanceReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const effectiveRegions = resolveEffectiveRegions(dto.regionId, dto.regionIds);
    const companies = await this.repository.findCompaniesForReports({
      ...(effectiveRegions && { regionIds: effectiveRegions }),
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
          if (dto.includePrices !== false) totalSpend += order.trip?.tripAmount ?? 0;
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
}
