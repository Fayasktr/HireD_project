export type StatementStatus =
  | 'DRAFT'
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'PUBLISHED'
  | 'PAID'
  | 'SETTLED'
  | 'REJECTED'

/**
 * Backend API valid statement statuses for query parameters and database records.
 * | Status | Meaning |
 * | DRAFT | Generated and awaiting first approval, or returned after rejection. |
 * | PENDING_VERIFICATION | First admin approved; awaiting a different admin. |
 * | VERIFIED | Legacy status retained for compatibility. |
 * | PUBLISHED | Second admin approved; automatically visible to the company. |
 * | PAID | Admin recorded the bank payment. |
 */
export type BackendStatementStatus =
  | 'DRAFT'
  | 'PENDING_VERIFICATION'
  | 'VERIFIED'
  | 'PUBLISHED'
  | 'PAID'

export type StatementWorkflowTab =
  | 'ALL'
  | 'PENDING_MY_VERIFICATION'
  | 'PENDING_2ND_VERIFICATION'
  | 'APPROVED_FOR_SETTLEMENT'
  | 'SETTLED'
  | 'REJECTED'
  | 'DRAFT' // Retained for backwards compatibility with legacy tests
  | 'VERIFIED'
  | 'PUBLISHED'
  | 'PENDING_VERIFICATION'

export interface StatementExpenseSnapshot {
  id: string
  type: string
  amount: string | number
  approvedAmount?: string | number | null
  status: 'APPROVED' | 'SUBMITTED' | 'REJECTED' | string
  description?: string | null
}

export interface StatementDriverSummary {
  driverId: string
  driverName: string
  driverCode: string
  tripsCount: number
  tripAmount: number
  driverShare: number
  companyShare: number
  expenseAmount: number
}

export interface StatementLineItem {
  id: string
  statementId: string
  tripId: string
  tripCode: string
  driverId: string
  driverName: string
  driverCode: string
  tripAmount: number
  tripFare?: number
  driverSplitPercent: number
  companySplitPercent: number
  driverShare: number
  companyShare: number
  expenseAmount?: number
  expenses?: StatementExpenseSnapshot[]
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
  totalExpenses?: number
  invoiceTotal?: number
  creditNoteTotal?: number
  refundTotal?: number
  outstandingBalance?: number
  submittedExpenses?: number
  tripsCount: number
  creatorAdminId: string | null
  creatorAdminEmail?: string
  firstApproverAdminId?: string | null
  firstApproverAdminEmail?: string | null
  verifierAdminId?: string | null
  verifierAdminEmail?: string | null
  firstVerifiedAt?: string | null
  secondVerifiedAt?: string | null
  publishedAt?: string | null
  emailDispatched?: boolean
  emailRecipient?: string | null
  notes?: string | null
  rejectionReason?: string | null
  rejectedAt?: string | null
  rejectedByAdminEmail?: string | null
  utrNumber?: string | null
  bankName?: string | null
  paymentDate?: string | null
  amountPaid?: number | null
  settledAt?: string | null
  settledByAdminId?: string | null
  settledByAdminEmail?: string | null
  drivers?: StatementDriverSummary[]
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

export interface SettleBankPaymentInput {
  utrNumber: string
  paymentDate: string
  bankName: string
  amountPaid: number
  notes?: string
}

export interface StatementListParams {
  page?: number
  limit?: number
  companyId?: string
  month?: string
  status?: StatementStatus | StatementWorkflowTab | 'ALL'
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
  totalStatements: number
  rejectedCount: number
  settledCount: number
  settledAmount: number
  pendingSecondVerificationCount: number
  pendingMyVerificationCount: number
  approvedForSettlementCount: number
  growthRate?: string
}

export interface StatementAdjustmentInput {
  type: 'CREDIT_NOTE' | 'REFUND'
  amount: number
  reference: string
  reason: string
}
