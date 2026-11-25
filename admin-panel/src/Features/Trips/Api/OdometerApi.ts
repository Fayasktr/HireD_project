import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { ODOMETER_ENDPOINTS } from './Endpoints'
import type {
  TripOdometerVerification,
  DiscrepancyQueryParams,
  PaginatedDiscrepancies,
  ResolveOdometerPayload,
} from '../Types'

export const odometerApi = {
  // Fetch odometer verification details for a single trip
  async getTripOdometer(tripId: string): Promise<TripOdometerVerification> {
    try {
      const res = await httpClient.get(ODOMETER_ENDPOINTS.VERIFICATION(tripId))
      const raw = res.data?.data || res.data
      return raw as TripOdometerVerification
    } catch (err) {
      throw toApiError(err)
    }
  },

  // List trips with odometer vs GPS distance variance/discrepancy
  async listDiscrepancies(params?: DiscrepancyQueryParams): Promise<PaginatedDiscrepancies> {
    try {
      const queryParams: Record<string, unknown> = {
        page: params?.page ?? 1,
        limit: params?.limit ?? 20,
      }
      if (params?.isDiscrepancyHeld !== undefined) {
        queryParams.isDiscrepancyHeld = String(params.isDiscrepancyHeld)
      }

      const res = await httpClient.get(ODOMETER_ENDPOINTS.DISCREPANCIES, { params: queryParams })
      const raw = res.data?.data || res.data
      return {
        items: raw?.items || [],
        total: Number(raw?.total ?? 0),
        page: Number(raw?.page ?? queryParams.page),
        limit: Number(raw?.limit ?? queryParams.limit),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  // Resolve distance discrepancy/variance and release payout hold
  async resolveDiscrepancy(
    tripId: string,
    payload: ResolveOdometerPayload
  ): Promise<TripOdometerVerification> {
    try {
      const res = await httpClient.post(ODOMETER_ENDPOINTS.RESOLVE(tripId), payload)
      const raw = res.data?.data || res.data
      return raw as TripOdometerVerification
    } catch (err) {
      throw toApiError(err)
    }
  },
}
