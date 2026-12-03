import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import type { TripTimelineResponse } from '../Types'

export const TRIP_LOGS_ENDPOINTS = {
  TIMELINE: (tripId: string) => `/api/v1/staff/trips/${encodeURIComponent(tripId)}/logs`,
} as const

export const tripLogsApi = {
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
}
