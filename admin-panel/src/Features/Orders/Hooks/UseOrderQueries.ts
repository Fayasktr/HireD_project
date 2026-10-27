import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { orderApi } from '@/Features/Orders/Api/OrderApi'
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
} from '@/Features/Orders/Types'

export const ORDER_QUERY_KEYS = {
  all: ['orders'] as const,
  lists: () => [...ORDER_QUERY_KEYS.all, 'list'] as const,
  list: (params?: OrderListParams) => [...ORDER_QUERY_KEYS.lists(), params] as const,
  details: () => [...ORDER_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...ORDER_QUERY_KEYS.details(), id] as const,
  drivers: () => [...ORDER_QUERY_KEYS.all, 'drivers'] as const,
  analytics: (timeframe?: OrderAnalyticsTimeframe) => [...ORDER_QUERY_KEYS.all, 'analytics', timeframe] as const,
}

export function useOrders(params?: OrderListParams) {
  return useQuery({
    queryKey: ORDER_QUERY_KEYS.list(params),
    queryFn: () => orderApi.getOrders(params),
    placeholderData: (previousData) => previousData,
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

export function useOrderAnalytics(timeframe: OrderAnalyticsTimeframe = 'WEEK') {
  return useQuery({
    queryKey: ORDER_QUERY_KEYS.analytics(timeframe),
    queryFn: () => orderApi.getOrderAnalytics(timeframe),
    staleTime: 60 * 1000,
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
