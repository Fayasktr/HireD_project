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
  requestedByName?: string | null
  requestedByEmail?: string | null
  requestedByRole?: string | null
  reviewedById: string | null
  reviewedByName?: string | null
  reviewedByEmail?: string | null
  reviewedByRole?: string | null
  targetName?: string | null
  targetCode?: string | null
  regionName?: string | null
  status: BackendApprovalStatus
  payloadJson: unknown
  rejectionReason: string | null
  reviewedAt: string | null
  reviewStage?: 'ADMIN_CONFIRMATION' | 'LEAD_HEAD_SIGN_OFF' | null
  confirmedById?: string | null
  confirmedAt?: string | null
  allowedActions?: ('APPROVE' | 'REJECT')[]
  slaDueAt?: string
  slaBreached?: boolean
  slaEscalatedAt?: string | null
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
  targetTypeLabel?: string
  title: string
  description?: string
  status: ApprovalStatus
  region?: string
  makerId: string
  makerName: string
  makerEmail?: string
  makerRole: string
  makerNote?: string
  makerSignedAt?: string
  checkerId?: string
  checkerName?: string
  checkerEmail?: string
  checkerRole?: string
  checkerNote?: string
  checkerSignedAt?: string
  createdAt: string
  /** ISO timestamp for 3-hour operational SLA (PRD FR-406) */
  slaDeadline?: string
  slaBreached?: boolean
  slaEscalatedAt?: string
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

const TARGET_TYPE_LABELS: Record<string, string> = {
  COMPANY: 'Company',
  DRIVER: 'Driver',
  TRIP: 'Trip',
  STATEMENT: 'Statement',
  B2C_PACKAGE: 'B2C Package',
  DRIVER_PAYOUT_CHART: 'Driver Payout Chart',
  CLIENT_PRICE_CHART: 'Client Price Chart',
}

export function formatTargetTypeLabel(targetType: string): string {
  return (
    TARGET_TYPE_LABELS[targetType] ||
    targetType
      .toLowerCase()
      .replace(/_/g, ' ')
      .replace(/\b\w/g, (ch) => ch.toUpperCase())
  )
}

export function formatRoleLabel(role?: string | null): string {
  if (!role) return 'Staff'
  return role
    .toLowerCase()
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
}

function resolveEntityReference(record: ApprovalRecord, payload: Record<string, unknown>): string {
  if (record.targetCode && record.targetName) {
    return `${record.targetCode} · ${record.targetName}`
  }
  if (record.targetName) {
    return record.targetName
  }
  if (record.targetCode) {
    return record.targetCode
  }
  if (record.targetType === 'STATEMENT' && payload.statementNumber) {
    return String(payload.statementNumber)
  }
  if (typeof payload.companyName === 'string' && payload.companyName.trim()) {
    return payload.companyName.trim()
  }
  if (typeof payload.driverName === 'string' && payload.driverName.trim()) {
    return payload.driverName.trim()
  }
  if (typeof payload.name === 'string' && payload.name.trim()) {
    return payload.name.trim()
  }
  if (record.targetId === 'GLOBAL') {
    return 'Global Default'
  }
  if (record.targetId === 'NEW') {
    return `New ${formatTargetTypeLabel(record.targetType)}`
  }
  return formatTargetTypeLabel(record.targetType)
}

function formatTitle(record: ApprovalRecord): string {
  const payload = (record.payloadJson && typeof record.payloadJson === 'object' ? record.payloadJson : {}) as Record<string, unknown>

  if (record.targetType === 'STATEMENT') {
    const companyName = record.targetName || (payload.companyName ? String(payload.companyName) : '')
    return companyName ? `Statement Verification: ${companyName}` : 'Monthly Statement Verification'
  }

  if (record.targetType === 'B2C_PACKAGE') {
    return payload.action === 'CREATE' ? 'New B2C Package' : 'B2C Package Update'
  }

  if (record.targetType === 'DRIVER_PAYOUT_CHART') {
    return payload.name ? `Driver Payout Chart: ${payload.name}` : 'Driver Payout Chart Revision'
  }

  switch (record.requestType) {
    case 'COMPANY_CREDIT_LIMIT':
      return 'B2B Revolving Credit Increase'
    case 'CLIENT_PRICE_CHART': {
      const chartName = payload.chartName || payload.name
      return chartName ? `Client Price Chart: ${chartName}` : 'Client Price Chart Revision'
    }
    case 'OUTSOURCED_PAYOUT':
      return 'Outsourced Partner Payout'
    case 'BACKDATED_TRIP':
      return 'Back-Dated Trip Manual Entry'
    case 'DRIVER_SALARY_CHANGE':
      return 'Driver Salary Change'
    case 'GENERAL':
    default:
      return `${formatTargetTypeLabel(record.targetType)} Request`
  }
}

