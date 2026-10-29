import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { statementApi } from '../Api/StatementApi'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import type {
  StatementListParams,
  GenerateStatementInput,
  SignOffStatementInput,
  VerifyStatementInput,
  PublishStatementInput,
  SettleBankPaymentInput,
} from '../Types'

export const statementKeys = {
  all: ['statements'] as const,
  lists: () => [...statementKeys.all, 'list'] as const,
  list: (params?: StatementListParams) => [...statementKeys.lists(), params] as const,
  summary: () => [...statementKeys.all, 'summary'] as const,
  details: () => [...statementKeys.all, 'detail'] as const,
  detail: (id: string) => [...statementKeys.details(), id] as const,
  lineItems: (id: string, page?: number, limit?: number) =>
    [...statementKeys.detail(id), 'lineItems', { page, limit }] as const,
}

export function useStatements(params?: StatementListParams) {
  return useQuery({
    queryKey: statementKeys.list(params),
    queryFn: () => statementApi.getStatements(params),
  })
}

export function useStatementsSummary() {
  return useQuery({
    queryKey: statementKeys.summary(),
    queryFn: () => statementApi.getStatementsSummary(),
  })
}

export function useStatement(id: string | null | undefined) {
  return useQuery({
    queryKey: statementKeys.detail(id || ''),
    queryFn: () => statementApi.getStatementById(id!),
    enabled: Boolean(id),
  })
}

export function useStatementLineItems(id: string | null | undefined, page = 1, limit = 10) {
  return useQuery({
    queryKey: statementKeys.lineItems(id || '', page, limit),
    queryFn: () => statementApi.getStatementLineItems(id!, { page, limit }),
    enabled: Boolean(id),
  })
}

export function useGenerateStatement() {
  const queryClient = useQueryClient()
  const admin = useAuthStore((state) => state.admin)

  return useMutation({
    mutationFn: (payload: GenerateStatementInput) =>
      statementApi.generateStatement(payload, admin ? { id: admin.id, email: admin.email } : undefined),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: statementKeys.all })
    },
  })
}

export function useSignOffStatement() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload?: SignOffStatementInput }) =>
      statementApi.signOffStatement(id, payload),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: statementKeys.all })
      queryClient.invalidateQueries({ queryKey: statementKeys.detail(id) })
    },
  })
}

export function useVerifyStatement() {
  const queryClient = useQueryClient()
  const admin = useAuthStore((state) => state.admin)

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: VerifyStatementInput }) =>
      statementApi.verifyStatement(id, payload, admin ? { id: admin.id, email: admin.email } : undefined),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: statementKeys.all })
      queryClient.invalidateQueries({ queryKey: statementKeys.detail(id) })
    },
  })
}

export function usePublishStatement() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload?: PublishStatementInput }) =>
      statementApi.publishStatement(id, payload),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: statementKeys.all })
      queryClient.invalidateQueries({ queryKey: statementKeys.detail(id) })
    },
  })
}

export function useSettleBankPayment() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: SettleBankPaymentInput }) =>
      statementApi.settleBankPayment(id, payload),
    onSuccess: (_data, { id }) => {
      queryClient.invalidateQueries({ queryKey: statementKeys.all })
      queryClient.invalidateQueries({ queryKey: statementKeys.detail(id) })
    },
  })
}
