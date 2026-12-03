import type {
  B2cTripType,
  DistanceVerificationStatus,
  EvidenceReviewStatus,
  PayoutHoldStatus,
  TripCategory,
  TripEntityType,
} from '@/Lib/Constants'
import type {
  DashboardAlertCategory,
  DashboardAlertSeverity,
} from '../Constants/DashboardConstants'

export type {
  DashboardAlertSeverity,
  DashboardAlertCategory,
  DistanceVerificationStatus,
  EvidenceReviewStatus,
  TripEntityType,
  TripCategory,
  B2cTripType,
  PayoutHoldStatus,
}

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

export interface DashboardTripItem {
  id: string
  code: string
  entityType: TripEntityType
  category: TripCategory
  b2cType: B2cTripType | null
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
  isBackdated: boolean
  manualEvidence: boolean
  distanceVerificationStatus: DistanceVerificationStatus
  discrepancyPercent: number | null
  evidenceReviewStatus: EvidenceReviewStatus
  payoutHoldStatus: PayoutHoldStatus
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
  entityType?: TripEntityType | ''
  category?: string
  b2cType?: NonNullable<DashboardTripItem['b2cType']> | ''
  status?: string
  includeCompleted: boolean
  delayedOnly: boolean
  discrepancyOnly: boolean
  page: number
  limit: number
}
