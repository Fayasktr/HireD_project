import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { payrollApi } from '../Api/PayrollApi'
import type {
  UpdatePayrollConfigPayload,
  SettlePayoutBatchPayload,
  ReviewExpensePayload,
  MultiDriverSplitPayload,
} from '../Types'

export const PAYROLL_QUERY_KEYS = {
  all: ['payroll'] as const,
  metrics: () => [...PAYROLL_QUERY_KEYS.all, 'metrics'] as const,
  settings: () => [...PAYROLL_QUERY_KEYS.all, 'settings'] as const,
  settlements: (search?: string, status?: string) =>
    [...PAYROLL_QUERY_KEYS.all, 'settlements', { search, status }] as const,
  batches: () => [...PAYROLL_QUERY_KEYS.all, 'batches'] as const,
  expenses: (type?: string, status?: string) =>
    [...PAYROLL_QUERY_KEYS.all, 'expenses', { type, status }] as const,
}

export function usePayrollMetrics() {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.metrics(),
    queryFn: () => payrollApi.getMetrics(),
    staleTime: 30_000,
  })
}

export function usePayrollSettings() {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.settings(),
    queryFn: () => payrollApi.getSettings(),
    staleTime: 60_000,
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

export function usePendingSettlements(search?: string, status?: string) {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.settlements(search, status),
    queryFn: () => payrollApi.getPendingSettlements(search, status),
    staleTime: 15_000,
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

export function usePayoutBatches() {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.batches(),
    queryFn: () => payrollApi.getPayoutBatches(),
    staleTime: 30_000,
  })
}

export function usePendingExpenses(type?: string, status?: string) {
  return useQuery({
    queryKey: PAYROLL_QUERY_KEYS.expenses(type, status),
    queryFn: () => payrollApi.getPendingExpenses(type, status),
    staleTime: 15_000,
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
