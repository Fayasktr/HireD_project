import { Prisma } from '@prisma/client';
import { BadRequestError } from '@shared/errors/app.error.js';
import {
  ClientFareEstimateResponse,
  ClientRateCardBandResponse,
  ClientRateCardResponse,
  ClientRateCardSource,
  CreditStatusResponse,
} from '../types/price-charts.types.js';

interface RawClientBand {
  id: string;
  minDistanceKm: Prisma.Decimal | number | string;
  maxDistanceKm: Prisma.Decimal | number | string | null;
  ratePerKm: Prisma.Decimal | number | string;
  baseFare: Prisma.Decimal | number | string;
}

export interface RawClientPriceChart {
  id: string;
  name: string;
  companyId: string | null;
  isDefault: boolean;
  effectiveFrom?: Date | null;
  bands: RawClientBand[];
}

function mapBand(band: RawClientBand): ClientRateCardBandResponse {
  return {
    id: band.id,
    minDistanceKm: Number(band.minDistanceKm),
    maxDistanceKm: band.maxDistanceKm != null ? Number(band.maxDistanceKm) : null,
    baseFare: Number(band.baseFare),
    ratePerKm: Number(band.ratePerKm),
  };
}

function resolveChartSource(companyId: string | null): ClientRateCardSource {
  return companyId ? 'COMPANY_CUSTOM' : 'GLOBAL_DEFAULT';
}

// format active client price chart for staff and B2B rate-card responses
export function formatClientPriceChart(chart: RawClientPriceChart): ClientRateCardResponse {
  return {
    id: chart.id,
    name: chart.name,
    companyId: chart.companyId,
    isDefault: chart.isDefault,
    source: resolveChartSource(chart.companyId),
    currency: 'INR',
    effectiveFrom: chart.effectiveFrom ?? null,
    bands: chart.bands.map(mapBand),
  };
}

// estimate trip fare from matched half-open distance band using Decimal arithmetic
export function calculateClientFareFromChart(
  chart: RawClientPriceChart,
  distanceKm: number,
  creditStatus: CreditStatusResponse
): ClientFareEstimateResponse {
  const distDec = new Prisma.Decimal(distanceKm);

  const band = chart.bands.find((b) => {
    const minDec = new Prisma.Decimal(b.minDistanceKm);
    const maxDec = b.maxDistanceKm != null ? new Prisma.Decimal(b.maxDistanceKm) : null;
    return distDec.gte(minDec) && (maxDec === null || distDec.lt(maxDec));
  });

  if (!band) {
    throw new BadRequestError(`Distance ${distanceKm} km does not match any configured rate card band`);
  }

  const baseFareDec = new Prisma.Decimal(band.baseFare);
  const ratePerKmDec = new Prisma.Decimal(band.ratePerKm);
  const distanceFareDec = distDec.mul(ratePerKmDec).toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
  const estimatedTotalDec = baseFareDec
    .plus(distanceFareDec)
    .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

  const wouldExceedCredit =
    creditStatus.creditLimit > 0
      ? new Prisma.Decimal(creditStatus.usedCredit)
          .plus(creditStatus.reservedCredit)
          .plus(estimatedTotalDec)
          .gt(creditStatus.creditLimit)
      : false;

  const estimatedTotal = Number(estimatedTotalDec);

  return {
    chartId: chart.id,
    chartName: chart.name,
    companyId: chart.companyId,
    isDefault: chart.isDefault,
    source: resolveChartSource(chart.companyId),
    currency: 'INR',
    distanceKm,
    matchedBand: mapBand(band),
    breakdown: {
      baseFare: Number(baseFareDec),
      ratePerKm: Number(ratePerKmDec),
      distanceKm,
      distanceFare: Number(distanceFareDec),
      estimatedTotal,
    },
    estimatedFare: estimatedTotal,
    creditCheck: {
      creditLimit: creditStatus.creditLimit,
      usedCredit: creditStatus.usedCredit,
      reservedCredit: creditStatus.reservedCredit,
      availableCredit: creditStatus.availableCredit,
      wouldExceedCredit,
    },
  };
}
