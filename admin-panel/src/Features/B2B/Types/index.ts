export type CompanyStatus = 'ACTIVE' | 'SUSPENDED'
export type CommissionConfigStatus = 'ACTIVE' | 'SCHEDULED' | 'SUPERSEDED'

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
}

export interface CreateCompanyPayload {
  name: string
  billingAddress: string
  spocName: string
  spocEmail: string
  spocPhone: string
  driverSharePct: number
  hiredSharePct: number
  notes?: string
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

