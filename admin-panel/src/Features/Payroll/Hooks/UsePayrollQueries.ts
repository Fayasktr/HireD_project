import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { payrollApi } from '../Api/PayrollApi'
import type {
  UpdatePayrollConfigPayload,
  SettlePayoutBatchPayload,
  ReviewExpensePayload,
  MultiDriverSplitPayload,
  GetMonthlyPayoutsQueryParams,
  SettleMonthlyPayoutPayload,
  HoldMonthlyPayoutPayload,
  UpdateDriverPayoutChartPayload,
} from '../Types'

export const PAYROLL_QUERY_KEYS = {
  all: ['payroll'] as const,
  metrics: () => [...PAYROLL_QUERY_KEYS.all, 'metrics'] as const,
  settings: () => [...PAYROLL_QUERY_KEYS.all, 'settings'] as const,
  driverPayoutChart: () => [...PAYROLL_QUERY_KEYS.all, 'driverPayoutChart'] as const,
  settlements: (search?: string, status?: string) =>
    [...PAYROLL_QUERY_KEYS.all, 'settlements', { search, status }] as const,
  batches: () => [...PAYROLL_QUERY_KEYS.all, 'batches'] as const,
  expenses: (type?: string, status?: string) =>
    [...PAYROLL_QUERY_KEYS.all, 'expenses', { type, status }] as const,
  monthlyPayouts: (params?: GetMonthlyPayoutsQueryParams) =>
    [...PAYROLL_QUERY_KEYS.all, 'monthlyPayouts', params] as const,
  monthlyPayoutDetail: (driverId: string, month: string) =>
    [...PAYROLL_QUERY_KEYS.all, 'monthlyPayoutDetail', driverId, month] as const,
}

export function usePayrollMetrics(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.metrics(),
    queryFn: () => payrollApi.getMetrics(),
    staleTime: 30_000,
    ...options,
  })
}

export function usePayrollSettings(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.settings(),
    queryFn: () => payrollApi.getSettings(),
    staleTime: 60_000,
    ...options,
  })
}

export function useUpdatePayrollSettings() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdatePayrollConfigPayload) => payrollApi.updateSettings(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.settings() })
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.metrics() })
    },
  })
}

export function useDriverPayoutChart(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.driverPayoutChart(),
    queryFn: () => payrollApi.getDriverPayoutChart(),
    staleTime: 60_000,
    ...options,
  })
}

export function useUpdateDriverPayoutChart() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateDriverPayoutChartPayload) =>
      payrollApi.updateDriverPayoutChart(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.driverPayoutChart() })
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.settings() })
    },
  })
}

export function usePendingSettlements(
  search?: string,
  status?: string,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.settlements(search, status),
    queryFn: () => payrollApi.getPendingSettlements(search, status),
    staleTime: 15_000,
    ...options,
  })
}

export function useSettlePayouts() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: SettlePayoutBatchPayload) => payrollApi.settlePayoutBatch(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.all })
    },
  })
}

export function usePayoutBatches(options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.batches(),
    queryFn: () => payrollApi.getPayoutBatches(),
    staleTime: 30_000,
    ...options,
  })
}

export function usePendingExpenses(
  type?: string,
  status?: string,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.expenses(type, status),
    queryFn: () => payrollApi.getPendingExpenses(type, status),
    staleTime: 15_000,
    ...options,
  })
}

export function useReviewExpense() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: ReviewExpensePayload }) =>
      payrollApi.reviewExpense(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.expenses() })
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.metrics() })
    },
  })
}

export function useFreezeOrderPayroll() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ orderId, notes }: { orderId: string; notes?: string }) =>
      payrollApi.freezeOrderPayroll(orderId, notes),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.metrics() })
    },
  })
}

export function useSplitOrderPayout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: MultiDriverSplitPayload) => payrollApi.splitOrderPayout(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.settlements() })
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.metrics() })
    },
  })
}

// -----------------------------------------------------------
// Monthly Driver Payout Hooks
// -----------------------------------------------------------

export function useMonthlyDriverPayouts(params?: GetMonthlyPayoutsQueryParams) {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.monthlyPayouts(params),
    queryFn: () => payrollApi.getMonthlyDriverPayouts(params),
    staleTime: 15_000,
  })
}

export function useMonthlyDriverPayoutDetail(driverId: string, month: string) {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.monthlyPayoutDetail(driverId, month),
    queryFn: () => payrollApi.getMonthlyDriverPayoutDetail(driverId, month),
    enabled: Boolean(driverId && month),
    staleTime: 15_000,
  })
}

export function useSettleMonthlyPayout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      driverId,
      payload,
    }: {
      driverId: string
      payload: SettleMonthlyPayoutPayload
    }) => payrollApi.settleMonthlyDriverPayout(driverId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.all })
    },
  })
}

export function useHoldMonthlyPayout() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      driverId,
      payload,
    }: {
      driverId: string
      payload: HoldMonthlyPayoutPayload
    }) => payrollApi.holdMonthlyDriverPayout(driverId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: PAYROLL_QUERY_KEYS.all })
    },
  })
}
