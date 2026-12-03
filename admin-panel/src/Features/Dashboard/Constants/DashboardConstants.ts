export const DASHBOARD_ENDPOINTS = {
  OVERVIEW: '/api/v1/staff/dashboard/overview',
  ALERTS: '/api/v1/staff/dashboard/alerts',
  TRIPS: '/api/v1/staff/dashboard/trips',
  DRIVER_AVAILABILITY: '/api/v1/staff/dashboard/driver-availability',
} as const

export const DASHBOARD_ALERT_SEVERITY = {
  CRITICAL: 'critical',
  WARNING: 'warning',
  INFO: 'info',
} as const

export type DashboardAlertSeverity =
  (typeof DASHBOARD_ALERT_SEVERITY)[keyof typeof DASHBOARD_ALERT_SEVERITY]

export const DASHBOARD_ALERT_CATEGORY = {
  OPERATIONS: 'operations',
  HR: 'hr',
  FINANCE: 'finance',
  GOVERNANCE: 'governance',
} as const

export type DashboardAlertCategory =
  (typeof DASHBOARD_ALERT_CATEGORY)[keyof typeof DASHBOARD_ALERT_CATEGORY]

export const DASHBOARD_ALERT_TYPE = {
  OVERDUE_ESCALATIONS: 'OVERDUE_ESCALATIONS',
  PENDING_BACKDATED_REVIEWS: 'PENDING_BACKDATED_REVIEWS',
} as const

export const DASHBOARD_SPECIAL_ROUTES = {
  APPROVALS_DRAWER: 'approvals:drawer',
} as const

export const DASHBOARD_SHORT_ALERT_TITLES: Record<string, string> = {
  'Pending Leave / Unavailability Requests': 'Pending Leave Requests',
  'Orders Held for Credit Approval': 'Orders on Credit Hold',
  'Overdue Driver SLA Escalations': 'Driver SLA Overdue',
  'Overdue Approval SLA Escalations': 'Approval SLA Overdue',
  'Payouts Held for Verification': 'Payouts Held',
  'Backdated Trips Pending Review': 'Old Trips to Review',
  'Driver Leads Awaiting Verification': 'Driver KYC Pending',
}

export const DASHBOARD_DEFAULT_PAGE_LIMIT = 20
