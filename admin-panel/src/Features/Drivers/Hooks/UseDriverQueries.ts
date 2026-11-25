import { useMemo } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { driverApi } from '../Api/DriverApi'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'
import type {
  DriverListParams,
  RejectDocumentInput,
  SuspendDriverInput,
  BatchReviewSubmitInput,
  ReviewDriverBankInput,
  ReviewLeaveRequestInput,
  SetFirstWeekAvailabilityInput,
} from '../Types'

export const DRIVER_QUERY_KEYS = {
  all: ['drivers'] as const,
  roster: (params?: DriverListParams) => [...DRIVER_QUERY_KEYS.all, 'roster', params] as const,
  onboarding: (params?: DriverListParams) => [...DRIVER_QUERY_KEYS.all, 'onboarding', params] as const,
  detail: (id: string) => [...DRIVER_QUERY_KEYS.all, 'detail', id] as const,
}

export function useDrivers(params?: DriverListParams, options?: { enabled?: boolean }) {
  const { regionQueryParam } = useActiveRegions()

  const effectiveParams = useMemo(() => ({
    ...params,
    regions: params?.regions || (regionQueryParam ? regionQueryParam : undefined),
  }), [params, regionQueryParam])

  return useQuery({
    queryKey: DRIVER_QUERY_KEYS.roster(effectiveParams),
    queryFn: () => driverApi.getDrivers(effectiveParams),
    enabled: options?.enabled ?? true,
  })
}

export function useOnboardingApplications(params?: DriverListParams) {
  return useQuery({
    queryKey: DRIVER_QUERY_KEYS.onboarding(params),
    queryFn: () => driverApi.getOnboardingApplications(params),
  })
}

export function useDriverDetail(id: string) {
  return useQuery({
    queryKey: DRIVER_QUERY_KEYS.detail(id),
    queryFn: () => driverApi.getDriverById(id),
    enabled: Boolean(id),
  })
}

export function useUpdateDriverProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      driverId,
      payload,
    }: {
      driverId: string
      payload: {
        driverType: string
        monthlySalary?: number | string | null
        salaryPayoutPercent?: number | string
      }
    }) => driverApi.updateDriverProfile(driverId, payload),
    onSuccess: (updatedDriver, { driverId }) => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.all })
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.detail(driverId) })
      if (updatedDriver?.id) {
        queryClient.setQueryData(DRIVER_QUERY_KEYS.detail(updatedDriver.id), updatedDriver)
      }
    },
  })
}

export function useApproveDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      driverId,
      documentType,
      side,
    }: {
      driverId: string
      documentType: string
      side: string
    }) => driverApi.approveDocument(driverId, documentType, side),
    onSuccess: (updatedDriver) => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.all })
      queryClient.setQueryData(DRIVER_QUERY_KEYS.detail(updatedDriver.id), updatedDriver)
    },
  })
}

export function useRejectDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: RejectDocumentInput) => driverApi.rejectDocument(payload),
    onSuccess: (updatedDriver) => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.all })
      queryClient.setQueryData(DRIVER_QUERY_KEYS.detail(updatedDriver.id), updatedDriver)
    },
  })
}

export function useActivateDriver() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (driverId: string) => driverApi.activateDriver(driverId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.all })
    },
  })
}

export function useSuspendDriver() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ driverId, payload }: { driverId: string; payload: SuspendDriverInput }) =>
      driverApi.suspendDriver(driverId, payload),
    onSuccess: (updatedDriver) => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.all })
      queryClient.setQueryData(DRIVER_QUERY_KEYS.detail(updatedDriver.id), updatedDriver)
    },
  })
}

export function useReactivateDriver() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (driverId: string) => driverApi.reactivateDriver(driverId),
    onSuccess: (updatedDriver) => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.all })
      queryClient.setQueryData(DRIVER_QUERY_KEYS.detail(updatedDriver.id), updatedDriver)
    },
  })
}

export function useOnboardingDocuments(driverId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...DRIVER_QUERY_KEYS.all, 'onboarding-documents', driverId] as const,
    queryFn: () => driverApi.getOnboardingDocuments(driverId),
    enabled: Boolean(driverId) && (options?.enabled ?? true),
  })
}

export function useDriverBankDetails(driverId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...DRIVER_QUERY_KEYS.all, 'bank', driverId] as const,
    queryFn: () => driverApi.getDriverBankDetails(driverId),
    enabled: Boolean(driverId) && (options?.enabled ?? true),
  })
}

export function useReviewDriverBank() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      driverId,
      payload,
    }: {
      driverId: string
      payload: ReviewDriverBankInput
    }) => driverApi.reviewDriverBank(driverId, payload),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.all })
      queryClient.invalidateQueries({
        queryKey: [...DRIVER_QUERY_KEYS.all, 'bank', variables.driverId],
      })
      queryClient.invalidateQueries({
        queryKey: [...DRIVER_QUERY_KEYS.all, 'onboarding-documents', variables.driverId],
      })
    },
  })
}

export function useSubmitBatchReview() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: BatchReviewSubmitInput) => driverApi.submitBatchReview(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.all })
    },
  })
}

export function useReviewOnboardingBankDocument() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      driverId,
      status,
      rejectionReason,
    }: {
      driverId: string
      status: 'APPROVED' | 'REJECTED'
      rejectionReason?: string | null
    }) =>
      driverApi.reviewOnboardingBankDocument(driverId, {
        status,
        rejectionReason: rejectionReason ?? null,
      }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.all })
      queryClient.invalidateQueries({
        queryKey: [...DRIVER_QUERY_KEYS.all, 'onboarding-documents', variables.driverId],
      })
      queryClient.invalidateQueries({
        queryKey: [...DRIVER_QUERY_KEYS.all, 'bank', variables.driverId],
      })
    },
  })
}

export function useDriverAvailability(driverId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: [...DRIVER_QUERY_KEYS.all, 'availability', driverId] as const,
    queryFn: () => driverApi.getDriverAvailability(driverId),
    enabled: Boolean(driverId) && (options?.enabled ?? true),
  })
}

export function useLeaveRequests(
  params?: { page?: number; limit?: number; regionId?: string },
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: [...DRIVER_QUERY_KEYS.all, 'leave-requests', params] as const,
    queryFn: () => driverApi.getLeaveRequests(params),
    enabled: options?.enabled ?? true,
    refetchInterval: 30000,
  })
}

export function useReviewLeaveRequest() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ id, input }: { id: string; input: ReviewLeaveRequestInput }) =>
      driverApi.reviewLeaveRequest(id, input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...DRIVER_QUERY_KEYS.all, 'leave-requests'] })
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.all })
    },
  })
}

export function useSetFirstWeekAvailability() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: SetFirstWeekAvailabilityInput) => driverApi.setFirstWeekAvailability(input),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: DRIVER_QUERY_KEYS.all })
    },
  })
}
