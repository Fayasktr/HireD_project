import { Prisma } from '@prisma/client';
import { hasPriceVisibility } from '@/shared/constants/staff-roles.js';
import { NotFoundError } from '@/shared/errors/app.error.js';
import { calculateChartPayout, isAfterEightPm } from '@/shared/payout/driver-chart-payout.calculator.js';
import { calculateClientFare } from '@/shared/pricing/client-fare-calculator.js';
import {
  IAdminOrdersRepository,
  OrderActorContext,
  OrderClientFareEstimateDto,
  OrderDriverPayoutEstimateDto,
  OrderEstimateContextRecord,
  OrderEstimateResponseDto,
} from '../types/admin-orders.types.js';

export class OrderFareEstimateService {
  constructor(private readonly repo: IAdminOrdersRepository) {}

  // estimate client fare and optional driver payout from active charts
  public async getOrderEstimate(
    orderId: string,
    actor?: OrderActorContext,
    driverId?: string,
  ): Promise<OrderEstimateResponseDto> {
    const canViewPrices = actor ? hasPriceVisibility(actor) : true;
    const ctx = await this.loadEstimateContext(orderId, driverId);
    const clientEstimate = this.computeClientEstimate(ctx);
    const hasEstimate = Boolean(
      clientEstimate ||
      (ctx.storedEstimatedAmount != null && ctx.storedEstimatedAmount > 0),
    );

    if (!canViewPrices) {
      return {
        orderId: ctx.orderId,
        hasEstimate,
        priceMasked: true,
        clientEstimate: null,
        driverPayoutEstimate: null,
      };
    }

    const driverPayoutEstimate = driverId
      ? this.computeDriverPayoutEstimate(ctx)
      : null;

    return {
      orderId: ctx.orderId,
      hasEstimate,
      priceMasked: false,
      clientEstimate,
      driverPayoutEstimate,
    };
  }

  private async loadEstimateContext(
    orderId: string,
    driverId?: string,
  ): Promise<OrderEstimateContextRecord> {
    if (this.repo.getOrderFareEstimateContext) {
      const ctx = await this.repo.getOrderFareEstimateContext(orderId, driverId);
      if (!ctx) {
        throw new NotFoundError('Order not found');
      }
      return ctx;
    }

    const order = await this.repo.findOrderById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    return {
      orderId: order.id,
      companyId: order.companyId || null,
      distanceKm: order.distanceKm,
      scheduledAt: order.scheduledAt,
      storedAmount: order.amount,
      storedEstimatedAmount: order.estimatedAmount,
      clientChart: null,
      driver: null,
      driverChart: null,
    };
  }

  private computeClientEstimate(
    ctx: OrderEstimateContextRecord,
  ): OrderClientFareEstimateDto | null {
    if (!ctx.clientChart || ctx.distanceKm == null || ctx.distanceKm <= 0) {
      return null;
    }
    const calc = calculateClientFare(
      ctx.clientChart.bands,
      ctx.distanceKm,
      ctx.clientChart.pricingMode,
    );
    if (!calc || calc.estimatedTotal <= 0) {
      return null;
    }

    const estimatedFare = new Prisma.Decimal(calc.estimatedTotal)
      .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP)
      .toNumber();

    return {
      chartId: ctx.clientChart.id,
      chartName: ctx.clientChart.name,
      source: ctx.clientChart.companyId ? 'COMPANY_CUSTOM' : 'GLOBAL_DEFAULT',
      pricingMode: calc.pricingMode,
      distanceKm: calc.distanceKm,
      baseFare: calc.baseFare,
      ratePerKm: calc.ratePerKm,
      billableKm: calc.billableKm,
      distanceFare: calc.distanceFare,
      estimatedFare,
    };
  }

  private computeDriverPayoutEstimate(
    ctx: OrderEstimateContextRecord,
  ): OrderDriverPayoutEstimateDto | null {
    if (!ctx.driver) return null;

    const scheduledAt = ctx.scheduledAt ?? new Date();
    const afterEight = isAfterEightPm(scheduledAt);
    const timeBandLabel = afterEight ? 'AFTER_8_PM' : 'STANDARD';
    const distanceKm = ctx.distanceKm ?? 0;

    if (ctx.driver.driverType === 'OUTSOURCED') {
      return {
        driverId: ctx.driver.id,
        driverName: ctx.driver.fullName,
        driverType: 'OUTSOURCED',
        chartId: null,
        chartName: null,
        distanceKm,
        scheduledAt: scheduledAt.toISOString(),
        isAfterEightPm: afterEight,
        timeBandLabel,
        baseRate: null,
        applicablePercent: null,
        estimatedPayout: null,
        requiresManualShare: true,
      };
    }

    const payout =
      ctx.driverChart && distanceKm > 0
        ? calculateChartPayout({
            driverType: ctx.driver.driverType,
            distanceKm,
            startedAt: scheduledAt,
            bands: ctx.driverChart.bands,
            salaryPayoutPercent: ctx.driver.salaryPayoutPercent,
          })
        : null;

    return {
      driverId: ctx.driver.id,
      driverName: ctx.driver.fullName,
      driverType: ctx.driver.driverType,
      chartId: ctx.driverChart?.id ?? null,
      chartName: ctx.driverChart?.name ?? null,
      distanceKm,
      scheduledAt: scheduledAt.toISOString(),
      isAfterEightPm: afterEight,
      timeBandLabel,
      baseRate: payout ? Number(payout.baseRate) : null,
      applicablePercent: payout ? Number(payout.applicablePercent) : null,
      estimatedPayout: payout ? Number(payout.calculatedAmount) : null,
      requiresManualShare: false,
    };
  }
}
