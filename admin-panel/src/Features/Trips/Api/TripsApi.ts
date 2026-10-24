import type { Trip, CreateTripInput, TripsSummary, TripStatus } from '../Types'
import { REFERENCE_TRIPS } from './ReferenceTrips'

class TripsApiStore {
  private trips: Trip[] = [...REFERENCE_TRIPS]

  async getTrips(params?: {
    search?: string
    status?: TripStatus
    page?: number
    limit?: number
  }): Promise<{ data: Trip[]; total: number; page: number; limit: number }> {
    let list = [...this.trips]

    if (params?.status && params.status !== 'ALL') {
      list = list.filter((t) => t.status === params.status)
    }

    if (params?.search && params.search.trim()) {
      const q = params.search.toLowerCase().trim()
      list = list.filter(
        (t) =>
          t.tripCode.toLowerCase().includes(q) ||
          t.clientName.toLowerCase().includes(q) ||
          t.contactPersonPhone.includes(q) ||
          t.pickupAddress.toLowerCase().includes(q) ||
          t.dropAddress.toLowerCase().includes(q) ||
          (t.driverName && t.driverName.toLowerCase().includes(q))
      )
    }

    const page = params?.page || 1
    const limit = params?.limit || 20
    const startIndex = (page - 1) * limit
    const paginated = list.slice(startIndex, startIndex + limit)

    return {
      data: paginated,
      total: list.length,
      page,
      limit,
    }
  }

  async getTripsSummary(): Promise<TripsSummary> {
    return {
      totalTrips: this.trips.length,
      unassignedCount: this.trips.filter((t) => t.status === 'UNASSIGNED').length,
      inTransitCount: this.trips.filter((t) => t.status === 'STARTED').length,
      completedTodayCount: this.trips.filter((t) => t.status === 'COMPLETED').length,
    }
  }

  async getTripById(id: string): Promise<Trip | null> {
    return this.trips.find((t) => t.id === id) || null
  }

  async createTrip(input: CreateTripInput): Promise<Trip> {
    const tripCode = `TRP-${1000 + this.trips.length + 1}`
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString()

    const driverShareAmount = Number(
      ((input.tripAmount * input.driverSplitPercent) / 100).toFixed(2)
    )
    const companyShareAmount = Number(
      (input.tripAmount - driverShareAmount).toFixed(2)
    )

    const now = new Date().toISOString()

    const newTrip: Trip = {
      id: `trip-${Date.now()}`,
      tripCode,
      orderCode: `ORD-${Date.now().toString().slice(-4)}`,
      clientName: input.clientName,
      contactPersonName: input.contactPersonName,
      contactPersonPhone: input.contactPersonPhone,
      billingReference: input.billingReference || null,
      pickupAddress: input.pickupAddress,
      pickupLatitude: input.pickupLatitude,
      pickupLongitude: input.pickupLongitude,
      dropAddress: input.dropAddress,
      dropLatitude: input.dropLatitude,
      dropLongitude: input.dropLongitude,
      scheduledDatetime: input.scheduledDatetime,
      vehicleType: input.vehicleType,
      tripAmount: input.tripAmount,
      driverSplitPercent: input.driverSplitPercent,
      driverShareAmount,
      companyShareAmount,
      status: input.driverId ? 'ASSIGNED' : 'UNASSIGNED',
      otpCode,
      driverId: input.driverId || null,
      driverName: input.driverId ? 'Assigned Driver' : null,
      assignedAt: input.driverId ? now : null,
      createdAt: now,
      updatedAt: now,
    }

    this.trips.unshift(newTrip)
    return newTrip
  }

  async assignDriver(params: {
    tripId: string
    driverId: string
    driverName: string
    driverPhone?: string
    driverVehicleNumber?: string
  }): Promise<Trip> {
    const tripIndex = this.trips.findIndex((t) => t.id === params.tripId)
    if (tripIndex === -1) {
      throw new Error('Trip not found')
    }

    const now = new Date().toISOString()
    const updated: Trip = {
      ...this.trips[tripIndex],
      driverId: params.driverId,
      driverName: params.driverName,
      driverPhone: params.driverPhone,
      driverVehicleNumber: params.driverVehicleNumber,
      status: 'ASSIGNED',
      assignedAt: now,
      updatedAt: now,
    }

    this.trips[tripIndex] = updated
    return updated
  }

  async cancelTrip(tripId: string): Promise<Trip> {
    const tripIndex = this.trips.findIndex((t) => t.id === tripId)
    if (tripIndex === -1) {
      throw new Error('Trip not found')
    }

    const updated: Trip = {
      ...this.trips[tripIndex],
      status: 'CANCELLED',
      updatedAt: new Date().toISOString(),
    }

    this.trips[tripIndex] = updated
    return updated
  }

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
    const existingIndex = this.trips.findIndex((t) => t.orderCode === order.orderCode)
    const tripCode = `TRP-${1000 + this.trips.length + 1}`
    const otpCode = Math.floor(100000 + Math.random() * 900000).toString()
    const tripAmount = order.fare || 2400
    const driverSplitPercent = 70
    const driverShareAmount = Number(((tripAmount * driverSplitPercent) / 100).toFixed(2))
    const companyShareAmount = Number((tripAmount - driverShareAmount).toFixed(2))
    const now = new Date().toISOString()
    const scheduledDatetime = order.scheduledDate
      ? `${order.scheduledDate}T${order.scheduledTime || '09:00'}:00.000Z`
      : now

    const trip: Trip = {
      id: `trip-from-${order.id}`,
      tripCode,
      orderCode: order.orderCode,
      clientName: order.companyName,
      contactPersonName: order.contactName || 'Corporate Contact',
      contactPersonPhone: order.contactPhone || '9876543210',
      billingReference: null,
      pickupAddress: order.pickupAddress,
      pickupLatitude: order.pickupLatitude || 9.9658,
      pickupLongitude: order.pickupLongitude || 76.2731,
      dropAddress: order.dropAddress,
      dropLatitude: order.dropLatitude || 10.1518,
      dropLongitude: order.dropLongitude || 76.4019,
      scheduledDatetime,
      vehicleType: 'Car',
      tripAmount,
      driverSplitPercent,
      driverShareAmount,
      companyShareAmount,
      status: driver ? 'ASSIGNED' : 'UNASSIGNED',
      otpCode,
      driverId: driver ? driver.id : null,
      driverName: driver ? driver.fullName : null,
      driverPhone: driver ? driver.phone : null,
      driverVehicleNumber: driver ? (driver.vehiclePlate || 'KL-07-CC-8821') : null,
      assignedAt: driver ? now : null,
      createdAt: now,
      updatedAt: now,
    }

    if (existingIndex !== -1) {
      this.trips[existingIndex] = trip
    } else {
      this.trips.unshift(trip)
    }
    return trip
  }
}

export const tripsApi = new TripsApiStore()
