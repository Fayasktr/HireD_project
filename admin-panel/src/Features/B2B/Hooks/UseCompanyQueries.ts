import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { companyApi } from '@/Features/B2B/Api/CompanyApi'
import { APPROVAL_QUERY_KEYS } from '@/Features/Approvals/Hooks/UseApprovalsQueries'
import type {
  CompanyListParams,
  CreateCompanyPayload,
  UpdateCompanyPayload,
  UpdateCompanyStatusPayload,
  ScheduleCommissionPayload,
  UpsertClientPriceChartPayload,
  CreditAdjustmentPayload,
  CreditHistoryParams,
} from '@/Features/B2B/Types'

export const COMPANY_QUERY_KEYS = {
  all: ['companies'] as const,
  lists: () => [...COMPANY_QUERY_KEYS.all, 'list'] as const,
  list: (params?: CompanyListParams) => [...COMPANY_QUERY_KEYS.lists(), params] as const,
  details: () => [...COMPANY_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...COMPANY_QUERY_KEYS.details(), id] as const,
  overviewDetails: (id: string) => [...COMPANY_QUERY_KEYS.all, 'overview-details', id] as const,
  clientPriceChart: (companyId?: string) =>
    [...COMPANY_QUERY_KEYS.all, 'client-price-chart', companyId || 'global'] as const,
  creditStatus: (companyId: string) =>
    [...COMPANY_QUERY_KEYS.all, 'credit-status', companyId] as const,
  creditHistory: (companyId: string, params?: CreditHistoryParams) =>
    [...COMPANY_QUERY_KEYS.all, 'credit-history', companyId, params] as const,
  creditHistoryRoot: (companyId: string) =>
    [...COMPANY_QUERY_KEYS.all, 'credit-history', companyId] as const,
}

export function useCompanies(params?: CompanyListParams, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: COMPANY_QUERY_KEYS.list(params),
    queryFn: () => companyApi.getCompanies(params),
    placeholderData: (previousData) => previousData,
    enabled: options?.enabled ?? true,
  })
}

export function useCompany(id: string) {
  return useQuery({
    queryKey: COMPANY_QUERY_KEYS.detail(id),
    queryFn: () => companyApi.getCompanyById(id),
    enabled: Boolean(id),
  })
}

export function useCompanyDetails(id: string | null) {
  return useQuery({
    queryKey: COMPANY_QUERY_KEYS.overviewDetails(id || ''),
    queryFn: () => (id ? companyApi.getCompanyDetails(id) : null),
    enabled: Boolean(id),
  })
}

export function useCreateCompany() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreateCompanyPayload) => companyApi.createCompany(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.all })
    },
  })
}

export function useUpdateCompany(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateCompanyPayload) => companyApi.updateCompany(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.detail(id) })
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.lists() })
    },
  })
}

export function useToggleCompanyStatus(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpdateCompanyStatusPayload) => companyApi.updateStatus(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.detail(id) })
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.lists() })
    },
  })
}

export function useScheduleCommissionUpdate(id: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: ScheduleCommissionPayload) => companyApi.scheduleCommissionUpdate(id, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.detail(id) })
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.lists() })
    },
  })
}

export function useClientPriceChart(companyId?: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: COMPANY_QUERY_KEYS.clientPriceChart(companyId),
    queryFn: () => companyApi.getClientPriceChart(companyId),
    enabled: options?.enabled ?? true,
  })
}

export function useCompanyCreditStatus(companyId: string | null, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: COMPANY_QUERY_KEYS.creditStatus(companyId || ''),
    queryFn: () => (companyId ? companyApi.getCompanyCreditStatus(companyId) : null),
    enabled: Boolean(companyId) && (options?.enabled ?? true),
  })
}

export function useUpsertGlobalClientPriceChart() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpsertClientPriceChartPayload) =>
      companyApi.upsertGlobalClientPriceChart(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.clientPriceChart() })
      queryClient.invalidateQueries({ queryKey: APPROVAL_QUERY_KEYS.all })
    },
  })
}

export function useUpsertCompanyClientPriceChart(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: UpsertClientPriceChartPayload) =>
      companyApi.upsertCompanyClientPriceChart(companyId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.clientPriceChart(companyId) })
      queryClient.invalidateQueries({ queryKey: APPROVAL_QUERY_KEYS.all })
    },
  })
}

export function useUpdateCompanyCreditLimit(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (creditLimit: number) =>
      companyApi.updateCompanyCreditLimit(companyId, creditLimit),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.creditStatus(companyId) })
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.creditHistoryRoot(companyId) })
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.detail(companyId) })
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.overviewDetails(companyId) })
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.lists() })
      queryClient.invalidateQueries({ queryKey: APPROVAL_QUERY_KEYS.all })
    },
  })
}

export function useCompanyCreditHistory(
  companyId: string | null,
  params?: CreditHistoryParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: COMPANY_QUERY_KEYS.creditHistory(companyId || '', params),
    queryFn: () => (companyId ? companyApi.getCompanyCreditHistory(companyId, params) : null),
    enabled: Boolean(companyId) && (options?.enabled ?? true),
  })
}

export function useApplyCreditAdjustment(companyId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: CreditAdjustmentPayload) =>
      companyApi.applyCreditAdjustment(companyId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.creditStatus(companyId) })
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.creditHistoryRoot(companyId) })
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.detail(companyId) })
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.overviewDetails(companyId) })
      queryClient.invalidateQueries({ queryKey: COMPANY_QUERY_KEYS.lists() })
    },
  })
}

