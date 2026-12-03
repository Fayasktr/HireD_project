import { HTTP_STATUS } from '@/Lib/Constants'
import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { TRIP_ENDPOINTS } from './Endpoints'
import type {
  Trip,
  CreateTripInput,
  TripsSummary,
  TripStatus,
  VehicleRequirementType,
  TripCategory,
  EditPreStartTripInput,
  EditTripAmountInput,
  EditTripAmountResponse,
  CreateBackdatedTripInput,
  BackdatedReviewItem,
  PendingBackdatedReviewsResponse,
} from '../Types'

export function normalizeTrip(raw: unknown): Trip {
  if (!raw || typeof raw !== 'object') {
    return raw as Trip
  }
  const r = raw as Record<string, unknown>
  const isDto = r.route !== undefined || r.timing !== undefined || r.company !== undefined
  if (!isDto) {
    return raw as Trip
  }

  const company = (r.company && typeof r.company === 'object' ? r.company : {}) as Record<string, unknown>
  const driver = (r.driver || {}) as Record<string, unknown>
  const vehicle = (r.vehicle || {}) as Record<string, unknown>
  const route = (r.route || {}) as Record<string, unknown>
  const timing = (r.timing || {}) as Record<string, unknown>
  const contact = (r.contact || {}) as Record<string, unknown>
  const categoryView = (r.categoryView || null) as Trip['categoryView']
  const b2cView = categoryView?.b2cDetails ?? null
  const returnView = categoryView?.returnDetails ?? null
  const rawB2cDetail = (r.b2cDetail || null) as Record<string, unknown> | null
  const b2cDetail: Record<string, unknown> | null = rawB2cDetail
    ? rawB2cDetail
    : b2cView
      ? {
          customerName: b2cView.customerName ?? '',
          customerPhone: b2cView.customerPhone ?? '',
          customerEmail: b2cView.customerEmail ?? null,
          extraContactPhone: b2cView.extraContactPhone ?? null,
          trackingToken: b2cView.trackingToken ?? null,
        }
      : null
  const pickupCoords = (route.pickupCoordinates || {}) as Record<string, unknown>
  const destCoords = (route.destinationCoordinates || {}) as Record<string, unknown>

  const statusMap: Record<string, Trip['status']> = {
    ONGOING: 'STARTED',
    DRIVER_REACHED_DESTINATION: 'STARTED',
    ISSUE_IN_BETWEEN_TRIP: 'STARTED',
    ASSIGNED: 'ASSIGNED',
    DRIVER_REACHED_PICKUP: 'ASSIGNED',
    CLOSED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
    FAILED: 'FAILED',
    INTERRUPTED: 'INTERRUPTED',
    UNASSIGNED: 'UNASSIGNED',
  }

  const commercial = (r.commercial || {}) as Record<string, unknown>
  const odometer = (r.odometerVerification || {}) as Record<string, unknown>

  const rawStatus = String(r.status || 'UNASSIGNED')
  const status: Trip['status'] = statusMap[rawStatus] || (driver.id ? 'ASSIGNED' : 'UNASSIGNED')

  const entityType: Trip['entityType'] =
    (r.entityType as 'B2B' | 'B2C') ||
    (categoryView?.entityType as 'B2B' | 'B2C' | undefined) ||
    (b2cDetail ? 'B2C' : 'B2B')
  const b2cType: Trip['b2cType'] =
    (r.b2cType as 'ONE_WAY' | 'ROUND_TRIP') ||
    (categoryView?.b2cType as 'ONE_WAY' | 'ROUND_TRIP' | null | undefined) ||
    b2cView?.b2cType ||
    null
  const resolvedCategory =
    (r.category as TripCategory | undefined) ||
    (categoryView?.category as TripCategory | undefined) ||
    (entityType === 'B2C' ? undefined : 'DELIVERY')
  const yardReceiverOtp =
    (r.yardReceiverOtp as string | null | undefined) ?? returnView?.yardReceiverOtp ?? null
  const b2cLinkOtp =
    (r.b2cLinkOtp as string | null | undefined) ?? b2cView?.b2cLinkOtp ?? null
  const resolvedOtpCode = String(
    entityType === 'B2C'
      ? (b2cLinkOtp || r.dropOtp || r.otpCode || '')
      : resolvedCategory === 'RETURN'
        ? (yardReceiverOtp || r.dropOtp || r.otpCode || '')
        : (r.dropOtp || r.otpCode || ''),
  )

  const resolvedClientName = String(
    company.name ||
    (typeof r.company === 'string' ? r.company : '') ||
    r.clientName ||
    (b2cDetail?.customerName ? `${b2cDetail.customerName} (Retail)` : '') ||
    ''
  )
  const resolvedContactName = String(
    contact.name ||
    company.contactPerson ||
    contact.contactName ||
    r.contactPersonName ||
    b2cDetail?.customerName ||
    ''
  )
  const resolvedContactPhone = String(
    contact.phone ||
    company.contactPhone ||
    contact.contactPhone ||
    r.contactPersonPhone ||
    b2cDetail?.customerPhone ||
    ''
  )
  const resolvedContactEmail =
    (contact.email as string | null | undefined) ??
    (r.contactEmail as string | null | undefined) ??
    (b2cDetail?.customerEmail as string | null | undefined) ??
    null
  const rawAdditionalPhones = Array.isArray(contact.additionalPhones)
    ? contact.additionalPhones
    : Array.isArray(r.additionalPhones)
      ? r.additionalPhones
      : []
  const resolvedAdditionalPhones = rawAdditionalPhones.filter(
    (p): p is string => typeof p === 'string' && p.trim().length > 0,
  )

  return {
    id: String(r.id ?? ''),
    tripCode: String(r.code || r.tripCode || ''),
    orderCode: (r.orderCode as string) || undefined,
    orderId: typeof r.orderId === 'string' ? r.orderId : null,
    operationalStatus: rawStatus === 'STARTED' ? 'ONGOING' : rawStatus,
    orderStatus: typeof r.orderStatus === 'string' ? r.orderStatus : null,
    recoveryOrderId: typeof r.recoveryOrderId === 'string' ? r.recoveryOrderId : null,
    requiresRescueDriver: r.requiresRescueDriver === true,
    clientName: resolvedClientName,
    contactPersonName: resolvedContactName,
    contactPersonPhone: resolvedContactPhone,
    contactEmail: resolvedContactEmail,
    additionalPhones: resolvedAdditionalPhones,
    billingReference: (r.billingReference as string | null) ?? null,
    pickupAddress: String(route.pickupAddress || r.pickupAddress || ''),
    pickupLatitude: Number(pickupCoords.latitude ?? r.pickupLatitude ?? 0),
    pickupLongitude: Number(pickupCoords.longitude ?? r.pickupLongitude ?? 0),
    dropAddress: String(route.dropAddress || r.dropAddress || ''),
    dropLatitude: Number(destCoords.latitude ?? r.dropLatitude ?? 0),
    dropLongitude: Number(destCoords.longitude ?? r.dropLongitude ?? 0),
    scheduledDatetime: String(timing.scheduledAt || r.scheduledAt || r.scheduledDatetime || new Date().toISOString()),
    vehicleType: (vehicle.vehicleNeeded || r.vehicleType || 'Car') as VehicleRequirementType,
    vehicleName: (vehicle.model as string) || (r.vehicleName as string) || null,
    vehicleNumber: (vehicle.registrationNumber as string) || (r.vehicleNumber as string) || null,
    transmission: (vehicle.transmission || r.transmission || 'MANUAL') as Trip['transmission'],
    tripAmount: Number(r.tripAmount ?? commercial.tripAmount ?? r.fare ?? 0),
    driverSplitPercent:
      r.driverSplitPercent != null
        ? Number(r.driverSplitPercent)
        : commercial.driverSplitPercent != null
          ? Number(commercial.driverSplitPercent)
          : undefined,
    driverShareAmount: Number(r.driverShareAmount ?? commercial.walletCreditAmount ?? 0),
    companyShareAmount:
      r.companyShareAmount != null
        ? Number(r.companyShareAmount)
        : commercial.tripAmount != null && commercial.walletCreditAmount != null
          ? Number(commercial.tripAmount) - Number(commercial.walletCreditAmount)
          : undefined,
    status,
    isDashboardDelayed: r.isDashboardDelayed === true,
    otpCode: resolvedOtpCode,
    yardReceiverOtp,
    b2cLinkOtp,
    driverId: (driver.id as string) || (r.driverId as string) || null,
    driverName: (driver.fullName as string) || (driver.name as string) || (r.driverName as string) || null,
    driverPhone: (driver.phone as string) || (r.driverPhone as string) || null,
    driverVehicleNumber: (vehicle.registrationNumber as string) || (r.driverVehicleNumber as string) || null,
    driverType: (driver.driverType as string) || (r.driverType as string) || null,
    outsourcedAmount: r.outsourcedAmount != null ? Number(r.outsourcedAmount) : (r.outsourcedShare != null ? Number(r.outsourcedShare) : null),
    isHeldForReview: r.isHeldForReview === true,
    outsourcedShareStatus: r.outsourcedShareStatus as Trip['outsourcedShareStatus'],
    configuredByAdminId: (r.configuredByAdminId as string) || null,
    configuredByAdminName: (r.configuredByAdminName as string) || null,
    assignedAt: (r.assignedAt as string) || (timing.scheduledAt as string) || null,
    startedAt: (timing.startedAt as string) || (r.startedAt as string) || null,
    closedAt: (r.closedAt as string) || null,
    entityType,
    b2cType,
    b2cDetail: b2cDetail as Trip['b2cDetail'],
    pickupRegionId: (r.pickupRegionId as string | null) ?? null,
    isEditable: typeof r.isEditable === 'boolean' ? r.isEditable : undefined,
    isAmountEditable: r.isAmountEditable !== undefined ? Boolean(r.isAmountEditable) : true,
    amountEditLockReason: (r.amountEditLockReason as string | null) ?? null,
    category: resolvedCategory,
    otpRequired:
      r.otpRequired !== undefined
        ? Boolean(r.otpRequired)
        : categoryView?.otpRequired !== undefined
          ? Boolean(categoryView.otpRequired)
          : true,
    customChecklistConfig: Array.isArray(r.customChecklistConfig)
      ? (r.customChecklistConfig as Trip['customChecklistConfig'])
      : undefined,
    isBackdated: Boolean(r.isBackdated),
    manualEvidence: Boolean(r.manualEvidence),
    reviewStatus: (r.reviewStatus as Trip['reviewStatus']) || (r.isBackdated ? 'PENDING_REVIEW' : undefined),
    justification: (r.justification as string | null) || null,
    notes: (r.notes as string | null) ?? null,
    startOdometerReading:
      r.startOdometerReading != null
        ? Number(r.startOdometerReading)
        : odometer.startOdometerReading != null
          ? Number(odometer.startOdometerReading)
          : null,
    endOdometerReading:
      r.endOdometerReading != null
        ? Number(r.endOdometerReading)
        : odometer.endOdometerReading != null
          ? Number(odometer.endOdometerReading)
          : null,
    completedAt: (timing.completedAt as string) || (r.completedAt as string) || null,
    endedAt: (r.endedAt as string) || null,
    payoutStatus: (commercial.payoutStatus as string) || null,
    payoutHoldStatus: (commercial.payoutHoldStatus as string) || null,
    appliedDriverType: (commercial.appliedDriverType as string) || null,
    startSelfieVerified: typeof r.startSelfieVerified === 'boolean' ? r.startSelfieVerified : undefined,
    closeSelfieVerified: typeof r.closeSelfieVerified === 'boolean' ? r.closeSelfieVerified : undefined,
    evidence: (r.evidence as Trip['evidence']) ?? null,
    closure: (r.closure as Trip['closure']) ?? null,
    expenses: Array.isArray(r.expenses) ? (r.expenses as Trip['expenses']) : [],
    payoutSnapshot: (r.payoutSnapshot as Trip['payoutSnapshot']) ?? null,
    review: (r.review as Trip['review']) ?? null,
    concern: (r.concern as Trip['concern']) ?? null,
    categoryView: (r.categoryView as Trip['categoryView']) ?? null,
    createdAt: (r.createdAt as string) || new Date().toISOString(),
    updatedAt: (r.updatedAt as string) || new Date().toISOString(),
  }
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const inFlightTripRequests = new Map<string, Promise<{ data: Trip[]; total: number; page: number; limit: number }>>()
let inFlightSummaryPromise: Promise<TripsSummary> | null = null

export interface RecoveryAttempt {
  tripId: string
  tripCode: string
  status: string
  childRescueTrips: RecoveryAttempt[]
}

export const tripsApi = {
  async getTrips(params?: {
    driverId?: string
    search?: string
    status?: TripStatus
    delayed?: boolean
    page?: number
    limit?: number
    regionId?: string
    region?: string
    regions?: string
    entityType?: 'ALL' | 'B2B' | 'B2C'
    category?: TripCategory | 'ALL'
    b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | 'ALL'
    date?: string
    fromDate?: string
    toDate?: string
    includeCompleted?: boolean
    isBackdated?: boolean
  }): Promise<{ data: Trip[]; total: number; page: number; limit: number }> {
    const key = JSON.stringify(params || {})
    const existing = inFlightTripRequests.get(key)
    if (existing) {
      return existing
    }

    const promise = (async () => {
      try {
        const queryParams: Record<string, unknown> = {
          limit: params?.limit ?? 25,
          ...params,
        }
        // Omit legacy region strings so strict backend Zod query schemas never reject them
        delete queryParams.regions
        delete queryParams.region
        if (typeof queryParams.regionId === 'string') {
          const trimmed = queryParams.regionId.trim()
          if (UUID_REGEX.test(trimmed)) {
            queryParams.regionId = trimmed
          } else {
            delete queryParams.regionId
          }
        }
        if (params?.entityType === 'ALL') delete queryParams.entityType
        if (params?.category === 'ALL') delete queryParams.category
        if (params?.b2cType === 'ALL') delete queryParams.b2cType

        const res = await httpClient.get(TRIP_ENDPOINTS.TRIPS, { params: queryParams })
        const raw = res.data?.data || res.data
        const rawItems = raw?.trips || raw?.items || raw?.data || (Array.isArray(raw) ? raw : [])
        const data: Trip[] = rawItems.map(normalizeTrip)
        return {
          data,
          total: Number(raw?.pagination?.total ?? raw?.total ?? data.length),
          page: Number(raw?.pagination?.page ?? raw?.page ?? params?.page ?? 1),
          limit: Number(raw?.pagination?.limit ?? raw?.limit ?? queryParams.limit),
        }
      } catch (err) {
        throw toApiError(err)
      } finally {
        inFlightTripRequests.delete(key)
      }
    })()

    inFlightTripRequests.set(key, promise)
    return promise
  },

  async getTripsSummary(): Promise<TripsSummary> {
    if (inFlightSummaryPromise) {
      return inFlightSummaryPromise
    }

    inFlightSummaryPromise = (async () => {
      try {
        const res = await httpClient.get(TRIP_ENDPOINTS.SUMMARY)
        const data = res.data?.data || res.data
        const overview = data?.overview || data?.summary || data
        return {
          totalTrips: Number(data?.totalTrips ?? overview?.todayOrders ?? overview?.totalOngoing ?? 0),
          unassignedCount: Number(data?.unassignedCount ?? overview?.unassignedCount ?? 0),
          inTransitCount: Number(data?.inTransitCount ?? overview?.inTransitCount ?? overview?.totalOngoing ?? 0),
          completedTodayCount: Number(data?.completedTodayCount ?? overview?.completedToday ?? 0),
        }
      } catch (err) {
        throw toApiError(err)
      } finally {
        inFlightSummaryPromise = null
      }
    })()

    return inFlightSummaryPromise
  },

  async getTripById(id: string): Promise<Trip | null> {
    try {
      const res = await httpClient.get(TRIP_ENDPOINTS.TRIP(id))
      const data = res.data?.data || res.data
      const raw = data?.trip || data
      return raw ? normalizeTrip(raw) : null
    } catch (err) {
      throw toApiError(err)
    }
  },

  async createTrip(input: CreateTripInput): Promise<Trip> {
    try {
      const res = await httpClient.post(TRIP_ENDPOINTS.TRIPS, input)
      const data = res.data?.data || res.data
      return normalizeTrip(data?.trip || data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async assignDriver(params: {
    tripId: string
    driverId: string
    driverName?: string
    driverPhone?: string
    driverVehicleNumber?: string
    reason?: string
    opsOverrideConfirm?: boolean
  }): Promise<{ id: string }> {
    try {
      const res = await httpClient
        .post(TRIP_ENDPOINTS.ASSIGN(params.tripId), params)
        .catch(async (err) => {
          if (err?.response?.status === HTTP_STATUS.NOT_FOUND) {
            return httpClient.post(TRIP_ENDPOINTS.REASSIGN(params.tripId), {
              newDriverId: params.driverId,
              reason: params.reason || 'Operational driver assignment via dispatch desk',
              opsOverrideConfirm: params.opsOverrideConfirm,
            })
          }
          throw err
        })
      const data = res.data?.data || res.data
      return { id: data?.trip?.id ?? data?.tripId ?? data?.id ?? params.tripId }
    } catch (err) {
      throw toApiError(err)
    }
  },

  async updateOutsourcedShare(
    tripId: string,
    payload: { outsourcedAmount: number; notes?: string }
  ): Promise<{ reviewStage?: 'ADMIN_CONFIRMATION' | 'LEAD_HEAD_SIGN_OFF' | null }> {
    try {
      const res = await httpClient.patch(TRIP_ENDPOINTS.OUTSOURCED_SHARE(tripId), payload)
      return res.data?.data || res.data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async reassignTrip(params: {
    tripId: string
    driverId: string
    reason?: string
  }): Promise<Trip> {
    try {
      const res = await httpClient.post(TRIP_ENDPOINTS.REASSIGN(params.tripId), {
        newDriverId: params.driverId,
        reason: params.reason || 'Driver reassignment requested by operations desk',
      })
      const data = res.data?.data || res.data
      return normalizeTrip(data?.trip || data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getRecoveryHistory(orderId: string): Promise<{ orderCode: string; rootTrip: RecoveryAttempt | null }> {
    const res = await httpClient.get(`/api/v1/staff/orders/${encodeURIComponent(orderId)}/recovery-tree`)
    return res.data.data
  },

  async listReplacementVehicles(tripId: string): Promise<Array<{ id: string; registrationNumber: string; makeAndModel: string }>> {
    const res = await httpClient.get(`${TRIP_ENDPOINTS.TRIP(tripId)}/replacement-vehicles`)
    return res.data?.data ?? []
  },

  async runRecovery(
    tripId: string,
    action: 'interrupt' | 'fail' | 'cancel' | 'recover' | 'cancel-order' | 'replace-vehicle' | 'regenerate-otp',
    payload: Record<string, string | number | boolean>,
    orderId?: string | null,
  ): Promise<{ rescueTripId?: string }> {
    try {
      const url = action === 'regenerate-otp'
        ? `/api/v1/staff/orders/${encodeURIComponent(orderId ?? '')}/otp/regenerate`
        : `${TRIP_ENDPOINTS.TRIP(tripId)}/${action}`
      const res = action === 'replace-vehicle'
        ? await httpClient.patch(url, payload)
        : await httpClient.post(url, payload)
      return res.data?.data ?? {}
    } catch (err) {
      throw toApiError(err)
    }
  },

  async cancelTrip(tripId: string, payload?: { dispositionCode?: string; notes?: string }): Promise<Trip> {
    try {
      const body = {
        dispositionCode: payload?.dispositionCode || 'CLIENT_REQUEST',
        ...(payload?.notes ? { notes: payload.notes } : {}),
      }
      const res = await httpClient.post(TRIP_ENDPOINTS.CANCEL(tripId), body)
      const data = res.data?.data || res.data
      return normalizeTrip(data?.trip || data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  createTripFromOrder(
    order: {
      id: string
      orderCode: string
      companyName: string
      contactName?: string | null
      contactPhone?: string | null
      pickupAddress: string
      pickupLatitude?: number
      pickupLongitude?: number
      dropAddress: string
      dropLatitude?: number
      dropLongitude?: number
      scheduledDate?: string
      scheduledTime?: string
      vehicleNeeded?: string
      fare?: number | null
    },
    driver?: {
      id: string
      fullName: string
      phone?: string
      vehiclePlate?: string | null
    } | null
  ): Trip {
    const tripAmount = order.fare || 0
    const now = new Date().toISOString()
    const scheduledDatetime = order.scheduledDate
      ? `${order.scheduledDate}T${order.scheduledTime || '09:00'}:00.000Z`
      : now

    return {
      id: `trip-from-${order.id}`,
      tripCode: `TRP-${order.orderCode || order.id}`,
      orderCode: order.orderCode,
      clientName: order.companyName,
      contactPersonName: order.contactName || '',
      contactPersonPhone: order.contactPhone || '',
      billingReference: null,
      pickupAddress: order.pickupAddress,
      pickupLatitude: order.pickupLatitude || 0,
      pickupLongitude: order.pickupLongitude || 0,
      dropAddress: order.dropAddress,
      dropLatitude: order.dropLatitude || 0,
      dropLongitude: order.dropLongitude || 0,
      scheduledDatetime,
      vehicleType: (order.vehicleNeeded as unknown as Trip['vehicleType']) || 'Car',
      tripAmount,
      driverSplitPercent: 0,
      driverShareAmount: 0,
      companyShareAmount: 0,
      status: driver ? 'ASSIGNED' : 'UNASSIGNED',
      otpCode: '',
      driverId: driver ? driver.id : null,
      driverName: driver ? driver.fullName : null,
      driverPhone: driver ? driver.phone : null,
      driverVehicleNumber: driver ? (driver.vehiclePlate || null) : null,
      assignedAt: driver ? now : null,
      createdAt: now,
      updatedAt: now,
    }
  },

  async editPreStartTrip(id: string, payload: EditPreStartTripInput): Promise<Trip> {
    try {
      const res = await httpClient.patch(TRIP_ENDPOINTS.EDIT_PRESTART(id), payload)
      const data = res.data?.data || res.data
      return normalizeTrip(data?.trip || data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async editTripAmount(id: string, payload: EditTripAmountInput): Promise<EditTripAmountResponse> {
    try {
      const res = await httpClient.patch(TRIP_ENDPOINTS.EDIT_AMOUNT(id), payload)
      return (res.data?.data || res.data) as EditTripAmountResponse
    } catch (err) {
      throw toApiError(err)
    }
  },

  async createBackdatedTrip(payload: CreateBackdatedTripInput): Promise<BackdatedReviewItem> {
    try {
      const res = await httpClient.post(TRIP_ENDPOINTS.OFFLINE_TRIP, payload)
      return (res.data?.data || res.data) as BackdatedReviewItem
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getPendingBackdatedReviews(params?: { page?: number; limit?: number }): Promise<PendingBackdatedReviewsResponse> {
    try {
      const res = await httpClient.get(TRIP_ENDPOINTS.PENDING_REVIEWS, { params })
      const raw = res.data?.data || res.data
      const rawItems = Array.isArray(raw?.items) ? raw.items : Array.isArray(raw) ? raw : []
      return {
        items: rawItems.map((it: Record<string, unknown>) => {
          const driver = (it.driver || {}) as Record<string, unknown>
          return {
            id: String(it.id || ''),
            code: String(it.code || ''),
            status: String(it.status || ''),
            isBackdated: Boolean(it.isBackdated),
            manualEvidence: Boolean(it.manualEvidence),
            reviewStatus: (it.reviewStatus as 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED') || 'PENDING_REVIEW',
            creatorAdminId: (it.creatorAdminId as string) || null,
            backdatedApprovedById: (it.backdatedApprovedById as string) || null,
            backdatedRejectedById: (it.backdatedRejectedById as string) || null,
            justification: (it.justification as string) || null,
            rejectionReason: (it.rejectionReason as string) || null,
            evidencePhotos: Array.isArray(it.evidencePhotos) ? (it.evidencePhotos as string[]) : [],
            scheduledAt: String(it.scheduledAt || ''),
            startOdometerReading: it.startOdometerReading != null ? Number(it.startOdometerReading) : null,
            endOdometerReading: it.endOdometerReading != null ? Number(it.endOdometerReading) : null,
            odometerDistanceKm: it.odometerDistanceKm != null ? Number(it.odometerDistanceKm) : null,
            vehicleNeeded: String(it.vehicleNeeded || ''),
            driver: {
              id: String(driver.id || ''),
              driverCode: String(driver.driverCode || driver.code || ''),
              fullName: String(driver.fullName || driver.name || ''),
            },
            createdAt: String(it.createdAt || new Date().toISOString()),
          }
        }),
        pagination: {
          total: Number(raw?.pagination?.total ?? raw?.total ?? rawItems.length),
          page: Number(raw?.pagination?.page ?? params?.page ?? 1),
          limit: Number(raw?.pagination?.limit ?? params?.limit ?? 20),
          totalPages: Number(raw?.pagination?.totalPages ?? 1),
        },
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  async approveBackdatedTrip(id: string): Promise<void> {
    try {
      await httpClient.post(TRIP_ENDPOINTS.APPROVE_OFFLINE(id))
    } catch (err) {
      throw toApiError(err)
    }
  },

  async rejectBackdatedTrip(id: string, reason: string): Promise<void> {
    try {
      await httpClient.post(TRIP_ENDPOINTS.REJECT_OFFLINE(id), { reason })
    } catch (err) {
      throw toApiError(err)
    }
  },
}
