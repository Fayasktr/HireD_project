/**
 * Maker-Checker (Dual-Control) Framework Types.
 * Defines governance entities, status lifecycles, and audit records.
 * Strictly enforces Separation of Duty (Maker != Checker).
 */

export type ApprovalRequestType =
  | 'CLIENT_PRICE_CHART'
  | 'COMPANY_CREDIT_LIMIT'
  | 'OUTSOURCED_PAYOUT'
  | 'BACKDATED_TRIP'
  | 'DRIVER_SALARY_CHANGE'
  | 'GENERAL'

export type BackendApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface ApprovalRecord {
  id: string
  requestType: ApprovalRequestType
  targetType: string
  targetId: string
  requestedById: string
  reviewedById: string | null
  status: BackendApprovalStatus
  payloadJson: unknown
  rejectionReason: string | null
  reviewedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface ApprovalsQueryParams {
  page?: number
  limit?: number
  status?: BackendApprovalStatus
  requestType?: ApprovalRequestType
  targetType?: string
}

export interface ApprovalsListResponse {
  items: ApprovalRecord[]
  page: number
  limit: number
  total: number
}

export interface DecideApprovalPayload {
  decision: 'APPROVE' | 'REJECT'
  rejectionReason?: string
}

export interface CreateApprovalPayload {
  requestType: ApprovalRequestType
  targetType: string
  targetId: string
  payloadJson: Record<string, unknown>
}

export type ApprovalStatus =
  | 'DRAFT'
  | 'PENDING_MAKER'
  | 'PENDING_CHECKER'
  | 'APPROVED'
  | 'REJECTED'

export type ApprovalEntityType =
  | 'STATEMENT'
  | 'BACKDATED_TRIP'
  | 'CREDIT_LIMIT_OVERRIDE'
  | 'PRICE_CHART'
  | 'DISCREPANCY_DECISION'
  | 'OUTSOURCED_SHARE'
  | 'SALARY_CHANGE'
  | 'GENERAL'

export interface ApprovalItem {
  id: string
  entityType: ApprovalEntityType
  entityReference: string
  title: string
  description?: string
  status: ApprovalStatus
  region?: string
  makerId: string
  makerName: string
  makerRole: string
  makerNote?: string
  makerSignedAt?: string
  checkerId?: string
  checkerName?: string
  checkerNote?: string
  checkerSignedAt?: string
  createdAt: string
  /** ISO timestamp for 3-hour operational SLA (PRD FR-406) */
  slaDeadline?: string
  /** Formatted financial amount or summary (if applicable) */
  financialAmount?: number
  rawRecord?: ApprovalRecord
}

function mapRequestTypeToEntityType(record: ApprovalRecord): ApprovalEntityType {
  if (record.targetType === 'STATEMENT') {
    return 'STATEMENT'
  }
  switch (record.requestType) {
    case 'COMPANY_CREDIT_LIMIT':
      return 'CREDIT_LIMIT_OVERRIDE'
    case 'CLIENT_PRICE_CHART':
      return 'PRICE_CHART'
    case 'OUTSOURCED_PAYOUT':
      return 'OUTSOURCED_SHARE'
    case 'BACKDATED_TRIP':
      return 'BACKDATED_TRIP'
    case 'DRIVER_SALARY_CHANGE':
      return 'SALARY_CHANGE'
    case 'GENERAL':
    default:
      return 'GENERAL'
  }
}

function formatTitle(record: ApprovalRecord): string {
  const payload = (record.payloadJson && typeof record.payloadJson === 'object' ? record.payloadJson : {}) as Record<string, unknown>

  if (record.targetType === 'STATEMENT') {
    const companyName = payload.companyName ? String(payload.companyName) : ''
    return companyName ? `Statement Verification: ${companyName}` : 'Monthly Statement Verification'
  }

  switch (record.requestType) {
    case 'COMPANY_CREDIT_LIMIT':
      return 'B2B Revolving Credit Increase'
    case 'CLIENT_PRICE_CHART':
      return payload.chartName ? `Client Price Chart: ${payload.chartName}` : 'Client Price Chart Revision'
    case 'OUTSOURCED_PAYOUT':
      return 'Outsourced Partner Payout'
    case 'BACKDATED_TRIP':
      return 'Back-Dated Trip Manual Entry'
    case 'DRIVER_SALARY_CHANGE':
      return 'Driver Salary Change'
    case 'GENERAL':
    default:
      return `${record.requestType.replace(/_/g, ' ')} Request`
  }
}

function formatDescription(record: ApprovalRecord): string {
  const payload = (record.payloadJson && typeof record.payloadJson === 'object' ? record.payloadJson : {}) as Record<string, unknown>

  if (payload.description && typeof payload.description === 'string') {
    return payload.description
  }
  if (payload.reason && typeof payload.reason === 'string') {
    return payload.reason
  }
  if (payload.note && typeof payload.note === 'string') {
    return payload.note
  }

  switch (record.requestType) {
    case 'COMPANY_CREDIT_LIMIT': {
      const limit = payload.creditLimit ?? payload.newCreditLimit ?? payload.amount
      return limit !== undefined && limit !== null
        ? `Requested credit limit: ₹${Number(limit).toLocaleString('en-IN')}`
        : `Credit limit override for ${record.targetType} (${record.targetId})`
    }
    case 'CLIENT_PRICE_CHART':
      return payload.region ? `Region: ${payload.region}` : `Price chart update for ${record.targetType} (${record.targetId})`
    case 'OUTSOURCED_PAYOUT': {
      const amt = payload.payoutAmount ?? payload.amount
      return amt !== undefined && amt !== null
        ? `Payout amount: ₹${Number(amt).toLocaleString('en-IN')}`
        : `Outsourced payout for ${record.targetType} (${record.targetId})`
    }
    case 'BACKDATED_TRIP':
      return `Backdated trip manual entry for target ${record.targetId}`
    case 'DRIVER_SALARY_CHANGE': {
      const sal = payload.newSalary ?? payload.salary
      return sal !== undefined && sal !== null
        ? `Updated salary: ₹${Number(sal).toLocaleString('en-IN')}`
        : `Driver salary revision for ${record.targetId}`
    }
    default:
      if (record.targetType === 'STATEMENT') {
        const month = payload.month ? `Month: ${payload.month}` : 'Monthly statement'
        const trips = payload.tripsCount !== undefined ? ` • ${payload.tripsCount} trips` : ''
        return `${month}${trips}`
      }
      return `Target: ${record.targetType} (${record.targetId})`
  }
}

function extractFinancialAmount(record: ApprovalRecord): number | undefined {
  const payload = (record.payloadJson && typeof record.payloadJson === 'object' ? record.payloadJson : {}) as Record<string, unknown>
  const candidates = [
    payload.creditLimit,
    payload.totalAmount,
    payload.amount,
    payload.payoutAmount,
    payload.tripAmount,
    payload.salary,
    payload.financialAmount,
  ]

  for (const candidate of candidates) {
    if (typeof candidate === 'number' && !Number.isNaN(candidate)) {
      return candidate
    }
    if (typeof candidate === 'string' && candidate.trim() !== '' && !Number.isNaN(Number(candidate))) {
      return Number(candidate)
    }
  }

  return undefined
}

/**
 * Adapter mapper converting a backend ApprovalRecord into human-friendly ApprovalItem
 * compatible with UI components (ApprovalBadge, TwoPersonSignOffModal).
 */
export function mapApprovalRecordToItem(record: ApprovalRecord): ApprovalItem {
  const payload = (record.payloadJson && typeof record.payloadJson === 'object' ? record.payloadJson : {}) as Record<string, unknown>

  let status: ApprovalStatus
  if (record.status === 'PENDING') {
    status = 'PENDING_CHECKER'
  } else if (record.status === 'APPROVED') {
    status = 'APPROVED'
  } else {
    status = 'REJECTED'
  }

  const createdDate = new Date(record.createdAt)
  const slaDeadline = new Date(createdDate.getTime() + 3 * 60 * 60 * 1000).toISOString()

  const makerName =
    (payload.makerName as string) ||
    (payload.requestedByName as string) ||
    (payload.userName as string) ||
    `Staff (${record.requestedById.slice(0, 8)})`

  const makerRole =
    (payload.makerRole as string) ||
    (payload.requestedByRole as string) ||
    'ADMIN'

  const makerNote =
    (payload.makerNote as string) ||
    (payload.note as string) ||
    (payload.reason as string) ||
    undefined

  const region = (payload.region as string) || undefined

  const entityReference =
    record.targetType === 'STATEMENT' && payload.statementNumber
      ? String(payload.statementNumber)
      : `${record.requestType.slice(0, 4)}-${record.targetId.slice(0, 8).toUpperCase()}`

  return {
    id: record.id,
    entityType: mapRequestTypeToEntityType(record),
    entityReference,
    title: formatTitle(record),
    description: formatDescription(record),
    status,
    region,
    makerId: record.requestedById,
    makerName,
    makerRole,
    makerNote,
    makerSignedAt: record.createdAt,
    checkerId: record.reviewedById ?? undefined,
    checkerName: record.reviewedById ? `Admin (${record.reviewedById.slice(0, 8)})` : undefined,
    checkerNote: record.rejectionReason ?? undefined,
    checkerSignedAt: record.reviewedAt ?? undefined,
    createdAt: record.createdAt,
    slaDeadline,
    financialAmount: extractFinancialAmount(record),
    rawRecord: record,
  }
}
