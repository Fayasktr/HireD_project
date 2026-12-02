import { Prisma } from '@prisma/client';
import { calculateChartPayout, isAfterEightPm } from '@/shared/payout/driver-chart-payout.calculator.js';
import { PayoutCalculationResult } from '../utils/trip-payout-snapshot.calculator.js';

export interface ChartPayoutContext {
  tripId: string;
  driverType: 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
  salaryPayoutPercent: Prisma.Decimal | null;
  startedAt: Date;
  distanceKm: number;
  isHeld: boolean;
  legacy: PayoutCalculationResult;
}

// compute chart payout and upsert frozen snapshot; fallback to legacy if no band matches
export async function applyChartPayout(
  tx: Prisma.TransactionClient,
  ctx: ChartPayoutContext,
): Promise<PayoutCalculationResult> {
  const { legacy } = ctx;
  const hold = {
    isHeldForReview: ctx.isHeld,
    holdReason: ctx.isHeld ? 'Odometer or GPS discrepancy pending review' : null,
  };

  let credit: Prisma.Decimal;
  let snapshot: Prisma.TripPayoutSnapshotUncheckedCreateInput;
  let chartMeta: { chartId?: string; chartName?: string; chartEffectiveFrom?: string | null } = {};

  if (ctx.driverType === 'OUTSOURCED') {
    credit = legacy.walletCreditAmount;
    snapshot = {
      tripId: ctx.tripId,
      driverType: 'OUTSOURCED',
      distanceKm: ctx.distanceKm,
      baseRate: credit,
      applicablePercent: 100,
      isAfterEightPm: isAfterEightPm(ctx.startedAt),
      calculatedAmount: credit,
      outsourcedAmount: credit,
      ...hold,
    };
  } else {
    const chart = await tx.driverPayoutChart.findFirst({
      where: { isActive: true },
      orderBy: [{ effectiveFrom: 'desc' }, { updatedAt: 'desc' }],
      include: { bands: true },
    });
    const result = chart
      ? calculateChartPayout({
          driverType: ctx.driverType,
          distanceKm: ctx.distanceKm,
          startedAt: ctx.startedAt,
          bands: chart.bands,
          salaryPayoutPercent: ctx.salaryPayoutPercent,
        })
      : null;
    if (!chart || !result) return legacy;

    chartMeta = {
      chartId: chart.id,
      chartName: chart.name,
      chartEffectiveFrom:
        'effectiveFrom' in chart && chart.effectiveFrom instanceof Date
          ? chart.effectiveFrom.toISOString()
          : null,
    };

    credit = result.calculatedAmount;
    snapshot = {
      tripId: ctx.tripId,
      driverType: ctx.driverType,
      distanceKm: ctx.distanceKm,
      baseRate: result.baseRate,
      applicablePercent: result.applicablePercent,
      isAfterEightPm: result.isAfterEightPm,
      calculatedAmount: credit,
      outsourcedAmount: null,
      ...hold,
    };
  }

  const { tripId: _tripId, ...update } = snapshot;
  await tx.tripPayoutSnapshot.upsert({
    where: { tripId: ctx.tripId },
    create: snapshot,
    update,
  });

  return {
    ...legacy,
    walletCreditAmount: credit,
    companyShareAmount: legacy.tripAmount ? legacy.tripAmount.minus(credit).toDecimalPlaces(2) : null,
    payoutSnapshot: {
      ...legacy.payoutSnapshot,
      ...chartMeta,
      baseRate: new Prisma.Decimal(snapshot.baseRate as Prisma.Decimal.Value).toFixed(2),
      driverSplitPercent: new Prisma.Decimal(snapshot.applicablePercent as Prisma.Decimal.Value).toFixed(2),
      appliedCredit: credit.toFixed(2),
    },
  };
}
