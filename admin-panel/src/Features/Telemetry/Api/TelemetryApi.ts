/* eslint-disable @typescript-eslint/no-explicit-any */
import { httpClient } from '@/Lib/Http/Client'
import { TELEMETRY_ENDPOINTS } from './Endpoints'
import { formatConcernRemark } from '../Utils/FormatRemark'
import type {
  LiveTripsResponse,
  LiveTripsQueryParams,
  LiveTrip,
  DelaySeverity,
  LiveTripConcern,
  DriverConcernItem,
  ConcernsResponse,
  ConcernsQueryParams,
  ConcernType,
  ConcernReason,
  ConcernStatus,
} from '../Types'

export function normalizeLiveTrip(raw: any): LiveTrip {
  if (!raw || typeof raw !== 'object') {
    return {
      id: '',
      code: '',
      orderId: '',
      orderCode: '',
      status: 'ONGOING',
      company: 'Corporate Client',
      routeShortLabel: 'Route',
      vehicleNeeded: 'van',
      origin: { address: 'Origin Depot', latitude: 10.0, longitude: 76.3 },
      destination: { address: 'Destination Hub', latitude: 10.2, longitude: 76.5 },
      driver: {
        id: '',
        driverCode: '',
        fullName: 'Assigned Driver',
        phone: '+91 90000 00000',
        district: 'Ernakulam',
        vehicleType: 'van',
        vehicleNumber: 'KL-07-XX-0000',
      },
      telemetry: {
        lastKnownLatitude: 10.0,
        lastKnownLongitude: 76.3,
        lastReportedAt: new Date().toISOString(),
        startedAt: new Date().toISOString(),
        scheduledAt: new Date().toISOString(),
        expectedCompletionAt: new Date(Date.now() + 45 * 60000).toISOString(),
        elapsedMinutes: 0,
        etaMinutes: 45,
        distanceKm: 25,
        delayMinutes: 0,
        isDelayed: false,
        delaySeverity: 'ON_TIME',
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
  }

  // Company: string or object { id, name }
  const companyName =
    typeof raw.company === 'string'
      ? raw.company
      : raw.company?.name || raw.company?.companyName || 'Corporate Client'

  // Route / Origin / Destination
  const pickupAddr = raw.origin?.address || raw.route?.pickupAddress || 'Origin Depot'
  const dropAddr = raw.destination?.address || raw.route?.dropAddress || 'Destination Hub'

  const pickupLat =
    Number(raw.origin?.latitude ?? raw.route?.pickupCoordinates?.latitude ?? 10.0) || 10.0
  const pickupLng =
    Number(raw.origin?.longitude ?? raw.route?.pickupCoordinates?.longitude ?? 76.3) || 76.3
  const destLat =
    Number(raw.destination?.latitude ?? raw.route?.destinationCoordinates?.latitude ?? 10.2) || 10.2
  const destLng =
    Number(raw.destination?.longitude ?? raw.route?.destinationCoordinates?.longitude ?? 76.5) || 76.5

  const routeShortLabel =
    raw.routeShortLabel ||
    raw.route?.routeShortLabel ||
    `${pickupAddr.split(',')[0]} → ${dropAddr.split(',')[0]}`

  // Vehicle
  const vehicleNumber =
    raw.driver?.vehicleNumber ||
    raw.vehicle?.registrationNumber ||
    raw.vehicleNumber ||
    'KL-07-XX-0000'
  const vehicleType =
    raw.driver?.vehicleType ||
    raw.vehicle?.vehicleNeeded ||
    raw.vehicleNeeded ||
    (Array.isArray(raw.driver?.vehicleTypes) ? raw.driver.vehicleTypes[0] : 'van') ||
    'van'
  const vehicleModel =
    raw.driver?.vehicleModel || raw.vehicle?.model || raw.vehicleModel || undefined

  // Driver
  const driverFullName = raw.driver?.fullName || 'Assigned Driver'
  const driverPhone = raw.driver?.phone || '+91 90000 00000'
  const driverDistrict = raw.driver?.district || 'Ernakulam'

  // Timing & Telemetry calculations
  const timing = raw.timing || {}
  const rawTelem = raw.telemetry || {}

  const scheduledAt = timing.scheduledAt || rawTelem.scheduledAt || raw.createdAt || new Date().toISOString()
  const startedAt = timing.startedAt || rawTelem.startedAt || raw.startedAt || scheduledAt
  const elapsedMinutes =
    timing.elapsedMinutes ??
    rawTelem.elapsedMinutes ??
    (startedAt ? Math.max(0, Math.floor((Date.now() - new Date(startedAt).getTime()) / 60000)) : 0)
  const etaMinutes = timing.etaMinutes ?? rawTelem.etaMinutes ?? 45

  const delayMinutes =
    rawTelem.delayMinutes ??
    Math.max(0, elapsedMinutes - etaMinutes)
  const isDelayed =
    timing.isDelayed ??
    rawTelem.isDelayed ??
    (delayMinutes > 0)

  let delaySeverity: DelaySeverity = 'ON_TIME'
  if (rawTelem.delaySeverity) {
    delaySeverity = rawTelem.delaySeverity
  } else if (delayMinutes > 30) {
    delaySeverity = 'CRITICAL'
  } else if (isDelayed || delayMinutes > 0) {
    delaySeverity = 'DELAYED'
  }

  const currentLat =
    rawTelem.lastKnownLatitude ??
    rawTelem.currentLatitude ??
    pickupLat
  const currentLng =
    rawTelem.lastKnownLongitude ??
    rawTelem.currentLongitude ??
    pickupLng

  // Concern details
  const rawConcern = raw.concern
  let concern: LiveTripConcern | null = null
  if (rawConcern) {
    const hasConcern =
      typeof rawConcern.hasConcern === 'boolean'
        ? rawConcern.hasConcern
        : typeof rawConcern.isPending === 'boolean'
        ? rawConcern.isPending
        : Boolean(raw.concernPending)

    if (hasConcern || rawConcern.reason || rawConcern.description) {
      concern = {
        id: String(rawConcern.id || `concern-${raw.id || '1'}`),
        hasConcern: true,
        type: rawConcern.type || (raw.status === 'ONGOING' ? 'EMERGENCY' : 'PRE_TRIP'),
        reason: rawConcern.reason || raw.concernReason || 'DISTRESS_ALERT',
        description: rawConcern.description || raw.concernDescription || 'Driver reported incident en route',
        status: rawConcern.status || 'PENDING_REVIEW',
        remark: rawConcern.remark ? formatConcernRemark(rawConcern.remark) : null,
        raisedAt: rawConcern.raisedAt || rawConcern.createdAt || raw.concernRaisedAt || new Date().toISOString(),
      }
    }
  } else if (raw.concernPending) {
    concern = {
      id: `concern-${raw.id || '1'}`,
      hasConcern: true,
      type: raw.status === 'ONGOING' ? 'EMERGENCY' : 'PRE_TRIP',
      reason: raw.concernReason || 'DISTRESS_ALERT',
      description: raw.concernDescription || 'Driver reported incident en route',
      status: 'PENDING_REVIEW',
      remark: null,
      raisedAt: raw.concernRaisedAt || new Date().toISOString(),
    }
  }

  return {
    id: String(raw.id || ''),
    code: String(raw.code || 'TRP-N/A'),
    orderId: String(raw.orderId || raw.order?.id || ''),
    orderCode: String(raw.orderCode || raw.order?.code || 'ORD-N/A'),
    status: 'ONGOING',
    company: companyName,
    routeShortLabel,
    vehicleNeeded: vehicleType,
    origin: {
      address: pickupAddr,
      latitude: pickupLat,
      longitude: pickupLng,
    },
    destination: {
      address: dropAddr,
      latitude: destLat,
      longitude: destLng,
    },
    driver: {
      id: String(raw.driver?.id || ''),
      driverCode: String(raw.driver?.driverCode || 'DRV-N/A'),
      fullName: driverFullName,
      phone: driverPhone,
      district: driverDistrict,
      vehicleType,
      vehicleNumber,
      vehicleModel,
    },
    telemetry: {
      lastKnownLatitude: currentLat,
      lastKnownLongitude: currentLng,
      lastReportedAt: rawTelem.lastReportedAt || rawTelem.lastPingAt || new Date().toISOString(),
      startedAt: startedAt || new Date().toISOString(),
      scheduledAt: scheduledAt || new Date().toISOString(),
      expectedCompletionAt:
        timing.expectedCompletionAt ||
        rawTelem.expectedCompletionAt ||
        new Date(Date.now() + etaMinutes * 60000).toISOString(),
      elapsedMinutes,
      etaMinutes,
      distanceKm: raw.route?.distanceKm ?? rawTelem.distanceKm ?? 25.0,
      delayMinutes,
      isDelayed,
      delaySeverity,
    },
    concern,
    notes: raw.notes || undefined,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  }
}

export function normalizeConcernItem(raw: any): DriverConcernItem {
  if (!raw || typeof raw !== 'object') {
    return {
      id: '',
      tripId: '',
      tripCode: 'TRP-N/A',
      tripStatus: 'ONGOING',
      companyName: 'Corporate Client',
      type: 'EMERGENCY',
      reason: 'OTHER',
      description: '',
      status: 'PENDING_REVIEW',
      remark: null,
      raisedAt: new Date().toISOString(),
      driver: {
        id: '',
        driverCode: 'DRV-N/A',
        fullName: 'Assigned Driver',
        phone: '+91 90000 00000',
        district: 'Ernakulam',
        vehicleType: 'van',
        vehicleNumber: 'KL-07-XX-0000',
      },
      route: {
        pickupAddress: 'Origin Depot',
        dropAddress: 'Destination Hub',
        scheduledAt: new Date().toISOString(),
      },
    }
  }

  const rawDriver = raw.driver || {}
  const rawRoute = raw.route || raw.trip?.route || {}

  return {
    id: String(raw.id || ''),
    tripId: String(raw.tripId || raw.trip?.id || ''),
    tripCode: String(raw.tripCode || raw.trip?.code || 'TRP-N/A'),
    tripStatus: raw.tripStatus || raw.trip?.status || (raw.type === 'PRE_TRIP' ? 'ASSIGNED' : 'ONGOING'),
    companyName: raw.companyName || raw.company?.name || raw.trip?.order?.company?.companyName || 'Corporate Client',
    type: raw.type === 'PRE_TRIP' ? 'PRE_TRIP' : 'EMERGENCY',
    reason: raw.reason || 'OTHER',
    description: String(raw.description || ''),
    status: raw.status || 'PENDING_REVIEW',
    remark: raw.remark ? formatConcernRemark(raw.remark) : null,
    acknowledgedAt: raw.acknowledgedAt ?? null,
    raisedAt: raw.raisedAt || raw.createdAt || new Date().toISOString(),
    latitude: raw.latitude !== null && raw.latitude !== undefined ? Number(raw.latitude) : null,
    longitude: raw.longitude !== null && raw.longitude !== undefined ? Number(raw.longitude) : null,
    driver: {
      id: String(rawDriver.id || ''),
      driverCode: String(rawDriver.driverCode || 'DRV-N/A'),
      fullName: String(rawDriver.fullName || 'Assigned Driver'),
      phone: String(rawDriver.phone || '+91 90000 00000'),
      district: String(rawDriver.district || 'Ernakulam'),
      vehicleType: String(rawDriver.vehicleType || 'van'),
      vehicleNumber: String(rawDriver.vehicleNumber || 'KL-07-XX-0000'),
      vehicleModel: rawDriver.vehicleModel || undefined,
    },
    route: {
      pickupAddress: String(rawRoute.pickupAddress || raw.trip?.pickupAddress || 'Origin Depot'),
      dropAddress: String(rawRoute.dropAddress || raw.trip?.dropAddress || 'Destination Hub'),
      scheduledAt: rawRoute.scheduledAt || raw.trip?.scheduledAt || new Date().toISOString(),
    },
  }
}

export function normalizeConcernsResponse(raw: any): ConcernsResponse {
  if (!raw || typeof raw !== 'object') {
    return {
      success: true,
      concerns: [],
      summary: {
        totalConcerns: 0,
        pendingCount: 0,
        emergencyCount: 0,
        preTripCount: 0,
        approvedCount: 0,
        rejectedCount: 0,
      },
      pagination: {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
      },
    }
  }

  const rawConcerns = Array.isArray(raw.concerns)
    ? raw.concerns
    : Array.isArray(raw.data)
    ? raw.data
    : []

  const concerns: DriverConcernItem[] = rawConcerns.map(normalizeConcernItem)

  const rawSummary = raw.summary || {}
  const totalConcerns = rawSummary.totalConcerns ?? concerns.length
  const pendingCount =
    rawSummary.pendingCount ?? concerns.filter((c) => c.status === 'PENDING_REVIEW').length
  const emergencyCount =
    rawSummary.emergencyCount ?? concerns.filter((c) => c.type === 'EMERGENCY').length
  const preTripCount =
    rawSummary.preTripCount ?? concerns.filter((c) => c.type === 'PRE_TRIP').length
  const approvedCount =
    rawSummary.approvedCount ?? concerns.filter((c) => c.status === 'APPROVED').length
  const rejectedCount =
    rawSummary.rejectedCount ?? concerns.filter((c) => c.status === 'REJECTED').length

  const rawPagination = raw.pagination || {}
  const page = rawPagination.page ?? 1
  const limit = rawPagination.limit ?? 10
  const total = rawPagination.total ?? totalConcerns
  const totalPages = rawPagination.totalPages ?? Math.max(1, Math.ceil(total / limit))

  return {
    success: true,
    concerns,
    summary: {
      totalConcerns,
      pendingCount,
      emergencyCount,
      preTripCount,
      approvedCount,
      rejectedCount,
    },
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: rawPagination.hasNextPage ?? page < totalPages,
      hasPreviousPage: rawPagination.hasPreviousPage ?? page > 1,
    },
  }
}

export function normalizeLiveTripsResponse(raw: any): LiveTripsResponse {
  if (!raw || typeof raw !== 'object') {
    return {
      summary: {
        totalOngoing: 0,
        onTimeCount: 0,
        delayedCount: 0,
        criticalDelayCount: 0,
        concernsCount: 0,
      },
      trips: [],
      pagination: {
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1,
        hasNextPage: false,
        hasPreviousPage: false,
      },
    }
  }

  const rawTrips = Array.isArray(raw.trips)
    ? raw.trips
    : Array.isArray(raw.data)
    ? raw.data
    : Array.isArray(raw)
    ? raw
    : []

  const trips: LiveTrip[] = rawTrips.map(normalizeLiveTrip)

  const rawSummary = raw.summary || {}
  const onTimeCount =
    rawSummary.onTimeCount ??
    trips.filter((t) => t.telemetry.delaySeverity === 'ON_TIME').length
  const delayedCount =
    rawSummary.delayedCount ??
    rawSummary.totalDelayed ??
    trips.filter((t) => t.telemetry.delaySeverity === 'DELAYED').length
  const criticalDelayCount =
    rawSummary.criticalDelayCount ??
    trips.filter((t) => t.telemetry.delaySeverity === 'CRITICAL').length
  const concernsCount =
    rawSummary.concernsCount ??
    rawSummary.totalWithConcerns ??
    trips.filter((t) => Boolean(t.concern?.hasConcern)).length
  const totalOngoing =
    rawSummary.totalOngoing ??
    rawSummary.totalActive ??
    trips.length

  const rawPagination = raw.pagination || {}
  const total = rawPagination.total ?? trips.length
  const page = rawPagination.page ?? 1
  const limit = rawPagination.limit ?? 10
  const totalPages = rawPagination.totalPages ?? Math.max(1, Math.ceil(total / limit))

  return {
    summary: {
      totalOngoing,
      onTimeCount,
      delayedCount,
      criticalDelayCount,
      concernsCount,
    },
    trips,
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: rawPagination.hasNextPage ?? page < totalPages,
      hasPreviousPage: rawPagination.hasPreviousPage ?? page > 1,
    },
  }
}

