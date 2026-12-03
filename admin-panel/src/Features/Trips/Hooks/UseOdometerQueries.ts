import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { odometerApi } from '../Api/OdometerApi'
import { TRIP_QUERY_KEYS } from './UseTripQueries'
import type { DiscrepancyQueryParams, ResolveOdometerPayload } from '../Types'

export const ODOMETER_QUERY_KEYS = {
  all: ['trip-odometer'] as const,
  verification: (tripId: string) => [...ODOMETER_QUERY_KEYS.all, 'verification', tripId] as const,
  discrepancies: (params?: DiscrepancyQueryParams) =>
    [...ODOMETER_QUERY_KEYS.all, 'discrepancies', params] as const,
}

// Fetch single trip odometer verification data
export function useTripOdometer(tripId?: string | null) {
  return useQuery({
    queryKey: ODOMETER_QUERY_KEYS.verification(tripId || ''),
    queryFn: () => (tripId ? odometerApi.getTripOdometer(tripId) : null),
    enabled: Boolean(tripId),
    staleTime: 30 * 1000,
    // Do not retry when a trip has no TripOdometerVerification record (404)
    retry: (failureCount, error) => (error as { status?: number })?.status !== 404 && failureCount < 3,
  })
}

// Fetch list of trips with distance discrepancy/variance
export function useDiscrepanciesList(params?: DiscrepancyQueryParams) {
  return useQuery({
    queryKey: ODOMETER_QUERY_KEYS.discrepancies(params),
    queryFn: () => odometerApi.listDiscrepancies(params),
    staleTime: 30 * 1000,
  })
}

// Resolve distance discrepancy and release payout hold
export function useResolveDiscrepancy() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      tripId,
      payload,
    }: {
      tripId: string
      payload: ResolveOdometerPayload
    }) => odometerApi.resolveDiscrepancy(tripId, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({
        queryKey: ODOMETER_QUERY_KEYS.verification(variables.tripId),
      })
      queryClient.invalidateQueries({
        queryKey: ODOMETER_QUERY_KEYS.all,
      })
      queryClient.invalidateQueries({
        queryKey: TRIP_QUERY_KEYS.all,
      })
    },
  })
}
