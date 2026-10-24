export type StatementStatus = 'DRAFT' | 'PENDING_VERIFICATION' | 'VERIFIED' | 'PUBLISHED'

export interface StatementLineItem {
  id: string
  statementId: string
  tripId: string
  tripCode: string
  driverId: string
  driverName: string
  driverCode: string
  tripAmount: number
  driverSplitPercent: number
  companySplitPercent: number
  driverShare: number
  companyShare: number
  completedAt: string
  createdAt: string
}

export interface Statement {
  id: string
  statementNumber: string
  companyId: string
  companyName: string
  companyContactPerson?: string
  companyContactEmail?: string
  companyContactPhone?: string
  month: string // YYYY-MM
  status: StatementStatus
  totalTripAmount: number
  totalDriverShare: number
  totalCompanyShare: number
  tripsCount: number
  creatorAdminId: string
  creatorAdminEmail?: string
  verifierAdminId?: string | null
  verifierAdminEmail?: string | null
  firstVerifiedAt?: string | null
  secondVerifiedAt?: string | null
  publishedAt?: string | null
  notes?: string | null
  rejectionReason?: string | null
  lineItems?: StatementLineItem[]
  createdAt: string
  updatedAt?: string
}

export interface GenerateStatementInput {
  companyId: string
  month: string // YYYY-MM
  notes?: string
}

export interface SignOffStatementInput {
  notes?: string
}

export interface VerifyStatementInput {
  action: 'APPROVE' | 'REJECT'
  notes?: string
}

export interface PublishStatementInput {
  notes?: string
}

export interface StatementListParams {
  page?: number
  limit?: number
  companyId?: string
  month?: string
  status?: StatementStatus | 'ALL'
  search?: string
}

export interface StatementListResponse {
  statements: Statement[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface StatementsSummary {
  totalBilledAmount: number
  pendingVerificationCount: number
  verifiedCount: number
  publishedCount: number
  draftCount: number
}
