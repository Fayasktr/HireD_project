import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { DRIVER_ENDPOINTS } from './Endpoints'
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
  DriverAvailabilityData,
  LeaveRequestListResponse,
  LeaveRequestRecord,
  ReviewLeaveRequestInput,
  SetFirstWeekAvailabilityInput,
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

  const profileImageUrl =
    (typeof r.profileImageUrl === 'string' && r.profileImageUrl.trim()) ||
    (typeof r.avatar === 'string' && r.avatar.trim()) ||
    (typeof r.avatarUrl === 'string' && r.avatarUrl.trim()) ||
    (typeof r.imageUrl === 'string' && r.imageUrl.trim()) ||
    null

  const unavailableDates = Array.isArray(r.unavailableDates)
    ? (r.unavailableDates as unknown[]).map(String)
    : []
  const tripAssignedDates = Array.isArray(r.tripAssignedDates)
    ? (r.tripAssignedDates as unknown[]).map(String)
    : []
  const completedTripsCount = (r.fleetStats as { completedTripsCount?: unknown } | null)?.completedTripsCount

  const rawAssigned =
    (Array.isArray(r.assignedRegions) && r.assignedRegions) ||
    (Array.isArray(r.regions) && r.regions) ||
    (Array.isArray(r.operatingRegions) && r.operatingRegions) ||
    (Array.isArray(r.interestedRegions) && r.interestedRegions) ||
    []

  const assignedRegions: string[] = []
  for (const item of rawAssigned) {
    if (typeof item === 'string' && item.trim()) {
      assignedRegions.push(item.trim())
    } else if (item && typeof item === 'object') {
      const obj = item as Record<string, unknown>
      if (typeof obj.regionId === 'string' && obj.regionId.trim()) {
        assignedRegions.push(obj.regionId.trim())
      } else if (typeof obj.id === 'string' && obj.id.trim()) {
        assignedRegions.push(obj.id.trim())
      } else if (typeof obj.name === 'string' && obj.name.trim()) {
        assignedRegions.push(obj.name.trim())
      } else if (obj.region && typeof obj.region === 'object') {
        const sub = obj.region as Record<string, unknown>
        if (typeof sub.name === 'string' && sub.name.trim()) {
          assignedRegions.push(sub.name.trim())
        } else if (typeof sub.id === 'string' && sub.id.trim()) {
          assignedRegions.push(sub.id.trim())
        }
      }
    }
  }

  if (typeof r.regionId === 'string' && r.regionId.trim() && !assignedRegions.includes(r.regionId.trim())) {
    assignedRegions.unshift(r.regionId.trim())
  }

  return {
    ...r,
    fullName,
    driverCode: (typeof r.driverCode === 'string' && r.driverCode) || 'DRV',
    status: (r.status as Driver['status']) || 'PENDING_REVIEW',
    profileImageUrl,
    unavailableDates,
    tripAssignedDates,
    totalTrips: typeof completedTripsCount === 'number' ? completedTripsCount : r.totalTrips,
    assignedRegions:
      assignedRegions.length > 0
        ? assignedRegions
        : Array.isArray(r.assignedRegions)
        ? (r.assignedRegions as string[])
        : undefined,
    regionId: typeof r.regionId === 'string' ? r.regionId : assignedRegions[0] || null,
  } as Driver
}

const inFlightDriverRequests = new Map<string, Promise<DriverListResponse>>()

