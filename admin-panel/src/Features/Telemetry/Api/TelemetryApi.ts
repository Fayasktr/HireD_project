/* eslint-disable @typescript-eslint/no-explicit-any */
import { httpClient } from '@/Lib/Http/Client'
import { TELEMETRY_ENDPOINTS } from './Endpoints'
import type {
  LiveTripsResponse,
  LiveTripsQueryParams,
  LiveTrip,
  DelaySeverity,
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
    notes: raw.notes || undefined,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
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
