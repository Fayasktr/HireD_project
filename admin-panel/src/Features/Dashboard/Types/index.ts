export type DashboardAlertSeverity = 'critical' | 'warning' | 'info'
export type DashboardAlertCategory = 'operations' | 'hr' | 'finance' | 'governance'

export interface DashboardRegionScope {
  mode: 'ALL' | 'SCOPED' | 'EMPTY'
  activeRegionId: string | null
  assignedRegionIds: string[]
}

export interface OperationsSummary {
  todaysOrders: number
  activeTrips: number
  delayedTrips: number
  availableDrivers: number
  pendingOrders: number
  heldCreditOrders: number
  completedTripsToday: number
}

export interface HrSummary {
  driverLeads: number
  pendingDocVerification: number
  underReviewLeads: number
  availableDrivers: number
  pendingLeaveRequests: number
}

export interface FinanceSummary {
  pendingStatements: number
  payoutsHeldCount: number
  creditWarningCompanies: number
  creditExceededCompanies: number
  unbilledB2cTrips: number
  totalCreditExposure: number
}

export interface GovernanceSummary {
  pendingApprovals: number
  overdueEscalations: number
  pendingBackdatedReviews: number
}

export interface DashboardOverviewResponse {
  date: string
  generatedAt: string
  role: string
  canViewPrices: boolean
  regionScope: DashboardRegionScope
  summary: {
    operations?: OperationsSummary
    hr?: HrSummary
    finance?: FinanceSummary
    governance?: GovernanceSummary
  }
}

export interface DashboardAlertItem {
  id: string
  type: string
  severity: DashboardAlertSeverity
  category: DashboardAlertCategory
  title: string
  description: string
  count: number
  route: string
}

export interface DashboardAlertsResponse {
  date: string
  generatedAt: string
  totalAlerts: number
  items: DashboardAlertItem[]
}

export type DistanceVerificationStatus =
  | 'CLEAN'
  | 'DISCREPANCY_HELD'
  | 'GPS_UNAVAILABLE'
  | 'AWAITING_READING'
  | 'RESOLVED'

export type EvidenceReviewStatus =
  | 'COMPLETE'
  | 'HELD_FOR_REVIEW'
  | 'MISSING_EVIDENCE'
  | 'MANUAL_EVIDENCE'

export interface DashboardTripItem {
  id: string
  code: string
  entityType: 'B2B' | 'B2C'
  category: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C'
  b2cType: 'ONE_WAY' | 'ROUND_TRIP' | null
  companyName: string
  driverName: string
  driverCode: string
  pickupAddress: string | null
  dropAddress: string | null
  pickupRegionId: string | null
  pickupRegionName: string | null
  scheduledAt: string
  etaMinutes: number | null
  status: string
  isDelayed: boolean
  hasOpenConcern: boolean
  isBackdated: boolean
  manualEvidence: boolean
  distanceVerificationStatus: DistanceVerificationStatus
  discrepancyPercent: number | null
  evidenceReviewStatus: EvidenceReviewStatus
  payoutHoldStatus: 'NONE' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
  tripAmount?: number | null
}

export interface DashboardTripsResponse {
  date: string
  includeCompleted: boolean
  page: number
  limit: number
  total: number
  totalPages: number
  items: DashboardTripItem[]
}

export interface DashboardDriverAvailabilityResponse {
  date: string
  generatedAt: string
  totalActiveDrivers: number
  available: number
  unavailable: number
  notMarked: number
  pendingLeaveRequests: number
  escalatedLeaveRequests: number
}

export interface DashboardTripsFilters {
  date: string
  regionId?: string
  entityType?: 'B2B' | 'B2C' | ''
  category?: string
  b2cType?: NonNullable<DashboardTripItem['b2cType']> | ''
  status?: string
  includeCompleted: boolean
  delayedOnly: boolean
  discrepancyOnly: boolean
  page: number
  limit: number
}
