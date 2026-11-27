import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import type {
  TripLogsListResponse,
  TripLogsQueryParams,
  TripTimelineResponse,
} from '../Types'

export const TRIP_LOGS_ENDPOINTS = {
  LIST: '/api/v1/staff/trip-logs',
  EXPORT: '/api/v1/staff/trip-logs/export',
  TIMELINE: (tripId: string) => `/api/v1/staff/trips/${encodeURIComponent(tripId)}/logs`,
} as const

function buildQueryParams(params?: TripLogsQueryParams): Record<string, unknown> {
  if (!params) return {}
  const clean: Record<string, unknown> = {}
  if (params.page !== undefined) clean.page = params.page
  if (params.limit !== undefined) clean.limit = params.limit
  if (params.search) clean.search = params.search
  if (params.tripId) clean.tripId = params.tripId
  if (params.eventType) clean.eventType = params.eventType
  if (params.category) clean.category = params.category
  if (params.actorType) clean.actorType = params.actorType
  if (params.driverId) clean.driverId = params.driverId
  if (params.fromDate) clean.fromDate = params.fromDate
  if (params.toDate) clean.toDate = params.toDate
  if (params.regionId) clean.regionId = params.regionId
  return clean
}

export const tripLogsApi = {
  async getTripLogs(params?: TripLogsQueryParams): Promise<TripLogsListResponse> {
    try {
      const response = await httpClient.get<{ data: TripLogsListResponse }>(
        TRIP_LOGS_ENDPOINTS.LIST,
        { params: buildQueryParams(params) },
      )
      return response.data.data
    } catch (error) {
      throw toApiError(error)
    }
  },

  async getTripTimeline(tripId: string): Promise<TripTimelineResponse> {
    try {
      const response = await httpClient.get<{ data: TripTimelineResponse }>(
        TRIP_LOGS_ENDPOINTS.TIMELINE(tripId),
      )
      return response.data.data
    } catch (error) {
      throw toApiError(error)
    }
  },

  async exportTripLogsCsv(params?: Omit<TripLogsQueryParams, 'page' | 'limit'>): Promise<Blob> {
    try {
      const response = await httpClient.get<Blob>(TRIP_LOGS_ENDPOINTS.EXPORT, {
        params: buildQueryParams(params),
        responseType: 'blob',
      })
      return response.data
    } catch (error) {
      throw toApiError(error)
    }
  },
}
