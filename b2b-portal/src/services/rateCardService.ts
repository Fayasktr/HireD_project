import { API_ENDPOINTS } from '../constants/apiEndpoints';
import { HTTP_STATUS } from '../constants/httpStatus';
import type { ClientPricingModeValue } from '../constants/orderStatuses';
import { apiClient } from './api/apiClient';
import { AppApiError } from './api/errors';

export type ClientPricingMode = ClientPricingModeValue;
export type ClientRateCardSource = 'COMPANY_CUSTOM' | 'GLOBAL_DEFAULT';

export interface RateCardBand {
  id: string;
  minDistanceKm: number;
  maxDistanceKm: number | null;
  baseFare: number;
  ratePerKm: number;
}

export interface ClientRateCard {
  id: string;
  name: string;
  companyId: string | null;
  isDefault: boolean;
  source: ClientRateCardSource;
  pricingMode: ClientPricingMode;
  currency: string;
  effectiveFrom: string | null;
  bands: RateCardBand[];
}

export interface FareTierBreakdown {
  minDistanceKm: number;
  maxDistanceKm: number | null;
  billableKm: number;
  baseFare: number;
  ratePerKm: number;
  tierTotal: number;
}

export interface FareEstimateBreakdown {
  baseFare: number;
  ratePerKm: number;
  distanceKm: number;
  billableKm: number;
  distanceFare: number;
  estimatedTotal: number;
  tiers?: FareTierBreakdown[];
}

export interface CreditStatus {
  companyId: string;
  creditLimit: number;
  usedCredit: number;
  reservedCredit: number;
  availableCredit: number;
  isCreditExceeded: boolean;
}

export interface FareEstimateCreditCheck {
  creditLimit: number;
  usedCredit: number;
  reservedCredit: number;
  availableCredit: number;
  wouldExceedCredit: boolean;
}

export type FareEstimateParams =
  | { distanceKm: number }
  | { pickupLat: number; pickupLng: number; dropLat: number; dropLng: number };

export interface FareEstimateResponse {
  chartId: string;
  chartName: string;
  companyId: string | null;
  isDefault: boolean;
  source: ClientRateCardSource;
  pricingMode: ClientPricingMode;
  currency: string;
  distanceKm: number;
  etaMinutes?: number;
  matchedBand: RateCardBand;
  breakdown: FareEstimateBreakdown;
  estimatedFare: number;
  creditCheck: FareEstimateCreditCheck;
}

interface ApiEnvelope<T> {
  success: boolean;
  message?: string;
  data: T;
}

function unwrapData<T>(payload: ApiEnvelope<T> | T): T {
  if (payload && typeof payload === 'object' && 'data' in payload) {
    return (payload as ApiEnvelope<T>).data;
  }
  return payload as T;
}

export const rateCardService = {
  // Returns null cleanly on 404 when no global or company chart is published yet
  async getRateCard(signal?: AbortSignal): Promise<ClientRateCard | null> {
    try {
      const res = await apiClient.get<ApiEnvelope<ClientRateCard> | ClientRateCard>(
        API_ENDPOINTS.RATE_CARD.BASE,
        { signal }
      );
      return unwrapData(res);
    } catch (error) {
      if (error instanceof AppApiError && error.statusCode === HTTP_STATUS.NOT_FOUND) {
        return null;
      }
      throw error;
    }
  },

  // Returns null on 404/400 so booking submission is never blocked by estimate lookup
  async estimateTripFare(
    params: FareEstimateParams | number,
    signal?: AbortSignal
  ): Promise<FareEstimateResponse | null> {
    try {
      const res = await apiClient.get<ApiEnvelope<FareEstimateResponse> | FareEstimateResponse>(
        API_ENDPOINTS.RATE_CARD.ESTIMATE(params),
        { signal }
      );
      const data = unwrapData(res);
      if (!data || typeof data.estimatedFare !== 'number' || !data.breakdown) {
        return null;
      }
      return data;
    } catch (error) {
      if (
        error instanceof AppApiError &&
        (error.statusCode === HTTP_STATUS.NOT_FOUND || error.statusCode === HTTP_STATUS.BAD_REQUEST)
      ) {
        return null;
      }
      throw error;
    }
  },

  async getCreditStatus(signal?: AbortSignal): Promise<CreditStatus> {
    const res = await apiClient.get<ApiEnvelope<CreditStatus> | CreditStatus>(
      API_ENDPOINTS.RATE_CARD.CREDIT_STATUS,
      { signal }
    );
    return unwrapData(res);
  },
};
