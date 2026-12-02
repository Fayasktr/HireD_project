/**
 * ADM-045 (US-094): Orders by Status & Intake Source
 */

import { TripStatus, OrderStatus, OrderSource, TripOutcome } from '@prisma/client';
import {
  IAdminReportsRepository,
  IOrdersSummaryReportService,
  OrdersSummaryQueryDto,
  OrdersSummaryReportDto,
  ChannelMetricsDto,
  OrderStatusCrossTabDto,
  OrderSummaryRow,
} from '../../types/admin-reports.types';
import { parseDateRange, calculatePercentage } from '../../../../shared/reporting/index';

function totalFrom(rows: OrderSummaryRow[]): number {
  return rows.reduce((total, row) => total + row.count, 0);
}

export class OrdersSummaryReportService implements IOrdersSummaryReportService {
  constructor(private readonly repository: IAdminReportsRepository) {}


  public async getOrdersSummaryReport(dto: OrdersSummaryQueryDto): Promise<OrdersSummaryReportDto> {
    const { startDate, endDate } = parseDateRange(dto);
    const sourceFilter = dto.source && dto.source !== 'ALL' ? (dto.source as OrderSource) : undefined;

    const orders = await this.repository.countOrdersForSummary({
      ...(dto.regionIds && { regionIds: dto.regionIds }),
      startDate,
      endDate,
      companyId: dto.companyId,
      source: sourceFilter,
    });

    const totalOrders = totalFrom(orders);

    // Channel Analytics Breakdown
    const channelsList: OrderSource[] = [OrderSource.B2B_PORTAL, OrderSource.PHONE_WHATSAPP];
    const channels: ChannelMetricsDto[] = channelsList.map((channel) => {
      const channelOrders = orders.filter((o) => o.source === channel);
      const chTotal = totalFrom(channelOrders);
      const chCompleted = totalFrom(channelOrders.filter(
        (o) =>
          o.outcome === 'COMPLETED' ||
          (o.tripStatus === 'CLOSED' && o.outcome !== 'CANCELLED' && o.outcome !== 'MISSED') ||
          (o.status === OrderStatus.ACCEPTED && o.tripStatus === TripStatus.CLOSED)
      ));
      const chCancelled = totalFrom(channelOrders.filter(
        (o) =>
          o.status === OrderStatus.CANCELLED ||
          o.status === OrderStatus.REJECTED ||
          o.tripStatus === TripStatus.CANCELLED ||
          o.outcome === TripOutcome.CANCELLED
      ));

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
      const total = totalFrom(matching);
      const portalCount = totalFrom(matching.filter((o) => o.source === OrderSource.B2B_PORTAL));
      const phoneCount = totalFrom(matching.filter((o) => o.source === OrderSource.PHONE_WHATSAPP));

      return {
        status,
        total,
        portalCount,
        phoneCount,
        percentageOfTotal: calculatePercentage(total, totalOrders),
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
