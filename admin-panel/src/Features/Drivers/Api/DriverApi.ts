import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { DRIVER_ENDPOINTS } from './DriverEndpoints'
import type {
  Driver,
  DriverListParams,
  DriverListResponse,
  DriverOnboardingListResponse,
  RejectDocumentInput,
  SuspendDriverInput,
} from '../Types'

export function resetDriverTestStore(): void {
  // Retained for test setup compatibility
}

export const driverApi = {
  getDrivers: async (params?: DriverListParams): Promise<DriverListResponse> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.ROSTER, { params })
      const data = res.data?.data || res.data
      const rawDrivers = data?.items || data?.drivers || (Array.isArray(data) ? data : [])
      return {
        items: rawDrivers,
        pagination: data?.pagination || {
          page: params?.page || 1,
          limit: params?.limit || rawDrivers.length,
          total: data?.total ?? rawDrivers.length,
          totalPages: data?.totalPages ?? 1,
        },
        summary: data?.summary || {
          totalDrivers: rawDrivers.length,
          activeCount: rawDrivers.filter((d: Driver) => d.status === 'ACTIVE').length,
          suspendedCount: rawDrivers.filter((d: Driver) => d.status === 'SUSPENDED').length,
          inReviewCount: rawDrivers.filter((d: Driver) => d.status === 'PENDING_REVIEW').length,
        },
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getOnboardingApplications: async (
    params?: DriverListParams
  ): Promise<DriverOnboardingListResponse> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.ONBOARDING, { params })
      const data = res.data?.data || res.data
      const rawDrivers = data?.items || data?.drivers || (Array.isArray(data) ? data : [])
      return {
        items: rawDrivers,
        pagination: data?.pagination || {
          page: params?.page || 1,
          limit: params?.limit || rawDrivers.length,
          total: data?.total ?? rawDrivers.length,
          totalPages: data?.totalPages ?? 1,
        },
        summary: data?.summary || {
          totalOnboarding: rawDrivers.length,
          pendingReview: rawDrivers.filter((d: Driver) => d.status === 'PENDING_REVIEW').length,
          pendingOnboarding: rawDrivers.filter((d: Driver) => d.status === 'PENDING_ONBOARDING').length,
          correctionsNeeded: rawDrivers.filter((d: Driver) =>
            d.documents?.some((doc) => doc.status === 'REJECTED')
          ).length,
          activatedCount: rawDrivers.filter((d: Driver) => d.status === 'ACTIVE').length,
        },
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getDriverById: async (id: string): Promise<Driver> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.DRIVER_BY_ID(id))
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  approveDocument: async (
    driverId: string,
    documentType: string,
    side: string
  ): Promise<Driver> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.APPROVE_DOCUMENT(driverId), {
        documentType,
        side,
      })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  rejectDocument: async (payload: RejectDocumentInput): Promise<Driver> => {
    try {
      const res = await httpClient.post(
        DRIVER_ENDPOINTS.REJECT_DOCUMENT(payload.driverId),
        payload
      )
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  activateDriver: async (driverId: string): Promise<Driver> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.ACTIVATE_DRIVER(driverId))
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  suspendDriver: async (driverId: string, payload: SuspendDriverInput): Promise<Driver> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.SUSPEND_DRIVER(driverId), payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  reactivateDriver: async (driverId: string): Promise<Driver> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.REACTIVATE_DRIVER(driverId))
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },
}
