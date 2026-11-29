import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { tripsApi } from '../Api/TripsApi'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'
import { useRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import type {
  TripStatus,
  CreateTripInput,
  TripCategory,
  EditPreStartTripInput,
  EditTripAmountInput,
  CreateBackdatedTripInput,
} from '../Types'

export const TRIP_QUERY_KEYS = {
  all: ['trips'] as const,
  lists: () => [...TRIP_QUERY_KEYS.all, 'list'] as const,
  list: (params?: {
    driverId?: string
    search?: string
    status?: TripStatus
    delayed?: boolean
    page?: number
    limit?: number
    regionId?: string
    region?: string
    regions?: string
    entityType?: 'ALL' | 'B2B' | 'B2C'
    category?: TripCategory | 'ALL'
    b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | 'ALL'
    date?: string
    fromDate?: string
    toDate?: string
    includeCompleted?: boolean
    isBackdated?: boolean
  }) => [...TRIP_QUERY_KEYS.lists(), params] as const,
  summary: () => [...TRIP_QUERY_KEYS.all, 'summary'] as const,
  detail: (id: string) => [...TRIP_QUERY_KEYS.all, 'detail', id] as const,
  pendingReviews: (params?: { page?: number; limit?: number }) =>
    [...TRIP_QUERY_KEYS.all, 'pending-reviews', params] as const,
}

export function useTripsList(params?: {
  driverId?: string
  search?: string
  status?: TripStatus
  delayed?: boolean
  page?: number
  limit?: number
  regionId?: string
  region?: string
  regions?: string
  entityType?: 'ALL' | 'B2B' | 'B2C'
  category?: TripCategory | 'ALL'
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | 'ALL'
  date?: string
  fromDate?: string
  toDate?: string
  includeCompleted?: boolean
  isBackdated?: boolean
}) {
  const { activeRegions, availableRegions } = useActiveRegions()
  const { data: regionsData } = useRegionsQuery({ isActive: true, limit: 100 })

  const effectiveRegionId = useMemo(() => {
    if (params?.regionId || params?.delayed) return params.regionId
    // Narrow to backend `regionId` UUID only when selecting a strict subset of 1 region
    if (activeRegions.length === 1 && activeRegions.length < availableRegions.length) {
      const singleName = activeRegions[0].toLowerCase()
      const found = regionsData?.items?.find(
        (r) => r.name.toLowerCase() === singleName || r.id.toLowerCase() === singleName
      )
      if (found?.id) return found.id
    }
    return undefined
  }, [params?.regionId, params?.delayed, activeRegions, availableRegions, regionsData?.items])

  const effectiveParams = useMemo(() => {
    const p = {
      driverId: params?.driverId,
      search: params?.search,
      status: params?.status,
      delayed: params?.delayed,
      page: params?.page,
      limit: params?.limit,
      entityType: params?.entityType,
      category: params?.category,
      b2cType: params?.b2cType,
      date: params?.date,
      fromDate: params?.fromDate,
      toDate: params?.toDate,
      includeCompleted: params?.includeCompleted,
      isBackdated: params?.isBackdated,
      ...(effectiveRegionId ? { regionId: effectiveRegionId } : {}),
    }
    return p
  }, [
    params?.driverId,
    params?.search,
    params?.status,
    params?.delayed,
    params?.page,
    params?.limit,
    params?.entityType,
    params?.category,
    params?.b2cType,
    params?.date,
    params?.fromDate,
    params?.toDate,
    params?.includeCompleted,
    params?.isBackdated,
    effectiveRegionId,
  ])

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

export function useEditPreStartTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: EditPreStartTripInput }) =>
      tripsApi.editPreStartTrip(id, payload),
    onSuccess: (updatedTrip) => {
      queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: ['trip-logs'] })
      queryClient.invalidateQueries({ queryKey: ['telemetry'] })
      if (updatedTrip.id && updatedTrip.clientName) {
        queryClient.setQueryData(TRIP_QUERY_KEYS.detail(updatedTrip.id), updatedTrip)
      }
    },
  })
}

export function useEditTripAmount() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: EditTripAmountInput }) =>
      tripsApi.editTripAmount(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: ['trip-logs'] })
      queryClient.invalidateQueries({ queryKey: ['telemetry'] })
      queryClient.invalidateQueries({ queryKey: ['b2b'] })
      queryClient.invalidateQueries({ queryKey: ['companies'] })
    },
  })
}

export function useCreateBackdatedTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateBackdatedTripInput) => tripsApi.createBackdatedTrip(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all })
    },
  })
}

export function usePendingBackdatedReviews(params?: { page?: number; limit?: number }) {
  return useQuery({
    queryKey: TRIP_QUERY_KEYS.pendingReviews(params),
    queryFn: () => tripsApi.getPendingBackdatedReviews(params),
  })
}

export function useApproveBackdatedTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => tripsApi.approveBackdatedTrip(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.all })
    },
  })
}

export function useRejectBackdatedTrip() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      tripsApi.rejectBackdatedTrip(id, reason),
    onSuccess: () => {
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
      opsOverrideConfirm?: boolean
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
