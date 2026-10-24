import axios from 'axios'
import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { STATEMENT_ENDPOINTS } from './Endpoints'
import { REFERENCE_STATEMENTS } from './ReferenceStatements'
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

let localStatements: Statement[] = [...REFERENCE_STATEMENTS]

export function resetLocalStatements(): void {
  localStatements = JSON.parse(JSON.stringify(REFERENCE_STATEMENTS))
}

function isOfflineOr404(err: unknown): boolean {
  if (axios.isAxiosError(err)) {
    const s = err.response?.status
    return s === 404 || s === 502 || s === 503 || err.code === 'ERR_NETWORK' || !err.response
  }
  const status =
    (err as { status?: number; statusCode?: number })?.status ||
    (err as { status?: number; statusCode?: number })?.statusCode
  return status === 404 || status === 502 || status === 503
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

function queryLocalStatements(params?: StatementListParams): StatementListResponse {
  const page = params?.page || 1
  const limit = params?.limit || 20
  const search = (params?.search || '').toLowerCase().trim()
  const status = params?.status
  const companyId = params?.companyId
  const month = params?.month

  let filtered = [...localStatements]

  if (status && status !== 'ALL') {
    filtered = filtered.filter((s) => s.status === status)
  }

  if (companyId) {
    filtered = filtered.filter((s) => s.companyId === companyId)
  }

  if (month) {
    filtered = filtered.filter((s) => s.month === month)
  }

  if (search) {
    filtered = filtered.filter(
      (s) =>
        s.statementNumber.toLowerCase().includes(search) ||
        s.companyName.toLowerCase().includes(search) ||
        (s.notes && s.notes.toLowerCase().includes(search))
    )
  }

  const total = filtered.length
  const totalPages = Math.ceil(total / limit) || 1
  const start = (page - 1) * limit
  const paginated = filtered.slice(start, start + limit)

  return {
    statements: paginated,
    total,
    page,
    limit,
    totalPages,
  }
}

export const statementApi = {
  getStatements: async (params?: StatementListParams): Promise<StatementListResponse> => {
    try {
      const res = await httpClient.get(STATEMENT_ENDPOINTS.STATEMENTS, { params })
      const data = res.data?.data || res.data
      return {
        statements: data?.statements || [],
        total: Number(data?.total || 0),
        page: Number(data?.page || 1),
        limit: Number(data?.limit || 20),
        totalPages: Number(data?.totalPages || 1),
      }
    } catch (err) {
      if (isOfflineOr404(err)) {
        return queryLocalStatements(params)
      }
      throw toApiError(err)
    }
  },

  getStatementsSummary: async (): Promise<StatementsSummary> => {
    try {
      const res = await httpClient.get(STATEMENT_ENDPOINTS.STATEMENTS, { params: { limit: 1000 } })
      const data = res.data?.data || res.data
      const list: Statement[] = data?.statements || []
      return calculateSummary(list)
    } catch (err) {
      if (isOfflineOr404(err)) {
        return calculateSummary(localStatements)
      }
      throw toApiError(err)
    }
  },

  getStatementById: async (id: string): Promise<Statement> => {
    try {
      const res = await httpClient.get(STATEMENT_ENDPOINTS.BY_ID(id))
      const data = res.data?.data || res.data
      return data as Statement
    } catch (err) {
      if (isOfflineOr404(err)) {
        const found = localStatements.find((s) => s.id === id)
        if (!found) {
          throw new Error('Statement not found', { cause: err })
        }
        return found
      }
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
        lineItems: data?.lineItems || [],
        total: Number(data?.total || 0),
      }
    } catch (err) {
      if (isOfflineOr404(err)) {
        const stmt = localStatements.find((s) => s.id === id)
        const lineItems = stmt?.lineItems || []
        return {
          lineItems,
          total: lineItems.length,
        }
      }
      throw toApiError(err)
    }
  },

  generateStatement: async (
    payload: GenerateStatementInput,
    currentAdmin?: { id: string; email: string }
  ): Promise<Statement> => {
    try {
      const res = await httpClient.post(STATEMENT_ENDPOINTS.GENERATE, payload)
      const data = res.data?.data || res.data
      const created = data as Statement
      localStatements = [created, ...localStatements]
      return created
    } catch (err) {
      if (isOfflineOr404(err)) {
        // Enforce uniqueness constraint (companyId + month)
        const duplicate = localStatements.find(
          (s) => s.companyId === payload.companyId && s.month === payload.month
        )
        if (duplicate) {
          throw new Error(`Statement draft already exists for this company and month (${payload.month}).`, { cause: err })
        }

        const cleanMonth = payload.month.replace('-', '')
        const shortRand = Math.random().toString(36).substring(2, 6).toUpperCase()
        const newStatement: Statement = {
          id: `stmt-${Date.now()}`,
          statementNumber: `STMT-${cleanMonth}-${shortRand}`,
          companyId: payload.companyId,
          companyName: payload.companyId.includes('delta')
            ? 'Delta Freight Logistics'
            : payload.companyId.includes('venkitesh')
              ? 'Venkitesh Logistics'
              : 'Corporate Partner Ltd',
          companyContactPerson: 'Accounts Department',
          companyContactEmail: 'billing@corporatepartner.com',
          companyContactPhone: '+919900000000',
          month: payload.month,
          status: 'DRAFT',
          totalTripAmount: 32000,
          totalDriverShare: 24000,
          totalCompanyShare: 8000,
          tripsCount: 4,
          creatorAdminId: currentAdmin?.id || 'adm_current',
          creatorAdminEmail: currentAdmin?.email || 'admin@hired.com',
          verifierAdminId: null,
          verifierAdminEmail: null,
          firstVerifiedAt: null,
          secondVerifiedAt: null,
          publishedAt: null,
          notes: payload.notes || null,
          lineItems: [
            {
              id: `li-${Date.now()}-1`,
              statementId: `stmt-${Date.now()}`,
              tripId: 'trp-gen-01',
              tripCode: `TRP-${cleanMonth}-001`,
              driverId: 'drv-001',
              driverName: 'Rajesh Kumar',
              driverCode: 'DRV-0042',
              tripAmount: 12000,
              driverSplitPercent: 75,
              companySplitPercent: 25,
              driverShare: 9000,
              companyShare: 3000,
              completedAt: `${payload.month}-10T18:00:00.000Z`,
              createdAt: `${payload.month}-10T10:00:00.000Z`,
            },
            {
              id: `li-${Date.now()}-2`,
              statementId: `stmt-${Date.now()}`,
              tripId: 'trp-gen-02',
              tripCode: `TRP-${cleanMonth}-002`,
              driverId: 'drv-002',
              driverName: 'Suresh Babu',
              driverCode: 'DRV-0088',
              tripAmount: 20000,
              driverSplitPercent: 75,
              companySplitPercent: 25,
              driverShare: 15000,
              companyShare: 5000,
              completedAt: `${payload.month}-15T21:00:00.000Z`,
              createdAt: `${payload.month}-15T12:00:00.000Z`,
            },
          ],
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }

        localStatements = [newStatement, ...localStatements]
        return newStatement
      }
      throw toApiError(err)
    }
  },

  signOffStatement: async (
    id: string,
    payload: SignOffStatementInput = {}
  ): Promise<{ id: string; status: Statement['status']; firstVerifiedAt: string }> => {
    try {
      const res = await httpClient.post(STATEMENT_ENDPOINTS.SIGN_OFF(id), payload)
      const data = res.data?.data || res.data
      localStatements = localStatements.map((s) =>
        s.id === id
          ? {
              ...s,
              status: 'PENDING_VERIFICATION',
              firstVerifiedAt: data?.firstVerifiedAt || new Date().toISOString(),
              notes: payload.notes || s.notes,
              updatedAt: new Date().toISOString(),
            }
          : s
      )
      return {
        id,
        status: 'PENDING_VERIFICATION',
        firstVerifiedAt: data?.firstVerifiedAt || new Date().toISOString(),
      }
    } catch (err) {
      if (isOfflineOr404(err)) {
        const stmt = localStatements.find((s) => s.id === id)
        if (!stmt) throw new Error('Statement not found', { cause: err })
        if (stmt.status !== 'DRAFT') {
          throw new Error('Only DRAFT statements can be signed off.', { cause: err })
        }

        const now = new Date().toISOString()
        localStatements = localStatements.map((s) =>
          s.id === id
            ? {
                ...s,
                status: 'PENDING_VERIFICATION',
                firstVerifiedAt: now,
                notes: payload.notes || s.notes,
                updatedAt: now,
              }
            : s
        )
        return { id, status: 'PENDING_VERIFICATION', firstVerifiedAt: now }
      }
      throw toApiError(err)
    }
  },

  verifyStatement: async (
    id: string,
    payload: VerifyStatementInput,
    currentAdmin?: { id: string; email: string }
  ): Promise<{ id: string; status: Statement['status'] }> => {
    try {
      await httpClient.post(STATEMENT_ENDPOINTS.VERIFY(id), payload)
      const targetStatus = payload.action === 'APPROVE' ? 'VERIFIED' : 'DRAFT'
      localStatements = localStatements.map((s) =>
        s.id === id
          ? {
              ...s,
              status: targetStatus,
              verifierAdminId: payload.action === 'APPROVE' ? currentAdmin?.id || 'adm_verifier' : null,
              verifierAdminEmail: payload.action === 'APPROVE' ? currentAdmin?.email || 'verifier@hired.com' : null,
              secondVerifiedAt: payload.action === 'APPROVE' ? new Date().toISOString() : null,
              firstVerifiedAt: payload.action === 'APPROVE' ? s.firstVerifiedAt : null,
              rejectionReason: payload.action === 'REJECT' ? payload.notes || 'Verification rejected by auditor' : null,
              updatedAt: new Date().toISOString(),
            }
          : s
      )
      return { id, status: targetStatus }
    } catch (err) {
      if (isOfflineOr404(err)) {
        const stmt = localStatements.find((s) => s.id === id)
        if (!stmt) throw new Error('Statement not found', { cause: err })
        if (stmt.status !== 'PENDING_VERIFICATION') {
          throw new Error('Only statements pending verification can be audited.', { cause: err })
        }

        // Dual-admin invariant check: creator cannot verify own statement
        if (currentAdmin && stmt.creatorAdminId && currentAdmin.id === stmt.creatorAdminId) {
          throw new Error('Dual-admin governance violation: Creator cannot verify own statement. Two-person rule enforced.', { cause: err })
        }

        const now = new Date().toISOString()
        const targetStatus = payload.action === 'APPROVE' ? 'VERIFIED' : 'DRAFT'

        localStatements = localStatements.map((s) =>
          s.id === id
            ? {
                ...s,
                status: targetStatus,
                verifierAdminId: payload.action === 'APPROVE' ? currentAdmin?.id || 'adm_verifier' : null,
                verifierAdminEmail: payload.action === 'APPROVE' ? currentAdmin?.email || 'verifier@hired.com' : null,
                secondVerifiedAt: payload.action === 'APPROVE' ? now : null,
                firstVerifiedAt: payload.action === 'APPROVE' ? s.firstVerifiedAt : null,
                rejectionReason: payload.action === 'REJECT' ? payload.notes || 'Rejected by second verifier' : null,
                updatedAt: now,
              }
            : s
        )
        return { id, status: targetStatus }
      }
      throw toApiError(err)
    }
  },

  publishStatement: async (
    id: string,
    payload: PublishStatementInput = {}
  ): Promise<{ id: string; status: Statement['status']; publishedAt: string }> => {
    try {
      const res = await httpClient.post(STATEMENT_ENDPOINTS.PUBLISH(id), payload)
      const data = res.data?.data || res.data
      const publishedAt = data?.publishedAt || new Date().toISOString()
      localStatements = localStatements.map((s) =>
        s.id === id
          ? {
              ...s,
              status: 'PUBLISHED',
              publishedAt,
              updatedAt: new Date().toISOString(),
            }
          : s
      )
      return { id, status: 'PUBLISHED', publishedAt }
    } catch (err) {
      if (isOfflineOr404(err)) {
        const stmt = localStatements.find((s) => s.id === id)
        if (!stmt) throw new Error('Statement not found', { cause: err })
        if (stmt.status !== 'VERIFIED') {
          throw new Error('Only VERIFIED statements can be published to partner portal.', { cause: err })
        }

        const now = new Date().toISOString()
        localStatements = localStatements.map((s) =>
          s.id === id
            ? {
                ...s,
                status: 'PUBLISHED',
                publishedAt: now,
                updatedAt: now,
              }
            : s
        )
        return { id, status: 'PUBLISHED', publishedAt: now }
      }
      throw toApiError(err)
    }
  },
}
