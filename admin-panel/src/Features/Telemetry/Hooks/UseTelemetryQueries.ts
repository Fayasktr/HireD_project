import { useQuery } from '@tanstack/react-query'
import { telemetryApi } from '../Api/TelemetryApi'
import type { LiveTripsQueryParams } from '../Types'

export const TELEMETRY_QUERY_KEYS = {
  all: ['telemetry'] as const,
  liveTrips: (params?: LiveTripsQueryParams) => ['telemetry', 'live-trips', params] as const,
  liveTripDetail: (id: string) => ['telemetry', 'live-trip', id] as const,
}

export function useLiveTrips(params?: LiveTripsQueryParams, pollIntervalMs = 15000) {
  return useQuery({
    queryKey: TELEMETRY_QUERY_KEYS.liveTrips(params),
    queryFn: () => telemetryApi.getLiveTrips(params),
    refetchInterval: import.meta.env.MODE === 'test' ? false : pollIntervalMs,
    staleTime: 5000,
  })
}

export function useLiveTripDetail(id: string | null) {
  return useQuery({
    queryKey: TELEMETRY_QUERY_KEYS.liveTripDetail(id || ''),
    queryFn: () => telemetryApi.getLiveTripById(id!),
    enabled: Boolean(id),
    staleTime: 5000,
  })
}
