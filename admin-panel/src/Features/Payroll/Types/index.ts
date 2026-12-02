export type SettlementFrequency = 'WEEKLY' | 'BIWEEKLY' | 'MONTHLY'

export interface PayrollConfig {
  defaultDriverSplitPercent: number
  defaultCompanySplitPercent: number
  minimumTripFare: number
  minimumPayoutThreshold: number
  settlementFrequency: SettlementFrequency
  updatedAt: string
  updatedByAdminId?: string
}

export interface UpdatePayrollConfigPayload {
  defaultDriverSplitPercent: number
  defaultCompanySplitPercent: number
  minimumTripFare: number
  minimumPayoutThreshold: number
  settlementFrequency: SettlementFrequency
  auditReason: string
}

export type DriverSettlementStatus = 'PENDING' | 'SETTLED' | 'HELD'

export interface DriverSettlementItem {
  driverId: string
  driverCode: string
  driverName: string
  phone: string
  vehicleType: string
  pendingAmount: number
  eligibleTripsCount: number
  lastSettledAt: string | null
  status: DriverSettlementStatus
}

export interface SettlePayoutBatchPayload {
  driverIds: string[]
  idempotencyKey: string
  notes?: string
}

export interface PayoutBatchDisbursementItem {
  driverId: string
  driverCode: string
  driverName: string
  amount: number
  tripsCount: number
  status: string
}

export interface PayoutBatch {
  batchId: string
  batchNumber: string
  idempotencyKey: string
  totalAmount: number
  driversCount: number
  tripsCount: number
  status: 'SETTLED' | 'PROCESSING' | 'FAILED'
  settledAt: string
  settledByAdminId?: string
  settledByAdminName?: string
  notes?: string
  items: PayoutBatchDisbursementItem[]
}

export type ExpenseType = 'FUEL' | 'TOLL' | 'PARKING' | 'REPAIR' | 'OTHER'
export type ExpenseStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface PendingExpense {
  id: string
  tripId: string
  tripCode: string
  driverId: string
  driverName: string
  expenseType: ExpenseType
  amount: number
  receiptUrl: string
  status: ExpenseStatus
  submittedAt: string
  notes?: string
  reviewedAt?: string
  reviewedByAdminId?: string
  rejectionReason?: string
}

export interface ReviewExpensePayload {
  decision: 'APPROVED' | 'REJECTED'
  rejectionReason?: string
  approvedAmount?: number
  auditNotes?: string
}

export interface OrderPayrollFreeze {
  orderId: string
  orderCode: string
  isPayrollFrozen: boolean
  payrollFrozenAt: string
  frozenTotalAmount: number
  frozenDriverShare: number
  frozenCompanyShare: number
}

export interface SplitAllocationItem {
  driverId: string
  tripId: string
  amount: number
  notes?: string
  driverName?: string
  walletCredited?: boolean
}

export interface MultiDriverSplitPayload {
  orderId: string
  allocations: Array<{
    driverId: string
    tripId: string
    amount: number
    notes?: string
  }>
  notes?: string
}

export interface MultiDriverSplitResult {
  orderId: string
  orderCode: string
  splitPayoutAllocated: boolean
  splitPayoutAllocatedAt: string
  allocatedPoolAmount: number
  allocations: Array<{
    tripId: string
    driverId: string
    driverName: string
    amount: number
    walletCredited: boolean
  }>
}

export interface PayrollMetrics {
  totalPendingSettlementAmount: number
  pendingDriversCount: number
  pendingExpensesCount: number
  pendingExpensesAmount: number
  totalDisbursedThisMonth: number
  activeCommissionRate: number
}

// -------------------------------------------------------------
// Monthly Driver Payouts (API: /api/v1/admin/drivers/payouts/monthly)
// -------------------------------------------------------------

export type MonthlyPayoutStatus = 'PENDING' | 'SETTLED' | 'ON_HOLD'
export type MonthlyPayoutFilterStatus = 'ALL' | MonthlyPayoutStatus

export interface MonthlyDriverPayoutItem {
  driverId: string
  driverCode?: string
  driverName: string
  phone?: string
  vehicleType?: string
  period: string | { month: string | number; year: number } // YYYY-MM or { month, year }
  totalTrips: number
  totalTripEarnings: string | number
  totalExpenses: string | number
  netPayoutAmount: string | number
  outstandingAmount: string | number
  status: MonthlyPayoutStatus
  walletBalance: string | number | null
  settlementAudit?: {
    settledAt: string
    settledByAdminId?: string
    settledByAdminName?: string
    batchId?: string
  } | null
  holdAudit?: {
    heldAt: string
    heldByAdminId?: string
    heldByAdminName?: string
    reason?: string
  } | null
}

export interface MonthlyDriverPayoutListResponse {
  items: MonthlyDriverPayoutItem[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface MonthlyPayoutTripExpense {
  id: string
  expenseType?: string
  type?: string
  description?: string
  amount: string | number
  approvedAmount?: string | number
  receiptUrl?: string
  status: 'PENDING' | 'APPROVED' | 'REJECTED'
  submittedAt: string
  notes?: string
}

export interface MonthlyPayoutTrip {
  tripId: string
  tripCode?: string
  orderId?: string
  completionTime: string
  driverEarnings: string | number
  earningsSource?: string
  expenses: MonthlyPayoutTripExpense[]
  totalExpenses: string | number // approved total expenses
  netContribution: string | number // walletCreditAmount
  closureOutcome?: string
}

export interface MonthlyDriverPayoutDetail extends MonthlyDriverPayoutItem {
  trips: MonthlyPayoutTrip[]
}

export interface GetMonthlyPayoutsQueryParams {
  month?: string // YYYY-MM
  search?: string
  status?: MonthlyPayoutFilterStatus
  page?: number
  limit?: number
}

export interface SettleMonthlyPayoutPayload {
  month: string // YYYY-MM
}

export interface HoldMonthlyPayoutPayload {
  month: string // YYYY-MM
  reason?: string
}

export interface DistanceBand {
  id?: string
  minDistanceKm: number
  maxDistanceKm: number | null
  standardRate: number
  afterEightRate: number
}

export interface DriverPayoutChart {
  id: string
  name: string
  bands: DistanceBand[]
  createdAt?: string
  updatedAt?: string
}

export interface UpdateDriverPayoutChartPayload {
  name: string
  bands: Array<{
    minDistanceKm: number
    maxDistanceKm: number | null
    standardRate: number
    afterEightRate: number
  }>
}

export interface UpdateDriverPayoutChartResult {
  chart?: DriverPayoutChart
  isPendingApproval: boolean
  message?: string
}

