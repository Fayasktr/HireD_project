import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { TRIP_ENDPOINTS } from './Endpoints'
import type { Trip, CreateTripInput, TripsSummary, TripStatus } from '../Types'

export const tripsApi = {
  async getTrips(params?: {
    search?: string
    status?: TripStatus
    page?: number
    limit?: number
  }): Promise<{ data: Trip[]; total: number; page: number; limit: number }> {
    try {
      const queryParams = {
        limit: 25,
        ...params,
      }
      const res = await httpClient.get(TRIP_ENDPOINTS.TRIPS, { params: queryParams })
      const raw = res.data?.data || res.data
      const rawItems = raw?.items || raw?.data || (Array.isArray(raw) ? raw : [])
      return {
        data: rawItems,
        total: Number(raw?.pagination?.total ?? raw?.total ?? rawItems.length),
        page: Number(raw?.pagination?.page ?? raw?.page ?? params?.page ?? 1),
        limit: Number(raw?.pagination?.limit ?? raw?.limit ?? queryParams.limit),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getTripsSummary(): Promise<TripsSummary> {
    try {
      const res = await httpClient.get(TRIP_ENDPOINTS.SUMMARY)
      const data = res.data?.data || res.data
      return {
        totalTrips: Number(data?.totalTrips ?? data?.overview?.todayOrders ?? 0),
        unassignedCount: Number(data?.unassignedCount ?? 0),
        inTransitCount: Number(data?.inTransitCount ?? data?.overview?.inTransitCount ?? 0),
        completedTodayCount: Number(data?.completedTodayCount ?? data?.overview?.completedToday ?? 0),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  async getTripById(id: string): Promise<Trip | null> {
    try {
      const res = await httpClient.get(TRIP_ENDPOINTS.TRIP(id))
      const data = res.data?.data || res.data
      return data?.trip || data || null
    } catch (err) {
      throw toApiError(err)
    }
  },

  async createTrip(input: CreateTripInput): Promise<Trip> {
    try {
      const res = await httpClient.post(TRIP_ENDPOINTS.TRIPS, input)
      const data = res.data?.data || res.data
      return data?.trip || data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async assignDriver(params: {
    tripId: string
    driverId: string
    driverName: string
    driverPhone?: string
    driverVehicleNumber?: string
  }): Promise<Trip> {
    try {
      const res = await httpClient.post(TRIP_ENDPOINTS.ASSIGN(params.tripId), params)
      const data = res.data?.data || res.data
      return data?.trip || data
    } catch (err) {
      throw toApiError(err)
    }
  },

  async cancelTrip(tripId: string): Promise<Trip> {
    try {
      const res = await httpClient.post(TRIP_ENDPOINTS.CANCEL(tripId))
      const data = res.data?.data || res.data
      return data?.trip || data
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
