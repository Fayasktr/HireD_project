import { httpClient } from '@/Lib/Http/Client'
import { TELEMETRY_ENDPOINTS } from './Endpoints'
import type { LiveTripsResponse, LiveTripsQueryParams, LiveTrip } from '../Types'

export const telemetryApi = {
  getLiveTrips: async (params?: LiveTripsQueryParams): Promise<LiveTripsResponse> => {
    const cleanParams: Record<string, unknown> = {}
    if (params) {
      if (params.page !== undefined) cleanParams.page = params.page
      if (params.limit !== undefined) cleanParams.limit = params.limit
      if (params.search) cleanParams.search = params.search
      if (params.company) cleanParams.company = params.company
      if (params.driverId) cleanParams.driverId = params.driverId
      if (params.district) cleanParams.district = params.district
      if (params.vehicleType && params.vehicleType !== 'ALL') cleanParams.vehicleType = params.vehicleType
      if (params.delayStatus && params.delayStatus !== 'ALL') cleanParams.delayStatus = params.delayStatus
      if (params.hasConcern !== undefined) cleanParams.hasConcern = params.hasConcern
      if (params.sortBy) cleanParams.sortBy = params.sortBy
      if (params.sortOrder) cleanParams.sortOrder = params.sortOrder
    }

    const res = await httpClient.get(TELEMETRY_ENDPOINTS.LIVE_TRIPS, {
      params: cleanParams,
    })
    return res.data?.data || res.data
  },

  getLiveTripById: async (id: string): Promise<LiveTrip> => {
    const res = await httpClient.get(TELEMETRY_ENDPOINTS.LIVE_TRIP_DETAIL(id))
    return res.data?.data || res.data
  },
}
