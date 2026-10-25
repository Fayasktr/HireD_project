import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { STATEMENT_ENDPOINTS } from './Endpoints'
import type {
  Statement,
  StatementLineItem,
  StatementListParams,
  StatementListResponse,
  StatementsSummary,
  GenerateStatementInput,
  SignOffStatementInput,
  VerifyStatementInput,
  PublishStatementInput,
} from '../Types'

export function resetLocalStatements(): void {
  // Retained for test setup compatibility
}

function calculateSummary(statements: Statement[]): StatementsSummary {
  const verifiedOrPublished = statements.filter(
    (s) => s.status === 'VERIFIED' || s.status === 'PUBLISHED'
  )
  const totalBilled = verifiedOrPublished.reduce((acc, s) => acc + s.totalTripAmount, 0)

  return {
    totalBilledAmount: totalBilled,
    pendingVerificationCount: statements.filter((s) => s.status === 'PENDING_VERIFICATION').length,
    verifiedCount: statements.filter((s) => s.status === 'VERIFIED').length,
    publishedCount: statements.filter((s) => s.status === 'PUBLISHED').length,
    draftCount: statements.filter((s) => s.status === 'DRAFT').length,
  }
}

export const statementApi = {
  getStatements: async (params?: StatementListParams): Promise<StatementListResponse> => {
    try {
      const res = await httpClient.get(STATEMENT_ENDPOINTS.STATEMENTS, { params })
      const data = res.data?.data || res.data
      return {
        statements: data?.statements || data?.items || (Array.isArray(data) ? data : []),
        total: Number(data?.total || data?.pagination?.total || 0),
        page: Number(data?.page || data?.pagination?.page || params?.page || 1),
        limit: Number(data?.limit || data?.pagination?.limit || params?.limit || 20),
        totalPages: Number(data?.totalPages || data?.pagination?.totalPages || 1),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getStatementsSummary: async (): Promise<StatementsSummary> => {
    try {
      const res = await httpClient.get(STATEMENT_ENDPOINTS.STATEMENTS, { params: { limit: 1000 } })
      const data = res.data?.data || res.data
      const list: Statement[] = data?.statements || data?.items || (Array.isArray(data) ? data : [])
      return calculateSummary(list)
    } catch (err) {
      throw toApiError(err)
    }
  },

  getStatementById: async (id: string): Promise<Statement> => {
    try {
      const res = await httpClient.get(STATEMENT_ENDPOINTS.BY_ID(id))
      const data = res.data?.data || res.data
      return data as Statement
    } catch (err) {
      throw toApiError(err)
    }
  },

  getStatementLineItems: async (
    id: string,
    params?: { page?: number; limit?: number }
  ): Promise<{ lineItems: StatementLineItem[]; total: number }> => {
    try {
      const res = await httpClient.get(STATEMENT_ENDPOINTS.LINE_ITEMS(id), { params })
      const data = res.data?.data || res.data
      return {
        lineItems: data?.lineItems || data?.items || (Array.isArray(data) ? data : []),
        total: Number(data?.total || data?.pagination?.total || 0),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  generateStatement: async (
    payload: GenerateStatementInput,
    adminAudit?: { id: string; email: string }
  ): Promise<Statement> => {
    void adminAudit
    try {
      const res = await httpClient.post(STATEMENT_ENDPOINTS.GENERATE, payload)
      const data = res.data?.data || res.data
      return data as Statement
    } catch (err) {
      throw toApiError(err)
    }
  },

  signOffStatement: async (
    id: string,
    payload?: SignOffStatementInput
  ): Promise<Statement> => {
    try {
      const res = await httpClient.post(STATEMENT_ENDPOINTS.SIGN_OFF(id), payload)
      const data = res.data?.data || res.data
      return data as Statement
    } catch (err) {
      throw toApiError(err)
    }
  },

  verifyStatement: async (
    id: string,
    payload: VerifyStatementInput,
    adminAudit?: { id: string; email: string }
  ): Promise<Statement> => {
    void adminAudit
    try {
      const res = await httpClient.post(STATEMENT_ENDPOINTS.VERIFY(id), payload)
      const data = res.data?.data || res.data
      return data as Statement
    } catch (err) {
      throw toApiError(err)
    }
  },

  publishStatement: async (
    id: string,
    payload?: PublishStatementInput
  ): Promise<Statement> => {
    try {
      const res = await httpClient.post(STATEMENT_ENDPOINTS.PUBLISH(id), payload)
      const data = res.data?.data || res.data
      return data as Statement
    } catch (err) {
      throw toApiError(err)
    }
  },
}
