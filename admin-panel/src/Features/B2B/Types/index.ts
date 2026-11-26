export type CompanyStatus = 'ACTIVE' | 'PENDING' | 'SUSPENDED'
export type CommissionConfigStatus = 'ACTIVE' | 'SCHEDULED' | 'SUPERSEDED'

export interface CompanyRegionSummary {
  id: string
  name: string
  code: string
}

export interface SpocContact {
  id?: string
  name: string
  email: string
  phone: string
  role?: 'COMPANY_USER'
  isActive?: boolean
}

export interface CommissionConfig {
  id: string
  companyId: string
  driverSharePct: number
  hiredSharePct: number
  effectiveFrom: string // ISO-8601 string
  status: CommissionConfigStatus
  rationale?: string
  createdAt?: string
}

export interface Company {
  id: string
  name: string
  companyName?: string
  contactPerson?: string
  contactEmail?: string
  contactPhone?: string
  address?: string
  driverSplitPercent?: number
  companySplitPercent?: number
  isActive?: boolean
  isSuspended?: boolean
  mustChangePassword?: boolean
  city?: string
  gstin: string
  billingAddress: string
  status: CompanyStatus
  notes?: string
  createdAt: string
  updatedAt?: string
  spoc: SpocContact
  activeCommissionConfig: CommissionConfig
  commissionHistory?: CommissionConfig[]
  totalOrdersCount?: number
  activeTripsCount?: number
  credit?: CompanyCreditStatus
  regions?: CompanyRegionSummary[]
  regionIds?: string[]
}

export interface CreateCompanyPayload {
  name: string
  billingAddress: string
  spocName: string
  spocEmail: string
  spocPhone: string
  driverSharePct?: number
  hiredSharePct?: number
  notes?: string
  creditLimit?: number
  regionIds?: string[]
  clientPriceChart?: {
    name: string
    effectiveFrom?: string
    bands: Array<{
      minDistanceKm: number
      maxDistanceKm: number | null
      ratePerKm: number
      baseFare: number
    }>
  }
}

export interface UpdateCompanyPayload {
  name?: string
  gstin?: string
  billingAddress?: string
  spocName?: string
  spocEmail?: string
  spocPhone?: string
  notes?: string
  auditReason?: string
  regionIds?: string[]
}

export interface UpdateCompanyStatusPayload {
  status: CompanyStatus
  reason: string
}

export interface ScheduleCommissionPayload {
  driverSharePct: number
  hiredSharePct: number
  effectiveFrom: string
  rationale: string
}

export interface CompanyListParams {
  page?: number
  limit?: number
  search?: string
  status?: CompanyStatus | 'ALL'
  regionId?: string
}

export interface CompanyListResponse {
  items: Company[]
  companies?: Company[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
  summary?: {
    totalCompanies: number
    activeCompanies: number
    pendingCompanies?: number
    suspendedCompanies: number
    avgDriverSplit: number
  }
}

export interface CompanyVehicle {
  name: string
  number: string
}

export interface CompanyPayoutSplit {
  driverPercent: number
  companyPercent: number
}

export interface CompanyDetails {
  id: string
  companyName: string
  contactPerson: string
  contactEmail: string
  contactPhone: string
  address: string
  notes: string | null
  driverSplitPercent: number
  companySplitPercent: number
  isActive: boolean
  isSuspended: boolean
  createdAt: string
  updatedAt?: string
  billingAddress: string
  contactName: string
  contactNumber: string
  payoutSplit: CompanyPayoutSplit
  totalOrders: number
  completedOrders: number
  rejectedOrders: number
  cancelledOrders: number
  totalTripAmount: number
  averageTripAmount: number | null
  vehicles: CompanyVehicle[]
}

export interface CompanyDetailsResponse {
  success: boolean
  statusCode: number
  message: string
  data: {
    company: CompanyDetails
  }
  meta?: {
    timestamp?: string
    requestId?: string
  }
}

export interface ClientPriceChartBand {
  id?: string
  minDistanceKm: number
  maxDistanceKm: number | null
  ratePerKm: number
  baseFare: number
}

export interface ClientPriceChart {
  id: string
  name: string
  companyId?: string | null
  isDefault: boolean
  bands: ClientPriceChartBand[]
  createdAt?: string
  updatedAt?: string
}

export interface UpsertClientPriceChartPayload {
  name: string
  isDefault?: boolean
  bands: Array<{
    minDistanceKm: number
    maxDistanceKm: number | null
    ratePerKm: number
    baseFare: number
  }>
}

export interface CompanyCreditStatus {
  companyId: string
  creditLimit: number
  usedCredit: number
  reservedCredit: number
  availableCredit: number
  isCreditExceeded: boolean
}

export interface UpdateCreditLimitPayload {
  creditLimit: number
}

export interface PriceChartMutationResponse {
  isPendingApproval: boolean
  approvalRequestId?: string
  message: string
  chart?: ClientPriceChart
  record?: unknown
}

export type CreditAdjustmentType = 'PARTIAL_PAYMENT' | 'CREDIT_NOTE' | 'REFUND'

export interface CreditAdjustmentPayload {
  type: CreditAdjustmentType
  amount: number
  reason: string
  referenceId?: string
}

export type CreditLedgerEventType =
  | 'INITIAL_LIMIT'
  | 'LIMIT_UPDATED'
  | 'ORDER_RESERVED'
  | 'RESERVATION_RELEASED'
  | 'TRIP_BILLED'
  | 'PAYMENT_RECEIVED'
  | 'PARTIAL_PAYMENT'
  | 'CREDIT_NOTE'
  | 'REFUND'

export interface CreditLedgerEntry {
  id: string
  companyId: string
  type: CreditLedgerEventType
  amount: number
  previousLimit: number
  newLimit: number
  previousUsed: number
  newUsed: number
  previousReserved: number
  newReserved: number
  referenceId?: string | null
  reason?: string | null
  createdById?: string | null
  createdAt: string
}

export interface CreditHistoryParams {
  page?: number
  limit?: number
  type?: CreditLedgerEventType | 'ALL'
}

export interface CreditHistoryResponse {
  items: CreditLedgerEntry[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

