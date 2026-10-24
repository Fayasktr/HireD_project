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
  status: 'APPROVED' | 'REJECTED'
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