const inFlightLiveTripsRequests = new Map<string, Promise<LiveTripsResponse>>()
const inFlightConcernsRequests = new Map<string, Promise<ConcernsResponse>>()

export const telemetryApi = {
  getLiveTrips: async (params?: LiveTripsQueryParams): Promise<LiveTripsResponse> => {
    const key = JSON.stringify(params || {})
    const existing = inFlightLiveTripsRequests.get(key)
    if (existing) {
      return existing
    }

    const promise = (async () => {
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

      try {
        const res = await httpClient.get(TELEMETRY_ENDPOINTS.LIVE_TRIPS, {
          params: cleanParams,
        })
        const payload = res.data?.data || res.data
        return normalizeLiveTripsResponse(payload)
      } finally {
        inFlightLiveTripsRequests.delete(key)
      }
    })()

    inFlightLiveTripsRequests.set(key, promise)
    return promise
  },

  getLiveTripById: async (id: string): Promise<LiveTrip> => {
    const res = await httpClient.get(TELEMETRY_ENDPOINTS.LIVE_TRIP_DETAIL(id))
    const payload = res.data?.data || res.data
    return normalizeLiveTrip(payload)
  },

  getConcerns: async (params?: ConcernsQueryParams): Promise<ConcernsResponse> => {
    const key = JSON.stringify(params || {})
    const existing = inFlightConcernsRequests.get(key)
    if (existing) {
      return existing
    }

    const promise = (async () => {
      const cleanParams: Record<string, unknown> = {}
      if (params) {
        if (params.type && params.type !== 'ALL') cleanParams.type = params.type
        if (params.status && params.status !== 'ALL') cleanParams.status = params.status
        if (params.search) cleanParams.search = params.search
        if (params.page !== undefined) cleanParams.page = params.page
        if (params.limit !== undefined) cleanParams.limit = params.limit
      }

      try {
        const res = await httpClient.get(TELEMETRY_ENDPOINTS.CONCERNS, {
          params: cleanParams,
        })
        const payload = res.data?.data || res.data
        return normalizeConcernsResponse(payload)
      } catch (err: any) {
        // If /api/v1/admin/trips/concerns is not mounted on the backend, fetch concerns stored in the database via live trips
        if (err?.response?.status === 404 || err?.response?.status === 400 || !err?.response) {
          return telemetryApi.getConcernsFromDatabase(params)
        }
        throw err
      } finally {
        inFlightConcernsRequests.delete(key)
      }
    })()

    inFlightConcernsRequests.set(key, promise)
    return promise
  },

  getConcernsFromDatabase: async (params?: ConcernsQueryParams): Promise<ConcernsResponse> => {
    const tripParams: LiveTripsQueryParams = {
      hasConcern: true,
      search: params?.search,
      page: params?.page ?? 1,
      limit: params?.limit ?? 10,
    }
    const liveTripsRes = await telemetryApi.getLiveTrips(tripParams)

    const rawConcerns: DriverConcernItem[] = []
    for (const trip of liveTripsRes.trips) {
      if (trip.concern && trip.concern.hasConcern) {
        if (params?.type && params.type !== 'ALL' && trip.concern.type !== params.type) {
          continue
        }
        if (params?.status && params.status !== 'ALL' && trip.concern.status !== params.status) {
          continue
        }

        rawConcerns.push({
          id: trip.concern.id,
          tripId: trip.id,
          tripCode: trip.code,
          tripStatus: trip.status,
          companyName: trip.company,
          type: (trip.concern.type as ConcernType) || 'EMERGENCY',
          reason: (trip.concern.reason as ConcernReason) || 'OTHER',
          description: trip.concern.description || '',
          status: (trip.concern.status as ConcernStatus) || 'PENDING_REVIEW',
          remark: null,
          raisedAt: trip.concern.raisedAt || trip.updatedAt,
          latitude: trip.telemetry?.lastKnownLatitude ?? null,
          longitude: trip.telemetry?.lastKnownLongitude ?? null,
          driver: {
            id: trip.driver.id,
            driverCode: trip.driver.driverCode,
            fullName: trip.driver.fullName,
            phone: trip.driver.phone,
            district: trip.driver.district,
            vehicleType: trip.driver.vehicleType,
            vehicleNumber: trip.driver.vehicleNumber,
            vehicleModel: trip.driver.vehicleModel,
          },
          route: {
            pickupAddress: trip.origin.address,
            dropAddress: trip.destination.address,
            scheduledAt: trip.telemetry.scheduledAt,
          },
        })
      }
    }

    const total = liveTripsRes.pagination.total
    const limit = liveTripsRes.pagination.limit || 10
    const page = liveTripsRes.pagination.page || 1
    const totalPages = liveTripsRes.pagination.totalPages || Math.max(1, Math.ceil(total / limit))

    return {
      success: true,
      concerns: rawConcerns,
      summary: {
        totalConcerns: liveTripsRes.summary.concernsCount || total,
        pendingCount: liveTripsRes.summary.concernsCount || rawConcerns.filter((c) => c.status === 'PENDING_REVIEW').length,
        emergencyCount: rawConcerns.filter((c) => c.type === 'EMERGENCY').length,
        preTripCount: rawConcerns.filter((c) => c.type === 'PRE_TRIP').length,
        approvedCount: rawConcerns.filter((c) => c.status === 'APPROVED').length,
        rejectedCount: rawConcerns.filter((c) => c.status === 'REJECTED').length,
      },
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: liveTripsRes.pagination.hasNextPage ?? page < totalPages,
        hasPreviousPage: liveTripsRes.pagination.hasPreviousPage ?? page > 1,
      },
    }
  },

  acknowledgeConcern: async (id: string): Promise<void> => {
    await httpClient.patch(TELEMETRY_ENDPOINTS.CONCERN_ACKNOWLEDGE(id))
  },

  approveConcern: async (id: string, remark?: string): Promise<{ success: boolean; concern: DriverConcernItem }> => {
    const res = await httpClient.patch(TELEMETRY_ENDPOINTS.CONCERN_APPROVE(id), {
      remark,
    })
    const payload = res.data?.data || res.data
    return {
      success: true,
      concern: normalizeConcernItem(payload.concern || payload),
    }
  },

  rejectConcern: async (id: string, reason: string): Promise<{ success: boolean; concern: DriverConcernItem }> => {
    const res = await httpClient.patch(TELEMETRY_ENDPOINTS.CONCERN_REJECT(id), {
      reason,
    })
    const payload = res.data?.data || res.data
    return {
      success: true,
      concern: normalizeConcernItem(payload.concern || payload),
    }
  },

  closeTripWithoutOtp: async (
    tripId: string,
    payload?: { reason?: string; notes?: string }
  ): Promise<{ success: boolean; tripId: string }> => {
    const res = await httpClient.post(TELEMETRY_ENDPOINTS.CLOSE_TRIP_NO_OTP(tripId), {
      reason: payload?.reason || 'Admin operational override - Delivery confirmed without customer OTP',
      notes: payload?.notes,
    })
    const data = res.data?.data || res.data
    return {
      success: true,
      tripId: data?.tripId || tripId,
    }
  },
}
