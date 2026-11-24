import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { tripsApi } from '../Api/TripsApi'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'
import { useRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import type { TripStatus, CreateTripInput } from '../Types'

export const TRIP_QUERY_KEYS = {
  all: ['trips'] as const,
  lists: () => [...TRIP_QUERY_KEYS.all, 'list'] as const,
  list: (params?: {
    search?: string
    status?: TripStatus
    page?: number
    limit?: number
    regionId?: string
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
  regionId?: string
  region?: string
  regions?: string
}) {
  const { activeRegions, availableRegions } = useActiveRegions()
  const { data: regionsData } = useRegionsQuery({ isActive: true, limit: 100 })

  const effectiveRegionId = useMemo(() => {
    if (params?.regionId) return params.regionId
    // If exactly one region is selected and it is not the full set of available regions, map to regionId
    if (activeRegions.length === 1 && activeRegions.length < availableRegions.length) {
      const singleName = activeRegions[0].toLowerCase()
      const found = regionsData?.items?.find(
        (r) => r.name.toLowerCase() === singleName || r.id === activeRegions[0]
      )
      if (found) return found.id
    }
    return undefined
  }, [params?.regionId, activeRegions, availableRegions, regionsData?.items])

  const effectiveParams = useMemo(() => {
    const p: {
      search?: string
      status?: TripStatus
      page?: number
      limit?: number
      regionId?: string
    } = {
      search: params?.search,
      status: params?.status,
      page: params?.page,
      limit: params?.limit,
    }
    if (effectiveRegionId) {
      p.regionId = effectiveRegionId
    }
    return p
  }, [params?.search, params?.status, params?.page, params?.limit, effectiveRegionId])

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
