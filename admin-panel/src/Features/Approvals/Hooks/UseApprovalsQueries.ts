import { TRIP_QUERY_KEYS } from '@/Features/Trips/Hooks/UseTripQueries'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { approvalsApi } from '../Api/ApprovalsApi'
import { statementKeys } from '@/Features/Invoices/Hooks/UseStatementQueries'
import { toast, extractErrorMessage } from '@/Store/UseToastStore'
import type {
  ApprovalsQueryParams,
  CreateApprovalPayload,
  DecideApprovalPayload,
} from '../Types'

export const APPROVAL_QUERY_KEYS = {
  all: ['approvals'] as const,
  list: (params?: ApprovalsQueryParams) => ['approvals', 'list', params] as const,
  count: () => ['approvals', 'pending-count'] as const,
  detail: (id: string) => ['approvals', 'detail', id] as const,
}

export function usePendingApprovalsCount(options?: { enabled?: boolean }) {
  const query = useQuery({
    queryKey: APPROVAL_QUERY_KEYS.count(),
    queryFn: () => approvalsApi.listApprovals({ status: 'PENDING', limit: 1 }),
    refetchInterval: 30000,
    enabled: options?.enabled ?? true,
  })

  return {
    ...query,
    count: query.data?.total ?? 0,
  }
}

export function useApprovals(
  params?: ApprovalsQueryParams,
  options?: { enabled?: boolean }
) {
  return useQuery({
    queryKey: APPROVAL_QUERY_KEYS.list(params),
    queryFn: () => approvalsApi.listApprovals(params),
    enabled: options?.enabled ?? true,
    refetchInterval: 30000,
  })
}

export function useApprovalDetail(id: string) {
  return useQuery({
    queryKey: APPROVAL_QUERY_KEYS.detail(id),
    queryFn: () => approvalsApi.getApprovalById(id),
    enabled: Boolean(id),
  })
}

export function useCreateApprovalMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (payload: CreateApprovalPayload) => {
      try {
        return await approvalsApi.createApproval(payload)
      } catch (err: unknown) {
        const message = extractErrorMessage(err)
        throw new Error(message, { cause: err })
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: APPROVAL_QUERY_KEYS.all })
      toast.success('Approval request submitted successfully.')
    },
    onError: (err: unknown) => {
      const message = extractErrorMessage(err)
      toast.error(message)
    },
  })
}

export function useDecideApprovalMutation() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async ({ id, payload }: { id: string; payload: DecideApprovalPayload }) => {
      try {
        return await approvalsApi.decideApproval(id, payload)
      } catch (err: unknown) {
        const message = extractErrorMessage(err)
        throw new Error(message, { cause: err })
      }
    },
    onSuccess: (approval, variables) => {
      queryClient.invalidateQueries({ queryKey: APPROVAL_QUERY_KEYS.all })
      if (approval.requestType === 'OUTSOURCED_PAYOUT') {
        queryClient.invalidateQueries({ queryKey: TRIP_QUERY_KEYS.detail(approval.targetId) })
      }
      if (approval.targetType === 'STATEMENT') {
        queryClient.invalidateQueries({ queryKey: statementKeys.all })
      }
      toast.success(
        variables.payload.decision === 'REJECT'
          ? 'Request rejected successfully.'
          : approval.status === 'PENDING' && approval.reviewStage === 'LEAD_HEAD_SIGN_OFF'
            ? 'Admin confirmation recorded. Awaiting Lead/Head sign-off.'
            : 'Approval decision recorded successfully.'
      )
    },
    onError: (err: unknown) => {
      const message = extractErrorMessage(err)
      toast.error(message)
    },
  })
}
