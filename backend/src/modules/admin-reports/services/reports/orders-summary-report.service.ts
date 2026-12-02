/**
 * ADM-045 (US-094): Orders by Status & Intake Source
 */

import { TripStatus, OrderStatus, OrderSource, TripOutcome } from '@prisma/client';
import {
  OrdersSummaryQueryDto,
  OrdersSummaryReportDto,
  ChannelMetricsDto,
  OrderStatusCrossTabDto,
} from '../../types/admin-reports.types.js';
import {
  IAdminReportsRepository,
  IOrdersSummaryReportService,
} from '../../types/admin-reports.raw.types.js';
import { parseDateRange, calculatePercentage } from '@/shared/reporting/reporting.helpers.js';

export class OrdersSummaryReportService implements IOrdersSummaryReportService {
  constructor(private readonly repository: IAdminReportsRepository) {}


  public async getOrdersSummaryReport(dto: OrdersSummaryQueryDto): Promise<OrdersSummaryReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const sourceFilter = dto.source && dto.source !== 'ALL' ? (dto.source as OrderSource) : undefined;

    const orders = await this.repository.findOrdersForReports({
      ...(dto.regionIds && { regionIds: dto.regionIds }),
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
}
