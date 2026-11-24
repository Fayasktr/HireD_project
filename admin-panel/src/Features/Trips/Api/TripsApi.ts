import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { TRIP_ENDPOINTS } from './Endpoints'
import type { Trip, CreateTripInput, TripsSummary, TripStatus, VehicleRequirementType } from '../Types'

export function normalizeTrip(raw: unknown): Trip {
  if (!raw || typeof raw !== 'object') {
    return raw as Trip
  }
  const r = raw as Record<string, unknown>
  const isDto = r.route !== undefined || r.timing !== undefined || r.company !== undefined
  if (!isDto) {
    return raw as Trip
  }

  const company = (r.company || {}) as Record<string, unknown>
  const driver = (r.driver || {}) as Record<string, unknown>
  const vehicle = (r.vehicle || {}) as Record<string, unknown>
  const route = (r.route || {}) as Record<string, unknown>
  const timing = (r.timing || {}) as Record<string, unknown>
  const pickupCoords = (route.pickupCoordinates || {}) as Record<string, unknown>
  const destCoords = (route.destinationCoordinates || {}) as Record<string, unknown>

  const statusMap: Record<string, Trip['status']> = {
    ONGOING: 'STARTED',
    ASSIGNED: 'ASSIGNED',
    CLOSED: 'COMPLETED',
    CANCELLED: 'CANCELLED',
    UNASSIGNED: 'UNASSIGNED',
  }

  const rawStatus = String(r.status || 'UNASSIGNED')
  const status: Trip['status'] = statusMap[rawStatus] || (driver.id ? 'ASSIGNED' : 'UNASSIGNED')

  return {
    id: String(r.id ?? ''),
    tripCode: String(r.code || r.tripCode || ''),
    orderCode: (r.orderCode as string) || undefined,
    clientName: String(company.name || r.clientName || ''),
    contactPersonName: String(company.contactPerson || r.contactPersonName || ''),
    contactPersonPhone: String(company.contactPhone || r.contactPersonPhone || ''),
    billingReference: (r.billingReference as string | null) ?? null,
    pickupAddress: String(route.pickupAddress || r.pickupAddress || ''),
    pickupLatitude: Number(pickupCoords.latitude ?? r.pickupLatitude ?? 0),
    pickupLongitude: Number(pickupCoords.longitude ?? r.pickupLongitude ?? 0),
    dropAddress: String(route.dropAddress || r.dropAddress || ''),
    dropLatitude: Number(destCoords.latitude ?? r.dropLatitude ?? 0),
    dropLongitude: Number(destCoords.longitude ?? r.dropLongitude ?? 0),
    scheduledDatetime: String(timing.scheduledAt || r.scheduledDatetime || new Date().toISOString()),
    vehicleType: (vehicle.vehicleNeeded || r.vehicleType || 'Car') as VehicleRequirementType,
    vehicleName: (vehicle.model as string) || (r.vehicleName as string) || null,
    vehicleNumber: (vehicle.registrationNumber as string) || (r.vehicleNumber as string) || null,
    transmission: (vehicle.transmission || r.transmission || 'MANUAL') as Trip['transmission'],
    tripAmount: Number(r.tripAmount ?? r.fare ?? 0),
    driverSplitPercent: Number(r.driverSplitPercent ?? 70),
    driverShareAmount: Number(r.driverShareAmount ?? 0),
    companyShareAmount: Number(r.companyShareAmount ?? 0),
    status,
    otpCode: String(r.dropOtp || r.otpCode || ''),
    driverId: (driver.id as string) || (r.driverId as string) || null,
    driverName: (driver.name as string) || (r.driverName as string) || null,
    driverPhone: (driver.phone as string) || (r.driverPhone as string) || null,
    driverVehicleNumber: (vehicle.registrationNumber as string) || (r.driverVehicleNumber as string) || null,
    driverType: (driver.driverType as string) || (r.driverType as string) || null,
    outsourcedAmount: r.outsourcedAmount != null ? Number(r.outsourcedAmount) : (r.outsourcedShare != null ? Number(r.outsourcedShare) : null),
    isHeldForReview: Boolean(r.isHeldForReview || (r.outsourcedAmount != null && Number(r.outsourcedAmount) > 1000 && r.isHeldForReview !== false)),
    configuredByAdminId: (r.configuredByAdminId as string) || null,
    configuredByAdminName: (r.configuredByAdminName as string) || null,
    assignedAt: (r.assignedAt as string) || (timing.scheduledAt as string) || null,
    startedAt: (timing.startedAt as string) || (r.startedAt as string) || null,
    closedAt: (r.closedAt as string) || null,
    createdAt: (r.createdAt as string) || new Date().toISOString(),
    updatedAt: (r.updatedAt as string) || new Date().toISOString(),
  }
}

const inFlightTripRequests = new Map<string, Promise<{ data: Trip[]; total: number; page: number; limit: number }>>()
let inFlightSummaryPromise: Promise<TripsSummary> | null = null

export const tripsApi = {
  async getTrips(params?: {
    search?: string
    status?: TripStatus
    page?: number
    limit?: number
    regionId?: string
    region?: string
    regions?: string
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
        }
        if (params?.page) queryParams.page = params.page
        if (params?.search) queryParams.search = params.search
        if (params?.status && params.status !== 'ALL') queryParams.status = params.status
        if (params?.regionId) queryParams.regionId = params.regionId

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
    outsourcedAmount?: number
  }): Promise<Trip> {
    try {
      const res = await httpClient
        .post(TRIP_ENDPOINTS.ASSIGN(params.tripId), params)
        .catch(async (err) => {
          if (err?.response?.status === 404) {
            return httpClient.post(TRIP_ENDPOINTS.REASSIGN(params.tripId), {
              newDriverId: params.driverId,
              reason: params.reason || 'Operational driver assignment via dispatch desk',
              outsourcedAmount: params.outsourcedAmount,
            })
          }
          throw err
        })
      const data = res.data?.data || res.data
      return normalizeTrip(data?.trip || data)
    } catch (err) {
      throw toApiError(err)
    }
  },

  async updateOutsourcedShare(
    tripId: string,
    payload: { outsourcedAmount: number; reason?: string }
  ): Promise<Trip> {
    try {
      const res = await httpClient
        .patch(TRIP_ENDPOINTS.TRIP(tripId), payload)
        .catch(async (err) => {
          if (err?.response?.status === 404 || err?.response?.status === 405) {
            return httpClient.post(`${TRIP_ENDPOINTS.TRIP(tripId)}/outsourced-share`, payload)
          }
          throw err
        })
      const data = res.data?.data || res.data
      return normalizeTrip(data?.trip || data)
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
}
