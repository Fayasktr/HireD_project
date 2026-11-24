import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { tripsApi } from '../Api/TripsApi'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'
import type { TripStatus, CreateTripInput } from '../Types'

export const TRIP_QUERY_KEYS = {
  all: ['trips'] as const,
  lists: () => [...TRIP_QUERY_KEYS.all, 'list'] as const,
  list: (params?: {
    search?: string
    status?: TripStatus
    page?: number
    limit?: number
    region?: string
    regions?: string
  }) => [...TRIP_QUERY_KEYS.lists(), params] as const,
  summary: () => [...TRIP_QUERY_KEYS.all, 'summary'] as const,
  detail: (id: string) => [...TRIP_QUERY_KEYS.all, 'detail', id] as const,
}

export function useTripsList(params?: {
  search?: string
  status?: TripStatus
  page?: number
  limit?: number
  region?: string
  regions?: string
}) {
  const { regionQueryParam } = useActiveRegions()

  const effectiveParams = useMemo(() => ({
    ...params,
    regions: params?.regions || (regionQueryParam ? regionQueryParam : undefined),
  }), [params, regionQueryParam])

  return useQuery({
    queryKey: TRIP_QUERY_KEYS.list(effectiveParams),
    queryFn: () => tripsApi.getTrips(effectiveParams),
  })
}

export function useTripsSummary() {
  return useQuery({
    queryKey: TRIP_QUERY_KEYS.summary(),
    queryFn: () => tripsApi.getTripsSummary(),
  })
}

export function useTripDetail(id: string | null) {
  return useQuery({
    queryKey: TRIP_QUERY_KEYS.detail(id || ''),
    queryFn: () => (id ? tripsApi.getTripById(id) : null),
    enabled: Boolean(id),
  })
}

export function useCreateTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateTripInput) => tripsApi.createTrip(input),
    onSuccess: () => {
      // Automatically invalidate trips cache and refresh list & metrics
      queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all })
    },
  })
}

export function useAssignTripDriver() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: {
      tripId: string
      driverId: string
      driverName: string
      driverPhone?: string
      driverVehicleNumber?: string
      outsourcedAmount?: number
    }) => tripsApi.assignDriver(params),
    onSuccess: (updatedTrip) => {
      queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: ['drivers'] })
      queryClient.setQueryData(TRIP_QUERY_KEYS.detail(updatedTrip.id), updatedTrip)
    },
  })
}

export function useUpdateTripOutsourcedShare() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: {
      tripId: string
      outsourcedAmount: number
      reason?: string
    }) =>
      tripsApi.updateOutsourcedShare(params.tripId, {
        outsourcedAmount: params.outsourcedAmount,
        reason: params.reason,
      }),
    onSuccess: (updatedTrip) => {
      queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all })
      queryClient.setQueryData(TRIP_QUERY_KEYS.detail(updatedTrip.id), updatedTrip)
    },
  })
}

export function useCancelTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (tripId: string) => tripsApi.cancelTrip(tripId),
    onSuccess: (updatedTrip) => {
      queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all })
      queryClient.setQueryData(TRIP_QUERY_KEYS.detail(updatedTrip.id), updatedTrip)
    },
  })
}

export function useReassignTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (params: { tripId: string; driverId: string; reason?: string }) =>
      tripsApi.reassignTrip(params),
    onSuccess: (updatedTrip) => {
      queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: ['drivers'] })
      queryClient.invalidateQueries({ queryKey: ['telemetry'] })
      queryClient.invalidateQueries({ queryKey: ['admin-driver-concerns'] })
      queryClient.setQueryData(TRIP_QUERY_KEYS.detail(updatedTrip.id), updatedTrip)
    },
  })
}