function formatDescription(record: ApprovalRecord, targetLabel: string): string {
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
        : `Credit limit update for ${targetLabel}`
    }
    case 'CLIENT_PRICE_CHART': {
      const region = record.regionName || (payload.region ? String(payload.region) : '')
      return region ? `Region: ${region}` : `Price chart update for ${targetLabel}`
    }
    case 'OUTSOURCED_PAYOUT': {
      const amt = payload.outsourcedAmount ?? payload.payoutAmount ?? payload.amount
      return amt !== undefined && amt !== null
        ? `Payout amount: ₹${Number(amt).toLocaleString('en-IN')}`
        : `Outsourced payout for ${targetLabel}`
    }
    case 'BACKDATED_TRIP':
      return `Backdated trip manual entry for ${targetLabel}`
    case 'DRIVER_SALARY_CHANGE': {
      const sal = payload.monthlySalary ?? payload.newSalary ?? payload.salary
      if (sal !== undefined && sal !== null) {
        return `Updated salary: ₹${Number(sal).toLocaleString('en-IN')}`
      }
      if (payload.salaryPayoutPercent !== undefined && payload.salaryPayoutPercent !== null) {
        return `Updated payout split: ${Number(payload.salaryPayoutPercent)}%`
      }
      return `Driver salary revision for ${targetLabel}`
    }
    default:
      if (record.targetType === 'STATEMENT') {
        const month = payload.month ? `Month: ${payload.month}` : 'Monthly statement'
        const trips = payload.tripsCount !== undefined ? ` • ${payload.tripsCount} trips` : ''
        return `${month}${trips}`
      }
      if (record.targetType === 'B2C_PACKAGE' && payload.fixedPrice !== undefined) {
        return `Fixed price: ₹${Number(payload.fixedPrice).toLocaleString('en-IN')}`
      }
      return `Update for ${targetLabel}`
  }
}

function extractFinancialAmount(record: ApprovalRecord): number | undefined {
  const payload = (record.payloadJson && typeof record.payloadJson === 'object' ? record.payloadJson : {}) as Record<string, unknown>
  const candidates = [
    payload.creditLimit,
    payload.totalAmount,
    payload.outsourcedAmount,
    payload.amount,
    payload.payoutAmount,
    payload.tripAmount,
    payload.monthlySalary,
    payload.salary,
    payload.fixedPrice,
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

// map backend ApprovalRecord into UI-friendly ApprovalItem without exposing raw UUIDs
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
  const slaDeadline = record.slaDueAt || new Date(createdDate.getTime() + 3 * 60 * 60 * 1000).toISOString()

  const makerName =
    record.requestedByName ||
    (payload.makerName as string) ||
    (payload.requestedByName as string) ||
    (payload.userName as string) ||
    record.requestedByEmail ||
    'Staff Member'

  const makerRole =
    record.requestedByRole ||
    (payload.makerRole as string) ||
    (payload.requestedByRole as string) ||
    'ADMIN'

  const makerNote =
    (payload.makerNote as string) ||
    (payload.note as string) ||
    (payload.reason as string) ||
    undefined

  const region = record.regionName || (payload.region as string) || undefined
  const targetTypeLabel = formatTargetTypeLabel(record.targetType)
  const entityReference = resolveEntityReference(record, payload)
  const checkerName = record.reviewedById
    ? record.reviewedByName || record.reviewedByEmail || 'Reviewer'
    : undefined

  return {
    id: record.id,
    entityType: mapRequestTypeToEntityType(record),
    entityReference,
    targetTypeLabel,
    title: formatTitle(record),
    description: formatDescription(record, entityReference),
    status,
    region,
    makerId: record.requestedById,
    makerName,
    makerEmail: record.requestedByEmail ?? undefined,
    makerRole,
    makerNote,
    makerSignedAt: record.createdAt,
    checkerId: record.reviewedById ?? undefined,
    checkerName,
    checkerEmail: record.reviewedByEmail ?? undefined,
    checkerRole: record.reviewedByRole ?? undefined,
    checkerNote: record.rejectionReason ?? undefined,
    checkerSignedAt: record.reviewedAt ?? undefined,
    createdAt: record.createdAt,
    slaDeadline,
    slaBreached: record.slaBreached,
    slaEscalatedAt: record.slaEscalatedAt ?? undefined,
    financialAmount: extractFinancialAmount(record),
    rawRecord: record,
  }
}
