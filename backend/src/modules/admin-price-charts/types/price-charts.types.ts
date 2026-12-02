import { DriverType } from '@prisma/client';
import type {
  ClientFareTierBreakdown,
  ClientPricingModeValue,
} from '@/shared/pricing/client-fare-calculator.js';

export { DriverType };
export type {
  ClientFareTierBreakdown,
  ClientPricingModeValue,
} from '@/shared/pricing/client-fare-calculator.js';

export interface ClientPriceChartBandDto {
  minDistanceKm: number;
  maxDistanceKm?: number | null;
  ratePerKm: number;
  baseFare?: number;
}

export interface UpsertClientPriceChartDto {
  name: string;
  isDefault?: boolean;
  pricingMode?: ClientPricingModeValue;
  effectiveFrom?: string | Date;
  bands: ClientPriceChartBandDto[];
}

export interface DriverPayoutChartBandDto {
  minDistanceKm: number;
  maxDistanceKm?: number | null;
  standardRate: number;
  afterEightRate: number;
}

export interface UpsertDriverPayoutChartDto {
  name: string;
  effectiveFrom?: string | Date;
  bands: DriverPayoutChartBandDto[];
}

export interface UpdateCreditLimitDto {
  creditLimit: number;
}

export interface ProposeOutsourcedShareDto {
  tripId: string;
  outsourcedAmount: number;
  notes?: string;
}

export interface StaffEvidenceDto {
  startOdometerReading: number;
  endOdometerReading: number;
  startOdometerPhotoKey?: string;
  endOdometerPhotoKey?: string;
  vehiclePhotos?: string[];
  notes?: string;
}

export interface CreditStatusResponse {
  companyId: string;
  creditLimit: number;
  usedCredit: number;
  reservedCredit: number;
  availableCredit: number;
  isCreditExceeded: boolean;
}

export type ClientRateCardSource = 'COMPANY_CUSTOM' | 'GLOBAL_DEFAULT';

export interface ClientRateCardBandResponse {
  id: string;
  minDistanceKm: number;
  maxDistanceKm: number | null;
  baseFare: number;
  ratePerKm: number;
}

export interface ClientRateCardResponse {
  id: string;
  name: string;
  companyId: string | null;
  isDefault: boolean;
  source: ClientRateCardSource;
  pricingMode: ClientPricingModeValue;
  currency: 'INR';
  effectiveFrom: Date | null;
  bands: ClientRateCardBandResponse[];
}

export interface EstimateClientFareQuery {
  distanceKm?: number;
  pickupLat?: number;
  pickupLng?: number;
  dropLat?: number;
  dropLng?: number;
}

export interface ClientFareBreakdown {
  baseFare: number;
  ratePerKm: number;
  distanceKm: number;
  billableKm: number;
  distanceFare: number;
  estimatedTotal: number;
  tiers?: ClientFareTierBreakdown[];
}

export interface ClientFareCreditCheck {
  creditLimit: number;
  usedCredit: number;
  reservedCredit: number;
  availableCredit: number;
  wouldExceedCredit: boolean;
}

export interface ClientFareEstimateResponse {
  chartId: string;
  chartName: string;
  companyId: string | null;
  isDefault: boolean;
  source: ClientRateCardSource;
  pricingMode: ClientPricingModeValue;
  currency: 'INR';
  distanceKm: number;
  etaMinutes?: number;
  matchedBand: ClientRateCardBandResponse;
  breakdown: ClientFareBreakdown;
  estimatedFare: number;
  creditCheck: ClientFareCreditCheck;
}

export interface PayoutCalculationResult {
  tripId: string;
  driverType: DriverType;
  distanceKm: number;
  baseRate: number;
  applicablePercent: number;
  isAfterEightPm: boolean;
  calculatedAmount: number;
  outsourcedAmount: number | null;
  isHeldForReview: boolean;
  holdReason: string | null;
}
