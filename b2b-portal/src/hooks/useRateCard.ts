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

export interface CoordinatePoint {
  lat?: number | null;
  lng?: number | null;
}

function roundCoord4(value: number): number {
  const rounded = Math.round(value * 10000) / 10000;
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function isValidCoordinatePoint(
  point?: CoordinatePoint | null
): point is { lat: number; lng: number } {
  return Boolean(
    point &&
      typeof point.lat === 'number' &&
      typeof point.lng === 'number' &&
      Number.isFinite(point.lat) &&
      Number.isFinite(point.lng) &&
      point.lat >= -90 &&
      point.lat <= 90 &&
      point.lng >= -180 &&
      point.lng <= 180
  );
}

export function useTripFareEstimate(
  pickupCoords?: CoordinatePoint | null,
  destinationCoords?: CoordinatePoint | null
) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const hasCoords =
    isValidCoordinatePoint(pickupCoords) && isValidCoordinatePoint(destinationCoords);

  // round to 4 decimals (~11m) to match route cache precision
  const coordParams = hasCoords
    ? {
        pickupLat: roundCoord4(pickupCoords.lat),
        pickupLng: roundCoord4(pickupCoords.lng),
        dropLat: roundCoord4(destinationCoords.lat),
        dropLng: roundCoord4(destinationCoords.lng),
      }
    : { pickupLat: 0, pickupLng: 0, dropLat: 0, dropLng: 0 };

  return useQuery<FareEstimateResponse | null>({
    queryKey: QUERY_KEYS.rateCard.estimate(coordParams, accessToken),
    queryFn: ({ signal }) => rateCardService.estimateTripFare(coordParams, signal),
    enabled: Boolean(accessToken && hasCoords),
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
