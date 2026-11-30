import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { orderApi } from '@/Features/Orders/Api/OrderApi'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'
import { useRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import type {
  OrderListParams,
  CreateManualOrderInput,
  UpdateManualOrderInput,
  AcceptOrderInput,
  AdjustFareInput,
  RejectOrderInput,
  CreditDecisionInput,
  DispatchOrderInput,
  ReassignDriverInput,
  OrderAnalyticsTimeframe,
  OrderAnalyticsQueryParams,
} from '@/Features/Orders/Types'

export const ORDER_QUERY_KEYS = {
  all: ['orders'] as const,
  lists: () => [...ORDER_QUERY_KEYS.all, 'list'] as const,
  list: (params?: OrderListParams) => [...ORDER_QUERY_KEYS.lists(), params] as const,
  details: () => [...ORDER_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...ORDER_QUERY_KEYS.details(), id] as const,
  estimate: (id: string, driverId?: string) =>
    [...ORDER_QUERY_KEYS.all, 'estimate', id, driverId || 'none'] as const,
  drivers: (params?: { scheduledAt?: string; excludeTripId?: string; regionId?: string }) =>
    [...ORDER_QUERY_KEYS.all, 'drivers', params || {}] as const,
  analytics: (params?: OrderAnalyticsTimeframe | OrderAnalyticsQueryParams) => {
    const resolved = typeof params === 'string' ? { timeframe: params } : params
    return [...ORDER_QUERY_KEYS.all, 'analytics', resolved?.timeframe || 'WEEK', resolved] as const
  },
}

export function useOrders(params?: OrderListParams) {
  const { activeRegions, availableRegions } = useActiveRegions()
  const { data: regionsData } = useRegionsQuery({ isActive: true, limit: 100 })

  const effectiveRegionId = useMemo(() => {
    if (params?.regionId) return params.regionId
    // Narrow to backend `regionId` UUID only when selecting a strict subset of 1 region
    if (activeRegions.length === 1 && activeRegions.length < availableRegions.length) {
      const singleName = activeRegions[0].toLowerCase()
      const found = regionsData?.items?.find(
        (r) => r.name.toLowerCase() === singleName || r.id.toLowerCase() === singleName
      )
      if (found?.id) return found.id
    }
    return undefined
  }, [params?.regionId, activeRegions, availableRegions, regionsData?.items])

  const effectiveParams = useMemo<OrderListParams>(() => {
    const query: OrderListParams = {
      page: params?.page,
      limit: params?.limit,
      status: params?.status,
      companyId: params?.companyId,
      vehicleNeeded: params?.vehicleNeeded,
      date: params?.date,
      fromDate: params?.fromDate,
      toDate: params?.toDate,
      search: params?.search,
      sort: params?.sort,
      entityType: params?.entityType,
      category: params?.category,
      b2cType: params?.b2cType,
      includeCompleted: params?.includeCompleted,
      isBackdated: params?.isBackdated,
      hasDiscrepancy: params?.hasDiscrepancy,
      isDiscrepancyHeld: params?.isDiscrepancyHeld,
    }
    if (effectiveRegionId) {
      query.regionId = effectiveRegionId
    }
    return query
  }, [
    params?.page,
    params?.limit,
    params?.status,
    params?.companyId,
    params?.vehicleNeeded,
    params?.date,
    params?.fromDate,
    params?.toDate,
    params?.search,
    params?.sort,
    params?.entityType,
    params?.category,
    params?.b2cType,
    params?.includeCompleted,
    params?.isBackdated,
    params?.hasDiscrepancy,
    params?.isDiscrepancyHeld,
    effectiveRegionId,
  ])

  return useQuery({
    queryKey: ORDER_QUERY_KEYS.list(effectiveParams),
    queryFn: () => orderApi.getOrders(effectiveParams),
    placeholderData: (previousData) => previousData,
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export function useOrderDetail(id: string) {
  return useQuery({
    queryKey: ORDER_QUERY_KEYS.detail(id),
    queryFn: () => orderApi.getOrderById(id),
    enabled: Boolean(id),
  })
}

export function useOrderEstimate(id: string, driverId?: string, enabled = true) {
  return useQuery({
    queryKey: ORDER_QUERY_KEYS.estimate(id, driverId),
    queryFn: () => orderApi.getOrderEstimate(id, driverId),
    enabled: Boolean(id) && enabled,
    retry: false,
  })
}

export function useSuggestedDrivers(params?: {
  scheduledAt?: string
  excludeTripId?: string
  regionId?: string
  pickupLatitude?: number
  pickupLongitude?: number
}, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ORDER_QUERY_KEYS.drivers(params),
    queryFn: () => orderApi.getSuggestedDrivers(params),
  })
}

export function useOrderAnalytics(
  params: OrderAnalyticsTimeframe | OrderAnalyticsQueryParams = 'WEEK'
) {
  const queryParams = typeof params === 'string' ? { timeframe: params } : params
  return useQuery({
    queryKey: ORDER_QUERY_KEYS.analytics(queryParams),
    queryFn: () => orderApi.getOrderAnalytics(queryParams),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })
}

export function useCreateManualOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateManualOrderInput) => orderApi.createOrder(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.all })
    },
  })
}

export function useUpdateOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: UpdateManualOrderInput }) =>
      orderApi.updateOrder(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.lists() })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
    },
  })
}

export function useAcceptOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AcceptOrderInput }) =>
      orderApi.acceptOrder(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.lists() })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
    },
  })
}

export function useAdjustFare() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: AdjustFareInput }) =>
      orderApi.adjustFare(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.lists() })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
    },
  })
}

export function useRejectOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: RejectOrderInput }) =>
      orderApi.rejectOrder(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.lists() })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
    },
  })
}

export function useCreditDecision() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: CreditDecisionInput }) =>
      orderApi.decideCreditHold(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.lists() })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
    },
  })
}

export function useDispatchOrder() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: DispatchOrderInput }) =>
      orderApi.dispatchOrder(id, payload),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.detail(variables.id) })
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.lists() })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
    },
  })
}

export function useReassignDriver() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ tripId, payload }: { tripId: string; payload: ReassignDriverInput }) =>
      orderApi.reassignDriver(tripId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ORDER_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: ['trips'] })
    },
  })
}
