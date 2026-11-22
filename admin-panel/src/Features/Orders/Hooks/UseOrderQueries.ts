import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { orderApi } from '@/Features/Orders/Api/OrderApi'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'
import type {
  OrderListParams,
  CreateManualOrderInput,
  UpdateManualOrderInput,
  AcceptOrderInput,
  AdjustFareInput,
  RejectOrderInput,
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
  drivers: () => [...ORDER_QUERY_KEYS.all, 'drivers'] as const,
  analytics: (params?: OrderAnalyticsTimeframe | OrderAnalyticsQueryParams) => {
    const resolved = typeof params === 'string' ? { timeframe: params } : params
    return [...ORDER_QUERY_KEYS.all, 'analytics', resolved?.timeframe || 'WEEK', resolved] as const
  },
}

export function useOrders(params?: OrderListParams) {
  const { regionQueryParam } = useActiveRegions()

  const effectiveParams = useMemo(() => ({
    ...params,
    regions: params?.regions || (regionQueryParam ? regionQueryParam : undefined),
  }), [params, regionQueryParam])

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

export function useSuggestedDrivers() {
  return useQuery({
    queryKey: ORDER_QUERY_KEYS.drivers(),
    queryFn: () => orderApi.getSuggestedDrivers(),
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
    },
  })
}
