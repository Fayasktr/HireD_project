export type ReportTab =
  | 'FLEET_OVERVIEW'
  | 'ORDERS_CHANNELS'
  | 'BILLING_ISSUES'
  | 'DRIVER_DELAYS'
  | 'CLIENT_PERFORMANCE'
  | 'DRIVER_PAYOUTS'
  | 'DRIVER_WORK'

export interface PaginationMeta {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface DateRangeFilter {
  startDate?: string
  endDate?: string
}

// 1. Billing Issues Report (ADM-040 / US-089)
export type BillingIssueType =
  | 'ALL'
  | 'FARE_OVERRIDE'
  | 'EXPENSE_OVER_THRESHOLD'
  | 'SPLIT_MISMATCH'
  | 'ADMIN_CLOSED_PAYOUT'

export interface BillingIssueItem {
  tripId: string
  tripCode: string
  orderCode: string
  companyName: string
  driverName: string
  recordedAmount: number
  expectedAmount: number
  varianceAmount: number
  issueType: 'FARE_OVERRIDE' | 'EXPENSE_OVER_THRESHOLD' | 'SPLIT_MISMATCH' | 'ADMIN_CLOSED_PAYOUT'
  description: string
  occurredAt: string
}

export interface BillingIssuesSummary {
  totalDiscrepancies: number
  totalVarianceAmount: number
  fareOverridesCount: number
  expensesOverThresholdCount: number
  splitMismatchesCount: number
  adminClosedPayoutsCount: number
}

export interface BillingIssuesReportResponse {
  summary: BillingIssuesSummary
  pagination: PaginationMeta
  items: BillingIssueItem[]
}

export interface BillingIssuesQueryParams extends DateRangeFilter {
  companyId?: string
  driverId?: string
  issueType?: BillingIssueType
  minVariance?: number
  expenseThreshold?: number
  page?: number
  limit?: number
}

// 2. Driver Delay & SLA Breaches (ADM-041 / US-090)
export type DelaySeverity = 'ALL' | 'MODERATE' | 'CRITICAL'

export interface DriverDelayItem {
  tripId: string
  tripCode: string
  driverId: string
  driverName: string
  scheduledAt: string
  startedAt: string
  completedAt: string | null
  pickupDelayMinutes: number
  tripDelayMinutes: number
  severity: 'MODERATE' | 'CRITICAL' | 'ON_TIME'
  hasCorrelatedIncident: boolean
  incidentReason: string | null
}

export interface DriverDelaysSummary {
  totalTripsEvaluated: number
  totalDelayedTrips: number
  slaBreachRate: number
  averageDelayMinutes: number
  criticalDelaysCount: number
  incidentsCorrelatedCount: number
}

export interface DriverDelaysReportResponse {
  summary: DriverDelaysSummary
  pagination: PaginationMeta
  items: DriverDelayItem[]
}

export interface DriverDelaysQueryParams extends DateRangeFilter {
  driverId?: string
  minDelayMinutes?: number
  severity?: DelaySeverity
  hasIncident?: boolean
  page?: number
  limit?: number
}

// 3. Client Performance & Volumes (ADM-042 / US-091)
export interface ClientPerformanceItem {
  companyId: string
  companyName: string
  totalOrders: number
  completedOrders: number
  cancelledOrders: number
  inProgressOrders: number
  completionRate: number
  cancellationRate: number
  totalSpend: number
  averageOrderValue: number
}

export interface ClientPerformanceSummary {
  totalClientsCount: number
  totalOrdersPlaced: number
  overallPlatformCompletionRate: number
  totalPlatformRevenue: number
  averageOrderValue: number
}

export interface ClientPerformanceReportResponse {
  summary: ClientPerformanceSummary
  pagination: PaginationMeta
  items: ClientPerformanceItem[]
}

export interface ClientPerformanceQueryParams extends DateRangeFilter {
  companyId?: string
  minOrders?: number
  sortBy?: 'totalOrders' | 'completionRate' | 'totalSpend' | 'companyName'
  sortOrder?: 'asc' | 'desc'
  page?: number
  limit?: number
}

// 4. Driver Payout & Earnings (ADM-043 / US-092)
export type PayoutStatusFilter = 'ALL' | 'CREDITED' | 'PENDING'

export interface DriverPayoutItem {
  driverId: string
  driverCode: string
  driverName: string
  tripsCompleted: number
  grossTripEarnings: number
  expensesReimbursed: number
  netPayable: number
  paidAmount: number
  pendingBalance: number
  payoutStatus: 'CREDITED' | 'PENDING'
}

export interface DriverPayoutSummary {
  totalDriversActive: number
  totalTripsCompleted: number
  grossPlatformTripEarnings: number
  totalApprovedExpenses: number
  totalNetPayable: number
  totalPaidAmount: number
  totalPendingSettlement: number
}

export interface DriverPayoutReportResponse {
  summary: DriverPayoutSummary
  pagination: PaginationMeta
  items: DriverPayoutItem[]
}

export interface DriverPayoutQueryParams extends DateRangeFilter {
  driverId?: string
  payoutStatus?: PayoutStatusFilter
  sortBy?: 'grossEarnings' | 'tripsCompleted' | 'netPayable' | 'driverName'
  sortOrder?: 'asc' | 'desc'
  page?: number
  limit?: number
}

// 5. Central Operational Trip Dashboard (ADM-044 / US-093)
export interface HourlyActivityPoint {
  hour: string
  ordersPlaced?: number
  ordersCount?: number
  completed?: number
  completedCount?: number
  inTransit?: number
  inTransitCount?: number
}

export interface TripStatusDistributionItem {
  status: string
  count: number
  percentage: number
}

export interface TripsSummaryOverview {
  todayOrders: number
  inTransitCount: number
  assignedCount: number
  completedToday: number
  cancelledToday: number
  missedToday: number
  avgDurationMinutes: number
  activeDriversOnline: number
  totalFleetSize: number
  fleetUtilizationRate: number
}

export interface TripsSummaryReportResponse {
  date: string
  overview: TripsSummaryOverview
  hourlyActivity: HourlyActivityPoint[]
  statusDistribution: TripStatusDistributionItem[]
}

// 6. Orders Summary & Channels (ADM-045 / US-094)
export interface OrderChannelItem {
  channel: 'B2B_PORTAL' | 'PHONE_WHATSAPP'
  totalOrders: number
  percentageOfTotal: number
  completed: number
  cancelled: number
  conversionRate: number
}

export interface OrderStatusBreakdownItem {
  status: 'ACCEPTED' | 'RECEIVED' | 'REJECTED' | 'CANCELLED'
  count: number
  percentage: number
}

export interface OrdersSummaryReportResponse {
  totalOrders: number
  channels: OrderChannelItem[]
  statusBreakdown: OrderStatusBreakdownItem[]
}

export interface OrdersSummaryQueryParams extends DateRangeFilter {
  companyId?: string
  source?: 'ALL' | 'B2B_PORTAL' | 'PHONE_WHATSAPP'
}

// 7. Driver Staff Work & Shift Activity (ADM-046 / US-095)
export interface DriverWorkActivityItem {
  driverId: string
  driverCode: string
  driverName: string
  vehicleType: string
  totalDutyHours: number
  tripsExecuted: number
  tripsCancelled: number
  totalKmDriven: number
  successRate: number
  onTimeRate: number
  averageTripDurationMinutes: number
}

export interface DriverWorkActivitySummary {
  totalDriversCount: number
  totalLoggedDutyHours: number
  totalKmDriven: number
  averageSuccessRate: number
  averageOnTimeRate: number
}

export interface DriverWorkActivityReportResponse {
  summary: DriverWorkActivitySummary
  pagination: PaginationMeta
  items: DriverWorkActivityItem[]
}

export interface DriverWorkActivityQueryParams extends DateRangeFilter {
  driverId?: string
  vehicleType?: string
  minTrips?: number
  sortBy?: 'dutyHours' | 'tripsCompleted' | 'totalKm' | 'successRate' | 'driverName'
  sortOrder?: 'asc' | 'desc'
  page?: number
  limit?: number
}
