export const PAYROLL_ENDPOINTS = {
  SETTINGS: '/api/v1/staff/payroll/settings',
  DRIVER_PRICE_CHART: '/api/v1/staff/price-charts/driver',
  METRICS: '/api/v1/staff/payroll/metrics',
  PENDING_SETTLEMENTS: '/api/v1/staff/drivers/payouts/pending',
  SETTLE_PAYOUTS: '/api/v1/staff/drivers/payouts/settle',
  PAYOUT_BATCHES: '/api/v1/staff/drivers/payouts/batches',
  PENDING_EXPENSES: '/api/v1/staff/expenses',
  REVIEW_EXPENSE: (id: string) => `/api/v1/staff/expenses/${encodeURIComponent(id)}/review`,
  FREEZE_ORDER_PAYROLL: (orderId: string) => `/api/v1/staff/orders/${encodeURIComponent(orderId)}/freeze-payroll`,
  SPLIT_ORDER_PAYOUT: (orderId: string) => `/api/v1/staff/orders/${encodeURIComponent(orderId)}/split-payout`,
  MONTHLY_PAYOUTS: {
    LIST: '/api/v1/staff/drivers/payouts/monthly',
    DETAIL: (driverId: string) => `/api/v1/staff/drivers/payouts/monthly/${encodeURIComponent(driverId)}`,
    SETTLE: (driverId: string) => `/api/v1/staff/drivers/payouts/monthly/${encodeURIComponent(driverId)}/settle`,
    HOLD: (driverId: string) => `/api/v1/staff/drivers/payouts/monthly/${encodeURIComponent(driverId)}/hold`,
  },
} as const
