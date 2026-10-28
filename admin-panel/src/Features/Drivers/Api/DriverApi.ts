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
  BatchReviewSubmitInput,
  DriverOnboardingDocumentsResponse,
  BatchReviewResponse,
  DriverBankDetails,
  ReviewDriverBankInput,
} from '../Types'

export function resetDriverTestStore(): void {
  // Retained for test setup compatibility
}

export function normalizeDriver(raw: unknown): Driver {
  if (!raw || typeof raw !== 'object') {
    return raw as Driver
  }
  const r = raw as Record<string, unknown>
  const fullName =
    (typeof r.fullName === 'string' && r.fullName.trim()) ||
    (typeof r.name === 'string' && r.name.trim()) ||
    (typeof r.driverName === 'string' && r.driverName.trim()) ||
    [r.firstName, r.lastName].filter((v): v is string => typeof v === 'string' && Boolean(v.trim())).join(' ') ||
    (typeof r.driverCode === 'string' && r.driverCode.trim()) ||
    'Driver'

  return {
    ...r,
    fullName,
    driverCode: (typeof r.driverCode === 'string' && r.driverCode) || 'DRV',
    status: (r.status as Driver['status']) || 'PENDING_REVIEW',
  } as Driver
}

export const driverApi = {
  getDrivers: async (params?: DriverListParams): Promise<DriverListResponse> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.ROSTER, { params })
      const data = res.data?.data || res.data
      const rawDrivers = data?.items || data?.drivers || (Array.isArray(data) ? data : [])
      const items = rawDrivers.map(normalizeDriver)
      return {
        items,
        pagination: data?.pagination || {
          page: params?.page || 1,
          limit: params?.limit || items.length,
          total: data?.total ?? items.length,
          totalPages: data?.totalPages ?? 1,
        },
        summary: {
          totalDrivers:
            typeof data?.summary?.totalDrivers === 'number'
              ? data.summary.totalDrivers
              : typeof data?.summary?.total === 'number'
              ? data.summary.total
              : typeof data?.pagination?.total === 'number'
              ? data.pagination.total
              : typeof data?.total === 'number'
              ? data.total
              : items.length,
          activeCount:
            typeof data?.summary?.activeCount === 'number'
              ? data.summary.activeCount
              : typeof data?.summary?.active === 'number'
              ? data.summary.active
              : typeof data?.summary?.activatedCount === 'number'
              ? data.summary.activatedCount
              : items.filter((d: Driver) => d.status === 'ACTIVE').length,
          suspendedCount:
            typeof data?.summary?.suspendedCount === 'number'
              ? data.summary.suspendedCount
              : typeof data?.summary?.suspended === 'number'
              ? data.summary.suspended
              : items.filter((d: Driver) => d.status === 'SUSPENDED').length,
          inReviewCount:
            typeof data?.summary?.inReviewCount === 'number'
              ? data.summary.inReviewCount
              : typeof data?.summary?.pendingReview === 'number'
              ? data.summary.pendingReview
              : typeof data?.summary?.inReview === 'number'
              ? data.summary.inReview
              : items.filter((d: Driver) => d.status === 'PENDING_REVIEW' || d.status === 'PENDING_ONBOARDING').length,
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
      const items = rawDrivers.map(normalizeDriver)
      return {
        items,
        pagination: data?.pagination || {
          page: params?.page || 1,
          limit: params?.limit || items.length,
          total: data?.total ?? items.length,
          totalPages: data?.totalPages ?? 1,
        },
        summary: {
          totalOnboarding:
            typeof data?.summary?.totalOnboarding === 'number'
              ? data.summary.totalOnboarding
              : items.length,
          pendingReview:
            typeof data?.summary?.pendingReview === 'number'
              ? data.summary.pendingReview
              : items.filter((d: Driver) => d.status === 'PENDING_REVIEW').length,
          pendingOnboarding:
            typeof data?.summary?.pendingOnboarding === 'number'
              ? data.summary.pendingOnboarding
              : items.filter((d: Driver) => d.status === 'PENDING_ONBOARDING').length,
          correctionsNeeded:
            typeof data?.summary?.correctionsNeeded === 'number'
              ? data.summary.correctionsNeeded
              : items.filter((d: Driver) =>
                  d.documents?.some((doc) => doc.status === 'REJECTED')
                ).length,
          activatedCount:
            typeof data?.summary?.activatedCount === 'number'
              ? data.summary.activatedCount
              : items.filter((d: Driver) => d.status === 'ACTIVE').length,
        },
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getDriverById: async (id: string): Promise<Driver> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.DRIVER_BY_ID(id))
      return normalizeDriver(res.data?.data || res.data)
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
      // Real API: POST /driver-onboarding/:id/submit (legacy /documents/approve removed).
      const res = await httpClient.post(DRIVER_ENDPOINTS.SUBMIT_REVIEW(driverId), {
        reviews: [{ documentType, side, status: 'APPROVED' }],
        autoActivate: false,
      })
      const data = res.data?.data || res.data
      return normalizeDriver(data.driver || data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  rejectDocument: async (payload: RejectDocumentInput): Promise<Driver> => {
    try {
      // Passbook / bank details go through bankDocument on submit (dual-writes both tables).
      const body =
        String(payload.documentType) === 'PASSBOOK'
          ? {
              reviews: [],
              bankDocument: {
                status: 'REJECTED' as const,
                rejectionReason: payload.rejectionReason,
              },
              autoActivate: false,
            }
          : {
              reviews: [
                {
                  documentType: payload.documentType,
                  side: payload.side,
                  status: 'REJECTED' as const,
                  rejectionReason: payload.rejectionReason,
                },
              ],
              autoActivate: false,
            }
      const res = await httpClient.post(DRIVER_ENDPOINTS.SUBMIT_REVIEW(payload.driverId), body)
      const data = res.data?.data || res.data
      return normalizeDriver(data.driver || data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  reviewOnboardingBankDocument: async (
    driverId: string,
    bankDocument: { status: 'APPROVED' | 'REJECTED'; rejectionReason?: string | null }
  ): Promise<BatchReviewResponse> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.SUBMIT_REVIEW(driverId), {
        reviews: [],
        bankDocument,
        autoActivate: false,
      })
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  activateDriver: async (driverId: string): Promise<Driver> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.ACTIVATE_DRIVER(driverId))
      return normalizeDriver(res.data?.data || res.data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  suspendDriver: async (driverId: string, payload: SuspendDriverInput): Promise<Driver> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.SUSPEND_DRIVER(driverId), payload)
      return normalizeDriver(res.data?.data || res.data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  reactivateDriver: async (driverId: string): Promise<Driver> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.REACTIVATE_DRIVER(driverId))
      return normalizeDriver(res.data?.data || res.data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  getOnboardingDocuments: async (driverId: string): Promise<DriverOnboardingDocumentsResponse> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.DOCUMENTS(driverId))
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  getDriverBankDetails: async (driverId: string): Promise<DriverBankDetails> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.DRIVER_BANK(driverId))
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  reviewDriverBank: async (
    driverId: string,
    payload: ReviewDriverBankInput
  ): Promise<DriverBankDetails> => {
    try {
      const res = await httpClient.patch(DRIVER_ENDPOINTS.DRIVER_BANK(driverId), payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  submitBatchReview: async (payload: BatchReviewSubmitInput): Promise<BatchReviewResponse> => {
    try {
      const res = await httpClient.post(DRIVER_ENDPOINTS.SUBMIT_REVIEW(payload.driverId), payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },
}
