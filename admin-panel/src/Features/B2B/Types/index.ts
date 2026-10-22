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
  gstin: string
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