export const driverApi = {
  getDrivers: async (params?: DriverListParams): Promise<DriverListResponse> => {
    const key = JSON.stringify(params || {})
    const existing = inFlightDriverRequests.get(key)
    if (existing) {
      return existing
    }

    const promise = (async () => {
      try {
        const res = await httpClient.get(DRIVER_ENDPOINTS.ROSTER, { params })
        const data = res.data?.data || res.data
        const rawDrivers = data?.items || data?.drivers || (Array.isArray(data) ? data : [])
        const items = rawDrivers.map(normalizeDriver)
        const rawSummary = (data?.summary || {}) as Record<string, unknown>

        return {
          items,
          pagination: data?.pagination || {
            page: params?.page || 1,
            limit: params?.limit || items.length,
            total: data?.total ?? items.length,
            totalPages: data?.totalPages ?? 1,
          },
          summary: {
            ...rawSummary,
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
                : typeof data?.summary?.pending_verification === 'number'
                ? data.summary.pending_verification
                : items.filter((d: Driver) => d.status === 'PENDING_REVIEW' || d.status === 'PENDING_ONBOARDING').length,
            pending_verification:
              typeof rawSummary.pending_verification === 'number'
                ? (rawSummary.pending_verification as number)
                : undefined,
            on_boardings:
              typeof rawSummary.on_boardings === 'number'
                ? (rawSummary.on_boardings as number)
                : undefined,
            're-uploads':
              typeof rawSummary['re-uploads'] === 'number'
                ? (rawSummary['re-uploads'] as number)
                : undefined,
          },
        }
      } catch (err) {
        throw toApiError(err)
      } finally {
        inFlightDriverRequests.delete(key)
      }
    })()

    inFlightDriverRequests.set(key, promise)
    return promise
  },

  getOnboardingApplications: async (
    params?: DriverListParams
  ): Promise<DriverOnboardingListResponse> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.ONBOARDING, { params })
      const data = res.data?.data || res.data
      const rawDrivers = data?.items || data?.drivers || (Array.isArray(data) ? data : [])
      const items = rawDrivers.map(normalizeDriver)
      const rawSummary = (data?.summary || {}) as Record<string, unknown>

      const pendingVerification =
        typeof rawSummary.pending_verification === 'number'
          ? (rawSummary.pending_verification as number)
          : typeof rawSummary.totalVerificationPending === 'number'
          ? (rawSummary.totalVerificationPending as number)
          : typeof rawSummary.pendingReview === 'number'
          ? (rawSummary.pendingReview as number)
          : items.filter((d: Driver) => d.status === 'PENDING_REVIEW').length

      const onBoardings =
        typeof rawSummary.on_boardings === 'number'
          ? (rawSummary.on_boardings as number)
          : typeof rawSummary.newOnboardings === 'number'
          ? (rawSummary.newOnboardings as number)
          : typeof rawSummary.pendingOnboarding === 'number'
          ? (rawSummary.pendingOnboarding as number)
          : typeof rawSummary.totalOnboarding === 'number'
          ? (rawSummary.totalOnboarding as number)
          : items.filter((d: Driver) => d.status === 'PENDING_ONBOARDING').length

      const reUploads =
        typeof rawSummary['re-uploads'] === 'number'
          ? (rawSummary['re-uploads'] as number)
          : typeof rawSummary['re_uploads'] === 'number'
          ? (rawSummary['re_uploads'] as number)
          : typeof rawSummary.reuploads === 'number'
          ? (rawSummary.reuploads as number)
          : typeof rawSummary.reuploadPending === 'number'
          ? (rawSummary.reuploadPending as number)
          : typeof rawSummary.correctionsNeeded === 'number'
          ? (rawSummary.correctionsNeeded as number)
          : items.filter((d: Driver) =>
              d.documents?.some((doc) => doc.status === 'REJECTED')
            ).length

      const totalOnboarding =
        typeof rawSummary.totalOnboarding === 'number'
          ? (rawSummary.totalOnboarding as number)
          : onBoardings

      const activatedCount =
        typeof rawSummary.activatedCount === 'number'
          ? (rawSummary.activatedCount as number)
          : items.filter((d: Driver) => d.status === 'ACTIVE').length

      return {
        items,
        pagination: data?.pagination || {
          page: params?.page || 1,
          limit: params?.limit || items.length,
          total: data?.total ?? items.length,
          totalPages: data?.totalPages ?? 1,
        },
        summary: {
          ...rawSummary,
          totalOnboarding,
          pendingReview: pendingVerification,
          pendingOnboarding: onBoardings,
          correctionsNeeded: reUploads,
          activatedCount,
          totalVerificationPending: pendingVerification,
          newOnboardings: onBoardings,
          reuploadPending: reUploads,
          pending_verification: pendingVerification,
          on_boardings: onBoardings,
          're-uploads': reUploads,
        },
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getDriverById: async (id: string): Promise<Driver> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.DRIVER_BY_ID(id))
      const detail = res.data?.data || res.data
      const driver = normalizeDriver(detail?.driver || detail)
      return {
        ...driver,
        totalTrips: detail?.fleetReadiness?.totalTripsCount ?? driver.totalTrips,
        completedTrips: detail?.fleetReadiness?.totalCompletedTripsCount ?? driver.completedTrips,
        ongoingTrips: detail?.fleetReadiness?.activeOngoingTripsCount ?? driver.ongoingTrips,
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  updateDriverProfile: async (
    driverId: string,
    payload: {
      driverType: string
      monthlySalary?: number | string | null
      salaryPayoutPercent?: number | string
    }
  ): Promise<Driver> => {
    try {
      const res = await httpClient.patch(DRIVER_ENDPOINTS.UPDATE_DRIVER_PROFILE(driverId), payload)
      const data = res.data?.data || res.data
      return normalizeDriver(data?.driver || data)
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
      const raw = res.data?.data || res.data
      const profileImageUrl =
        (typeof raw?.profileImageUrl === 'string' && raw.profileImageUrl.trim()) ||
        (typeof raw?.driver?.profileImageUrl === 'string' && raw.driver.profileImageUrl.trim()) ||
        null
      const driver = raw?.driver ? normalizeDriver(raw.driver) : undefined
      if (driver && profileImageUrl && !driver.profileImageUrl) {
        driver.profileImageUrl = profileImageUrl
      }
      return {
        ...raw,
        profileImageUrl,
        driver: driver || (raw?.driver ? normalizeDriver(raw.driver) : undefined),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getDriverBankDetails: async (driverId: string): Promise<DriverBankDetails | null> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.DRIVER_BANK(driverId))
      return res.data?.data || res.data
    } catch (err) {
      const apiErr = toApiError(err)
      if (apiErr.status === 404) return null
      throw apiErr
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
      const { driverId, reviews, bankDocument, autoActivate = true } = payload
      const body: Record<string, unknown> = {
        autoActivate,
        reviews,
      }
      if (bankDocument) {
        body.bankDocument = {
          status: bankDocument.status,
          ...(bankDocument.rejectionReason ? { rejectionReason: bankDocument.rejectionReason } : {}),
        }
      }
      const res = await httpClient.post(DRIVER_ENDPOINTS.SUBMIT_REVIEW(driverId), body)
      const raw = res.data?.data || res.data
      const profileImageUrl =
        (typeof raw?.profileImageUrl === 'string' && raw.profileImageUrl.trim()) ||
        (typeof raw?.driver?.profileImageUrl === 'string' && raw.driver.profileImageUrl.trim()) ||
        null
      const driver = raw?.driver ? normalizeDriver(raw.driver) : undefined
      if (driver && profileImageUrl && !driver.profileImageUrl) {
        driver.profileImageUrl = profileImageUrl
      }
      return {
        ...raw,
        profileImageUrl,
        driver: driver || raw?.driver,
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getDriverAvailability: async (driverId: string): Promise<DriverAvailabilityData> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.DRIVER_AVAILABILITY(driverId))
      const raw = res.data?.data || res.data
      return {
        driverId: (typeof raw?.driverId === 'string' && raw.driverId) || driverId,
        driverCode: typeof raw?.driverCode === 'string' ? raw.driverCode : undefined,
        unavailableDates: Array.isArray(raw?.unavailableDates)
          ? raw.unavailableDates.map(String)
          : [],
        tripAssignedDates: Array.isArray(raw?.tripAssignedDates)
          ? raw.tripAssignedDates.map(String)
          : [],
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getLeaveRequests: async (params?: { page?: number; limit?: number; regionId?: string }): Promise<LeaveRequestListResponse> => {
    try {
      const res = await httpClient.get(DRIVER_ENDPOINTS.LEAVE_REQUESTS, { params })
      const data = res.data?.data || res.data
      return {
        items: Array.isArray(data?.items) ? data.items : [],
        pagination: data?.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 },
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  reviewLeaveRequest: async (id: string, input: ReviewLeaveRequestInput): Promise<LeaveRequestRecord> => {
    try {
      const res = await httpClient.patch(DRIVER_ENDPOINTS.REVIEW_LEAVE_REQUEST(id), input)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  setFirstWeekAvailability: async (input: SetFirstWeekAvailabilityInput): Promise<void> => {
    try {
      await httpClient.put(DRIVER_ENDPOINTS.FIRST_WEEK_AVAILABILITY, input)
    } catch (err) {
      throw toApiError(err)
    }
  },
}
