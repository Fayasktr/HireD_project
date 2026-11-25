import { useQuery } from '@tanstack/react-query';
import { QUERY_KEYS } from '../config/queryKeys';
import { useAuthStore } from '../store/useAuthStore';
import {
  rateCardService,
  type ClientRateCard,
  type CreditStatus,
  type FareEstimateResponse,
} from '../services/rateCardService';

export function useCompanyRateCard(enabled = true) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery<ClientRateCard | null>({
    queryKey: QUERY_KEYS.rateCard.chart(accessToken),
    queryFn: ({ signal }) => rateCardService.getRateCard(signal),
    enabled: Boolean(accessToken && enabled),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useTripFareEstimate(distanceKm?: number) {
  const accessToken = useAuthStore((state) => state.accessToken);
  // Round to 1 decimal place to prevent query cache churn on tiny map jitter
  const roundedKm =
    typeof distanceKm === 'number' && Number.isFinite(distanceKm) && distanceKm > 0
      ? Math.round(distanceKm * 10) / 10
      : 0;

  return useQuery<FareEstimateResponse | null>({
    queryKey: QUERY_KEYS.rateCard.estimate(roundedKm, accessToken),
    queryFn: ({ signal }) => rateCardService.estimateTripFare(roundedKm, signal),
    enabled: Boolean(accessToken && roundedKm > 0),
    staleTime: 2 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
}

export function useCompanyCreditStatus(enabled = true) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery<CreditStatus>({
    queryKey: QUERY_KEYS.rateCard.creditStatus(accessToken),
    queryFn: ({ signal }) => rateCardService.getCreditStatus(signal),
    enabled: Boolean(accessToken && enabled),
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
  });
}
