export type DelaySeverity = 'ON_TIME' | 'DELAYED' | 'CRITICAL'
export type DelayStatusFilter = 'ALL' | 'ON_TIME' | 'DELAYED' | 'CRITICAL'

interface TripLocation {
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

export interface LiveTrip {
  id: string
  code: string
  orderId: string
  orderCode: string
  status: 'ONGOING'
  company: string
  routeShortLabel: string
  vehicleNeeded: string
  origin: TripLocation
  destination: TripLocation
  driver: LiveDriver
  telemetry: LiveTelemetry
  notes?: string
  createdAt: string
  updatedAt: string
}

export interface LiveTelemetrySummary {
  totalOngoing: number
  onTimeCount: number
  delayedCount: number
  criticalDelayCount: number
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
  sortBy?: 'startedAt' | 'scheduledAt' | 'etaMinutes' | 'delayMinutes' | 'code'
  sortOrder?: 'asc' | 'desc'
}
