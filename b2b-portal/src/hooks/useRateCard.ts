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

function roundCoord(value: number): number {
  return Math.round(value * 10000) / 10000;
}

export function useTripFareEstimate(
  pickupCoords?: { lat?: number | null; lng?: number | null } | null,
  destinationCoords?: { lat?: number | null; lng?: number | null } | null
) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const hasValidCoords =
    typeof pickupCoords?.lat === 'number' &&
    Number.isFinite(pickupCoords.lat) &&
    typeof pickupCoords?.lng === 'number' &&
    Number.isFinite(pickupCoords.lng) &&
    typeof destinationCoords?.lat === 'number' &&
    Number.isFinite(destinationCoords.lat) &&
    typeof destinationCoords?.lng === 'number' &&
    Number.isFinite(destinationCoords.lng);

  // Round to 4 decimal places (~11m) to prevent query cache churn on tiny map jitter
  const roundedRoute = hasValidCoords
    ? {
        pickupLat: roundCoord(pickupCoords!.lat!),
        pickupLng: roundCoord(pickupCoords!.lng!),
        dropLat: roundCoord(destinationCoords!.lat!),
        dropLng: roundCoord(destinationCoords!.lng!),
      }
    : null;

  const isDistinctRoute = Boolean(
    roundedRoute &&
      (roundedRoute.pickupLat !== roundedRoute.dropLat ||
        roundedRoute.pickupLng !== roundedRoute.dropLng)
  );

  return useQuery<FareEstimateResponse | null>({
    queryKey: QUERY_KEYS.rateCard.estimate(
      roundedRoute ?? { pickupLat: 0, pickupLng: 0, dropLat: 0, dropLng: 0 },
      accessToken
    ),
    queryFn: ({ signal }) => rateCardService.estimateTripFare(roundedRoute!, signal),
    enabled: Boolean(accessToken && isDistinctRoute),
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
