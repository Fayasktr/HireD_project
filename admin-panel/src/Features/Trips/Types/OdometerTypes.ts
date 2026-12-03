export type OdometerResolutionAction = 'ACCEPT' | 'ADJUST'

export interface TripOdometerVerification {
  id: string
  tripId: string
  startOdometerReading: number
  startOdometerPhotoKey: string
  startOdometerPhotoUrl?: string | null
  endOdometerReading: number | null
  endOdometerPhotoKey: string | null
  endOdometerPhotoUrl?: string | null
  odometerDistanceKm: number | null
  gpsDistanceKm: number | null
  discrepancyPercent: number | null
  isDiscrepancyHeld: boolean
  driverExplanation: string | null
  resolvedById: string | null
  resolutionNote: string | null
  resolvedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface DiscrepancyListItem extends TripOdometerVerification {
  trip: {
    id: string
    code: string
    company: string
    driver: {
      id: string
      driverCode: string
      user: {
        fullName: string | null
        phone: string | null
      }
    }
  }
}

export interface DiscrepancyQueryParams {
  page?: number
  limit?: number
  isDiscrepancyHeld?: boolean
}

export interface ResolveOdometerPayload {
  action: OdometerResolutionAction
  resolutionNotes: string
  adjustedDistanceKm?: number
}

export interface PaginatedDiscrepancies {
  items: DiscrepancyListItem[]
  total: number
  page: number
  limit: number
}
