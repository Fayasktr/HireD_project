export const SETTLEMENT_FREQUENCY = {
  WEEKLY: 'WEEKLY',
  BIWEEKLY: 'BIWEEKLY',
  MONTHLY: 'MONTHLY',
} as const

export type SettlementFrequency =
  (typeof SETTLEMENT_FREQUENCY)[keyof typeof SETTLEMENT_FREQUENCY]

export const DRIVER_SETTLEMENT_STATUS = {
  PENDING: 'PENDING',
  SETTLED: 'SETTLED',
  HELD: 'HELD',
} as const

export type DriverSettlementStatus =
  (typeof DRIVER_SETTLEMENT_STATUS)[keyof typeof DRIVER_SETTLEMENT_STATUS]

export const EXPENSE_TYPE = {
  FUEL: 'FUEL',
  TOLL: 'TOLL',
  PARKING: 'PARKING',
  REPAIR: 'REPAIR',
  OTHER: 'OTHER',
} as const

export type ExpenseType = (typeof EXPENSE_TYPE)[keyof typeof EXPENSE_TYPE]

export const EXPENSE_STATUS = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
} as const

export type ExpenseStatus = (typeof EXPENSE_STATUS)[keyof typeof EXPENSE_STATUS]

export const MONTHLY_PAYOUT_STATUS = {
  PENDING: 'PENDING',
  SETTLED: 'SETTLED',
  ON_HOLD: 'ON_HOLD',
} as const

export type MonthlyPayoutStatus =
  (typeof MONTHLY_PAYOUT_STATUS)[keyof typeof MONTHLY_PAYOUT_STATUS]

export type MonthlyPayoutFilterStatus = 'ALL' | MonthlyPayoutStatus
