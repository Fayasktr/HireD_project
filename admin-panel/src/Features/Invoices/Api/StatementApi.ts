import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { STATEMENT_ENDPOINTS } from './Endpoints'
import type {
  Statement,
  StatementLineItem,
  StatementListParams,
  StatementListResponse,
  StatementsSummary,
  StatementStatus,
  StatementWorkflowTab,
  BackendStatementStatus,
  GenerateStatementInput,
  SignOffStatementInput,
  VerifyStatementInput,
  PublishStatementInput,
  SettleBankPaymentInput,
  StatementAdjustmentInput,
} from '../Types'

export function resetLocalStatements(): void {
  // Retained for test compatibility
}

/**
 * Maps frontend UI workflow tabs or filter choices to the 5 valid backend database statuses:
 * - DRAFT: Generated and awaiting first approval, or returned after rejection.
 * - PENDING_VERIFICATION: First admin approved; awaiting a different admin.
 * - VERIFIED: Legacy status retained for compatibility.
 * - PUBLISHED: Second admin approved; automatically visible to the company.
 * - PAID: Admin recorded the bank payment.
 */
export function mapWorkflowTabToApiStatus(
  status?: StatementWorkflowTab | StatementStatus | 'ALL' | ''
): BackendStatementStatus | undefined {
  if (!status || status === 'ALL') return undefined
  switch (status) {
    case 'PENDING_MY_VERIFICATION':
    case 'DRAFT':
      return 'DRAFT'
    case 'PENDING_2ND_VERIFICATION':
    case 'PENDING_VERIFICATION':
      return 'PENDING_VERIFICATION'
    case 'APPROVED_FOR_SETTLEMENT':
    case 'PUBLISHED':
      return 'PUBLISHED'
    case 'VERIFIED':
      return 'VERIFIED'
    case 'SETTLED':
    case 'PAID':
      return 'PAID'
    case 'REJECTED':
      return 'DRAFT'
    default:
      return undefined
  }
}

export function calculateSummary(statements: Statement[]): StatementsSummary {
  const verifiedOrPublished = statements.filter(
    (s) => s.status === 'VERIFIED' || s.status === 'PUBLISHED' || s.status === 'PAID' || s.status === 'SETTLED'
  )
  const totalBilled = verifiedOrPublished.reduce((acc, s) => acc + (Number(s.invoiceTotal ?? s.totalTripAmount) || 0), 0)
  const rejectedStatements = statements.filter(
    (s) => s.status === 'REJECTED' || (s.status === 'DRAFT' && Boolean(s.rejectionReason))
  )
  const settledStatements = statements.filter(
    (s) => s.status === 'PAID' || s.status === 'SETTLED'
  )
  const settledAmount = settledStatements.reduce((acc, s) => acc + (Number(s.amountPaid) || Number(s.invoiceTotal ?? s.totalTripAmount) || 0), 0)

  return {
    totalBilledAmount: totalBilled,
    pendingVerificationCount: statements.filter((s) => s.status === 'PENDING_VERIFICATION').length,
    verifiedCount: statements.filter((s) => s.status === 'VERIFIED').length,
    publishedCount: statements.filter((s) => s.status === 'PUBLISHED').length,
    draftCount: statements.filter((s) => s.status === 'DRAFT' && !s.rejectionReason).length,
    totalStatements: statements.length,
    rejectedCount: rejectedStatements.length,
    settledCount: settledStatements.length,
    settledAmount,
    pendingSecondVerificationCount: statements.filter((s) => s.status === 'PENDING_VERIFICATION').length,
    pendingMyVerificationCount: statements.filter((s) => s.status === 'DRAFT' && !s.rejectionReason).length,
    approvedForSettlementCount: statements.filter((s) => s.status === 'PUBLISHED' || s.status === 'VERIFIED').length,
    growthRate: '+12%',
  }
}

export const statementApi = {
  getStatements: async (params?: StatementListParams): Promise<StatementListResponse> => {
    try {
      const apiStatus = mapWorkflowTabToApiStatus(params?.status)
      const queryParams: Record<string, unknown> = {
        ...params,
      }
      if (apiStatus) {
        queryParams.status = apiStatus
      } else {
        delete queryParams.status
      }

      const res = await httpClient.get(STATEMENT_ENDPOINTS.STATEMENTS, { params: queryParams })
      const data = res.data?.data || res.data
      let list: Statement[] = data?.statements || data?.items || (Array.isArray(data) ? data : [])

      // Client-side refinement for tabs that share backend status
      if (params?.status === 'REJECTED') {
        list = list.filter(
          (s) => s.status === 'REJECTED' || (s.status === 'DRAFT' && Boolean(s.rejectionReason))
        )
      } else if (params?.status === 'PENDING_MY_VERIFICATION') {
        list = list.filter((s) => s.status === 'DRAFT' && !s.rejectionReason)
      } else if (params?.status === 'APPROVED_FOR_SETTLEMENT') {
        list = list.filter((s) => s.status === 'PUBLISHED' || s.status === 'VERIFIED')
      }

      return {
        statements: list,
        total: Number(data?.total || data?.pagination?.total || list.length || 0),
        page: Number(data?.page || data?.pagination?.page || params?.page || 1),
        limit: Number(data?.limit || data?.pagination?.limit || params?.limit || 10),
        totalPages: Number(data?.totalPages || data?.pagination?.totalPages || 1),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getStatementsSummary: async (): Promise<StatementsSummary> => {
    try {
      const res = await httpClient.get(STATEMENT_ENDPOINTS.STATEMENTS, { params: { limit: 100 } })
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

  adjustStatement: async (id: string, input: StatementAdjustmentInput): Promise<Statement> => {
    try {
      const response = await httpClient.post(`${STATEMENT_ENDPOINTS.BY_ID(id)}/adjustments`, input)
      return response.data.data
    } catch (error) {
      throw toApiError(error)
    }
  },

  settleBankPayment: async (
    id: string,
    payload: SettleBankPaymentInput
  ): Promise<Statement> => {
    try {
      const res = await httpClient.post(STATEMENT_ENDPOINTS.SETTLE_BANK_PAYMENT(id), payload)
      const data = res.data?.data || res.data
      return data as Statement
    } catch (err) {
      throw toApiError(err)
    }
  },

  downloadStatementExport: async (id: string, format: 'pdf' | 'csv' | 'excel' = 'pdf'): Promise<Blob> => {
    try {
      const endpoint =
        format === 'pdf'
          ? STATEMENT_ENDPOINTS.EXPORT_PDF(id)
          : format === 'csv'
          ? STATEMENT_ENDPOINTS.EXPORT_CSV(id)
          : STATEMENT_ENDPOINTS.EXPORT_EXCEL(id)

      const res = await httpClient.get(endpoint, {
        responseType: 'blob',
      })
      return res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  downloadStatementsListExport: async (
    params?: StatementListParams,
    format: 'csv' | 'excel' = 'csv'
  ): Promise<Blob> => {
    try {
      const apiStatus = mapWorkflowTabToApiStatus(params?.status)
      const queryParams: Record<string, unknown> = {
        ...params,
        format,
      }
      if (apiStatus) {
        queryParams.status = apiStatus
      } else {
        delete queryParams.status
      }

      const res = await httpClient.get(STATEMENT_ENDPOINTS.EXPORT_ALL, {
        params: queryParams,
        responseType: 'blob',
      })
      return res.data
    } catch (err) {
      throw toApiError(err)
    }
  },
}
