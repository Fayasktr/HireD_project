import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { telemetryApi } from '../Api/TelemetryApi'
import type { LiveTripsQueryParams } from '../Types'

export const TELEMETRY_QUERY_KEYS = {
  all: ['telemetry'] as const,
  liveTrips: (params?: LiveTripsQueryParams) => ['telemetry', 'live-trips', params] as const,
  liveTripDetail: (id: string) => ['telemetry', 'live-trip', id] as const,
}

export function useLiveTrips(params?: LiveTripsQueryParams) {
  return useQuery({
    queryKey: TELEMETRY_QUERY_KEYS.liveTrips(params),
    queryFn: () => telemetryApi.getLiveTrips(params),
    refetchInterval: false,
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

export function useCloseTripWithoutOtp() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      tripId,
      reason,
      notes,
    }: {
      tripId: string
      reason?: string
      notes?: string
    }) => telemetryApi.closeTripWithoutOtp(tripId, { reason, notes }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TELEMETRY_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
      queryClient.invalidateQueries({ queryKey: ['orders'] })
    },
  })
}
