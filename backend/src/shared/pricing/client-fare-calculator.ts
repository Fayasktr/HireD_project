import { Prisma } from '@prisma/client';

import { ClientPricingMode } from '@prisma/client';

export type ClientPricingModeValue = ClientPricingMode;

type NumericLike = Prisma.Decimal | number | string;

export interface ClientFareBandInput {
  minDistanceKm: NumericLike;
  maxDistanceKm: NumericLike | null;
  baseFare: NumericLike;
  ratePerKm: NumericLike;
}

export interface ClientFareTierBreakdown {
  minDistanceKm: number;
  maxDistanceKm: number | null;
  billableKm: number;
  baseFare: number;
  ratePerKm: number;
  tierTotal: number;
}

export interface CalculatedClientFare<TBand> {
  matchedBand: TBand;
  pricingMode: ClientPricingModeValue;
  baseFare: number;
  ratePerKm: number;
  distanceKm: number;
  billableKm: number;
  distanceFare: number;
  estimatedTotal: number;
  tiers?: ClientFareTierBreakdown[];
}

const round2 = (value: Prisma.Decimal): Prisma.Decimal =>
  value.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

function bounds(band: ClientFareBandInput): { min: Prisma.Decimal; max: Prisma.Decimal | null } {
  return {
    min: new Prisma.Decimal(band.minDistanceKm),
    max: band.maxDistanceKm != null ? new Prisma.Decimal(band.maxDistanceKm) : null,
  };
}

// sum every slab the distance passes through
function calculateProgressive(
  sorted: ClientFareBandInput[],
  dist: Prisma.Decimal
): { baseFare: Prisma.Decimal; distanceFare: Prisma.Decimal; tiers: ClientFareTierBreakdown[] } {
  let baseFare = new Prisma.Decimal(0);
  let distanceFare = new Prisma.Decimal(0);
  const tiers: ClientFareTierBreakdown[] = [];

  for (const band of sorted) {
    const { min, max } = bounds(band);
    const isFirst = min.isZero();
    if (!dist.gt(min) && !(isFirst && dist.isZero())) continue;

    const upper = max === null || dist.lt(max) ? dist : max;
    const kmInBand = upper.minus(min);
    const tierFare = round2(kmInBand.mul(band.ratePerKm));
    const tierBase = new Prisma.Decimal(band.baseFare);
    baseFare = baseFare.plus(tierBase);
    distanceFare = distanceFare.plus(tierFare);
    tiers.push({
      minDistanceKm: Number(min),
      maxDistanceKm: max === null ? null : Number(max),
      billableKm: Number(kmInBand),
      baseFare: Number(tierBase),
      ratePerKm: Number(band.ratePerKm),
      tierTotal: Number(round2(tierBase.plus(tierFare))),
    });
  }

  return { baseFare, distanceFare, tiers };
}

// calculate client fare for a distance using half-open bands
export function calculateClientFare<TBand extends ClientFareBandInput>(
  bands: TBand[],
  distanceKm: number,
  pricingMode: ClientPricingModeValue = 'EXCESS_KM'
): CalculatedClientFare<TBand> | null {
  if (!Number.isFinite(distanceKm) || distanceKm < 0 || bands.length === 0) return null;

  const dist = new Prisma.Decimal(distanceKm);
  const sorted = [...bands].sort((a, b) =>
    new Prisma.Decimal(a.minDistanceKm).comparedTo(new Prisma.Decimal(b.minDistanceKm))
  );
  const matchedBand = sorted.find((b) => {
    const { min, max } = bounds(b);
    return dist.gte(min) && (max === null || dist.lt(max));
  });
  if (!matchedBand) return null;

  const { min } = bounds(matchedBand);
  const ratePerKm = Number(matchedBand.ratePerKm);

  if (pricingMode === 'PROGRESSIVE') {
    const result = calculateProgressive(sorted, dist);
    return {
      matchedBand,
      pricingMode,
      baseFare: Number(result.baseFare),
      ratePerKm,
      distanceKm,
      billableKm: distanceKm,
      distanceFare: Number(result.distanceFare),
      estimatedTotal: Number(round2(result.baseFare.plus(result.distanceFare))),
      tiers: result.tiers,
    };
  }

  const billableKm = pricingMode === 'TOTAL_KM' ? dist : Prisma.Decimal.max(dist.minus(min), 0);
  const baseFare = new Prisma.Decimal(matchedBand.baseFare);
  const distanceFare = round2(billableKm.mul(matchedBand.ratePerKm));

  return {
    matchedBand,
    pricingMode,
    baseFare: Number(baseFare),
    ratePerKm,
    distanceKm,
    billableKm: Number(billableKm),
    distanceFare: Number(distanceFare),
    estimatedTotal: Number(round2(baseFare.plus(distanceFare))),
  };
}
