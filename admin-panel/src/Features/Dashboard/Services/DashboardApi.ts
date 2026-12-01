import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import type {
  DashboardAlertsResponse,
  DashboardDriverAvailabilityResponse,
  DashboardOverviewResponse,
  DashboardTripsFilters,
  DashboardTripsResponse,
} from '../Types'

export const DASHBOARD_ENDPOINTS = {
  OVERVIEW: '/api/v1/staff/dashboard/overview',
  ALERTS: '/api/v1/staff/dashboard/alerts',
  TRIPS: '/api/v1/staff/dashboard/trips',
  DRIVER_AVAILABILITY: '/api/v1/staff/dashboard/driver-availability',
} as const

export const DashboardApi = {
  async getOverview(params?: { regionId?: string; date?: string }): Promise<DashboardOverviewResponse> {
    try {
      const res = await httpClient.get(DASHBOARD_ENDPOINTS.OVERVIEW, {
        params: {
          ...(params?.regionId ? { regionId: params.regionId } : {}),
          ...(params?.date ? { date: params.date } : {}),
        },
      })
      return (res.data?.data ?? res.data) as DashboardOverviewResponse
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getAlerts(params?: { regionId?: string; date?: string }): Promise<DashboardAlertsResponse> {
    try {
      const res = await httpClient.get(DASHBOARD_ENDPOINTS.ALERTS, {
        params: {
          ...(params?.regionId ? { regionId: params.regionId } : {}),
          ...(params?.date ? { date: params.date } : {}),
        },
      })
      return (res.data?.data ?? res.data) as DashboardAlertsResponse
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getTrips(filters: DashboardTripsFilters): Promise<DashboardTripsResponse> {
    try {
      const params: Record<string, string | number | boolean> = {
        date: filters.date,
        includeCompleted: filters.includeCompleted,
        page: filters.page,
        limit: filters.limit,
      }
      if (filters.regionId) params.regionId = filters.regionId
      if (filters.entityType) params.entityType = filters.entityType
      if (filters.category) params.category = filters.category
      if (filters.b2cType) params.b2cType = filters.b2cType
      if (filters.status) params.status = filters.status
      if (filters.delayedOnly) params.delayedOnly = true
      if (filters.discrepancyOnly) params.discrepancyOnly = true

      const res = await httpClient.get(DASHBOARD_ENDPOINTS.TRIPS, { params })
      return (res.data?.data ?? res.data) as DashboardTripsResponse
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getDriverAvailability(params?: {
    regionId?: string
    date?: string
  }): Promise<DashboardDriverAvailabilityResponse> {
    try {
      const res = await httpClient.get(DASHBOARD_ENDPOINTS.DRIVER_AVAILABILITY, {
        params: {
          ...(params?.regionId ? { regionId: params.regionId } : {}),
          ...(params?.date ? { date: params.date } : {}),
        },
      })
      return (res.data?.data ?? res.data) as DashboardDriverAvailabilityResponse
    } catch (err) {
      throw toApiError(err)
    }
  },
}
