export type TripActivityActorType = 'ADMIN' | 'DRIVER' | 'COMPANY' | 'SYSTEM'

export type TripActivityEventType =
  | 'TRIP_CREATED'
  | 'DRIVER_ASSIGNED'
  | 'DRIVER_REASSIGNED'
  | 'TRIP_EDITED'
  | 'TRIP_STARTED'
  | 'TRIP_CLOSED'
  | 'TRIP_CANCELLED'
  | 'ADMIN_CLOSED'
  | 'CONCERN_RAISED'
  | 'CONCERN_APPROVED'
  | 'CONCERN_REJECTED'
  | 'VEHICLE_REPLACED'
  | 'ODOMETER_EXPLANATION_SUBMITTED'
  | 'ODOMETER_DISCREPANCY_RESOLVED'
  | 'BACKDATED_APPROVED'
  | 'BACKDATED_REJECTED'
  | 'OUTSOURCED_SHARE_UPDATED'
  | 'PAYOUT_UPDATED'

export type TripActivityCategory =
  | 'DISPATCH'
  | 'ASSIGNMENT'
  | 'EXECUTION'
  | 'EDIT'
  | 'ISSUE'
  | 'FINANCIAL'
  | 'APPROVAL'

export interface TripActivityActor {
  type: TripActivityActorType
  userId: string | null
  name: string | null
  role: string | null
}

export interface TripActivityDriverRef {
  id: string
  driverCode: string
  fullName: string | null
  phone: string | null
}

export interface TripActivityLogItem {
  id: string
  tripId: string
  tripCode: string
  company: string
  pickupRegionId: string | null
  eventType: TripActivityEventType
  category: TripActivityCategory
  actor: TripActivityActor
  fromDriver: TripActivityDriverRef | null
  toDriver: TripActivityDriverRef | null
  summary: string
  reason: string | null
  metadata: Record<string, unknown>
  isSynthesized: boolean
  createdAt: string
}

export interface TripLogsPagination {
  page: number
  limit: number
  total: number
  totalPages: number
  hasNextPage: boolean
  hasPreviousPage: boolean
}

export interface TripLogsQueryParams {
  page?: number
  limit?: number
  search?: string
  tripId?: string
  eventType?: TripActivityEventType
  category?: TripActivityCategory
  actorType?: TripActivityActorType
  driverId?: string
  fromDate?: string
  toDate?: string
  regionId?: string
}

export interface TripLogsListResponse {
  logs: TripActivityLogItem[]
  pagination: TripLogsPagination
}

export interface TripTimelineResponse {
  trip: {
    id: string
    code: string
    company: string
    status: string
    pickupRegionId: string | null
    createdAt: string
  }
  logs: TripActivityLogItem[]
}
