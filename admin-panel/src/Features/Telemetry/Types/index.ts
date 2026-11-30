export type DelaySeverity = 'ON_TIME' | 'DELAYED' | 'CRITICAL'
export type DelayStatusFilter = 'ALL' | 'ON_TIME' | 'DELAYED' | 'CRITICAL'

export interface LocationCoordinate {
  latitude: number
  longitude: number
  address: string
}

export interface LiveDriver {
  id: string
  driverCode: string
  fullName: string
  phone: string
  district: string
  vehicleType: string
  vehicleNumber: string
  vehicleModel?: string
}

export interface LiveTelemetry {
  lastKnownLatitude: number
  lastKnownLongitude: number
  lastReportedAt: string
  startedAt: string
  scheduledAt: string
  expectedCompletionAt: string
  elapsedMinutes: number
  etaMinutes: number
  distanceKm: number
  delayMinutes: number
  isDelayed: boolean
  delaySeverity: DelaySeverity
}

export type ConcernType = 'EMERGENCY' | 'PRE_TRIP'

export type ConcernReason =
  | 'SCHEDULE_CONFLICT'
  | 'FAMILY_EMERGENCY'
  | 'VEHICLE_ISSUE'
  | 'UNABLE_TO_REACH_PICKUP'
  | 'ACCIDENT'
  | 'FLAT_TIRE'
  | 'VEHICLE_BREAKDOWN'
  | 'MEDICAL_EMERGENCY'
  | 'POLICE_ISSUE'
  | 'OTHER'

export type ConcernStatus =
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'CLOSED_BY_ADMIN'

export interface LiveTripConcern {
  id: string
  hasConcern: boolean
  type?: string
  reason?: string
  description?: string
  status?: string
  remark?: string | null
  raisedAt?: string
}

export interface DriverConcernItem {
  acknowledgedAt?: string | null;
  id: string
  tripId: string
  tripCode: string
  tripStatus: 'ASSIGNED' | 'ONGOING' | 'COMPLETED' | 'CANCELLED'
  companyName: string
  type: ConcernType
  reason: ConcernReason
  description: string
  status: ConcernStatus
  remark?: string | null
  raisedAt: string
  latitude?: number | null
  longitude?: number | null
  driver: {
    id: string
    driverCode: string
    fullName: string
    phone: string
    district: string
    vehicleType: string
    vehicleNumber: string
    vehicleModel?: string
  }
  route: {
    pickupAddress: string
    dropAddress: string
    scheduledAt: string
  }
}

export interface ConcernsSummary {
  totalConcerns: number
  pendingCount: number
  emergencyCount: number
  preTripCount: number
  approvedCount: number
  rejectedCount: number
}

export interface ConcernsResponse {
  success: boolean
  concerns: DriverConcernItem[]
  summary: ConcernsSummary
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
    hasNextPage?: boolean
    hasPreviousPage?: boolean
  }
}

export interface ConcernsQueryParams {
  type?: 'ALL' | ConcernType
  status?: 'ALL' | ConcernStatus
  search?: string
  page?: number
  limit?: number
}

export interface LiveTrip {
  id: string
  code: string
  orderId: string
  orderCode: string
  status: 'ONGOING'
  company: string
  routeShortLabel: string
  vehicleNeeded: string
  origin: LocationCoordinate
  destination: LocationCoordinate
  driver: LiveDriver
  telemetry: LiveTelemetry
  concern?: LiveTripConcern | null
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface LiveTelemetrySummary {
  totalOngoing: number
  onTimeCount: number
  delayedCount: number
  criticalDelayCount: number
  concernsCount: number
}

export interface LiveTripsPagination {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export interface LiveTripsResponse {
  summary: LiveTelemetrySummary
  trips: LiveTrip[]
  pagination: LiveTripsPagination
}

export interface LiveTripsQueryParams {
  page?: number
  limit?: number
  search?: string
  company?: string
  driverId?: string
  district?: string
  vehicleType?: string
  delayStatus?: DelayStatusFilter
  hasConcern?: boolean
  sortBy?: 'startedAt' | 'scheduledAt' | 'etaMinutes' | 'delayMinutes' | 'code'
  sortOrder?: 'asc' | 'desc'
}
