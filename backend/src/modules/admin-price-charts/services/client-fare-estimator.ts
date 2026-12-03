import { Prisma } from '@prisma/client';
import { BadRequestError } from '@shared/errors/app.error';
import { PRICE_CHARTS_ERRORS } from '../constants/price-charts.constants';
import {
  calculateClientFare,
  ClientPricingModeValue,
} from '@shared/pricing/client-fare-calculator';
import {
  ClientFareEstimateResponse,
  ClientRateCardBandResponse,
  ClientRateCardResponse,
  ClientRateCardSource,
  CreditStatusResponse,
} from '../types/price-charts.types';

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
  pricingMode?: ClientPricingModeValue | null;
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
    pricingMode: chart.pricingMode ?? 'EXCESS_KM',
    currency: 'INR',
    effectiveFrom: chart.effectiveFrom ?? null,
    bands: chart.bands.map(mapBand),
  };
}

// estimate trip fare from the chart pricing mode using Decimal arithmetic
export function calculateClientFareFromChart(
  chart: RawClientPriceChart,
  distanceKm: number,
  creditStatus: CreditStatusResponse
): ClientFareEstimateResponse {
  const calc = calculateClientFare(chart.bands, distanceKm, chart.pricingMode ?? 'EXCESS_KM');
  if (!calc) {
    throw new BadRequestError(PRICE_CHARTS_ERRORS.NO_MATCHING_CLIENT_BAND(distanceKm));
  }

  const roundedEstimatedTotal = new Prisma.Decimal(calc.estimatedTotal)
    .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP)
    .toNumber();

  const wouldExceedCredit =
    creditStatus.creditLimit > 0
      ? new Prisma.Decimal(creditStatus.usedCredit)
          .plus(creditStatus.reservedCredit)
          .plus(roundedEstimatedTotal)
          .gt(creditStatus.creditLimit)
      : false;

  return {
    chartId: chart.id,
    chartName: chart.name,
    companyId: chart.companyId,
    isDefault: chart.isDefault,
    source: resolveChartSource(chart.companyId),
    pricingMode: calc.pricingMode,
    currency: 'INR',
    distanceKm,
    matchedBand: mapBand(calc.matchedBand),
    breakdown: {
      baseFare: calc.baseFare,
      ratePerKm: calc.ratePerKm,
      distanceKm,
      billableKm: calc.billableKm,
      distanceFare: calc.distanceFare,
      estimatedTotal: roundedEstimatedTotal,
      ...(calc.tiers ? { tiers: calc.tiers } : {}),
    },
    estimatedFare: roundedEstimatedTotal,
    creditCheck: {
      creditLimit: creditStatus.creditLimit,
      usedCredit: creditStatus.usedCredit,
      reservedCredit: creditStatus.reservedCredit,
      availableCredit: creditStatus.availableCredit,
      wouldExceedCredit,
    },
  };
}
