import { Prisma } from '@prisma/client';

type DecimalLike = number | string | Prisma.Decimal;

export const DEFAULT_SALARIED_PAYOUT_PERCENT = 25;
const NIGHT_START_HOUR = 20;
const NIGHT_END_HOUR = 6;
const IST_OFFSET_MS = 330 * 60 * 1000;

export interface ChartBand {
  minDistanceKm: DecimalLike;
  maxDistanceKm: DecimalLike | null;
  standardRate: DecimalLike;
  afterEightRate: DecimalLike;
}

export interface ChartPayoutInput {
  driverType: 'SALARIED' | 'COMMISSION';
  distanceKm: DecimalLike;
  startedAt: Date;
  bands: ChartBand[];
  salaryPayoutPercent?: DecimalLike | null;
}

export interface ChartPayoutResult {
  baseRate: Prisma.Decimal;
  applicablePercent: Prisma.Decimal;
  isAfterEightPm: boolean;
  calculatedAmount: Prisma.Decimal;
}

// check IST night window from trip start time
export function isAfterEightPm(startedAt: Date): boolean {
  const hour = new Date(startedAt.getTime() + IST_OFFSET_MS).getUTCHours();
  return hour >= NIGHT_START_HOUR || hour < NIGHT_END_HOUR;
}

// match half-open distance band and compute driver payout
export function calculateChartPayout(input: ChartPayoutInput): ChartPayoutResult | null {
  const distance = new Prisma.Decimal(input.distanceKm);
  const band = input.bands.find(
    (b) =>
      distance.greaterThanOrEqualTo(b.minDistanceKm) &&
      (b.maxDistanceKm === null || distance.lessThan(b.maxDistanceKm)),
  );
  if (!band) return null;

  const afterEight = isAfterEightPm(input.startedAt);
  const baseRate = new Prisma.Decimal(afterEight ? band.afterEightRate : band.standardRate);
  const applicablePercent =
    input.driverType === 'SALARIED'
      ? new Prisma.Decimal(input.salaryPayoutPercent ?? DEFAULT_SALARIED_PAYOUT_PERCENT)
      : new Prisma.Decimal(100);

  return {
    baseRate,
    applicablePercent,
    isAfterEightPm: afterEight,
    calculatedAmount: baseRate.mul(applicablePercent).div(100).toDecimalPlaces(2),
  };
}
