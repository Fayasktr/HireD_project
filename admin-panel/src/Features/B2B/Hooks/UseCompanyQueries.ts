import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { companyApi } from '@/Features/B2B/Api/CompanyApi'
import type {
  CompanyListParams,
  CreateCompanyPayload,
  UpdateCompanyPayload,
  UpdateCompanyStatusPayload,
  ScheduleCommissionPayload,
} from '@/Features/B2B/Types'

export const COMPANY_QUERY_KEYS = {
  all: ['companies'] as const,
  lists: () => [...COMPANY_QUERY_KEYS.all, 'list'] as const,
  list: (params?: CompanyListParams) => [...COMPANY_QUERY_KEYS.lists(), params] as const,
  details: () => [...COMPANY_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: string) => [...COMPANY_QUERY_KEYS.details(), id] as const,
  overviewDetails: (id: string) => [...COMPANY_QUERY_KEYS.all, 'overview-details', id] as const,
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
