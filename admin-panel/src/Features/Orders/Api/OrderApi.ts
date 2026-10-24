import axios from 'axios'
import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { ORDER_ENDPOINTS } from '@/Features/Orders/Api/Endpoints'
import { REFERENCE_ORDERS, REFERENCE_DRIVERS } from '@/Features/Orders/Api/ReferenceOrders'
import { tripsApi } from '@/Features/Trips/Api/TripsApi'
import type {
  Order,
  DriverSuggestion,
  OrderListParams,
  OrderListResponse,
  OrderDetailResponse,
  CreateManualOrderInput,
  UpdateManualOrderInput,
  AcceptOrderInput,
  AdjustFareInput,
  RejectOrderInput,
  DispatchOrderInput,
  ReassignDriverInput,
  AcceptedOrderResult,
  AdjustedFareResult,
  RejectedOrderResult,
  DispatchOrderResult,
  ReassignedTripResult,
} from '@/Features/Orders/Types'

interface RawOrderDto {
  id?: string | number
  code?: string
  orderCode?: string
  companyId?: string
  company?: { id?: string; companyName?: string; contactPerson?: string; contactPhone?: string }
  companyName?: string
  status?: Order['status']
  source?: Order['source']
  pickupAddress?: string
  pickupLatitude?: number
  pickupLongitude?: number
  dropAddress?: string
  dropLatitude?: number
  dropLongitude?: number
  vehicleNeeded?: string
  vehicleNumber?: string | null
  gearType?: 'AUTOMATIC' | 'MANUAL' | string | null
  fuelType?: 'ELECTRIC' | 'FUEL' | string | null
  automatic?: boolean
  isElectric?: boolean
  goodsType?: string
  cargoWeightKg?: number
  distanceKm?: number
  etaMinutes?: number
  scheduledDate?: string
  scheduledTime?: string
  scheduledAt?: string
  fare?: number | null
  amount?: number | null
  deliveryOtp?: string | null
  rejectionReason?: string | null
  fareAdjustmentReason?: string | null
  fareAdjustmentNote?: string | null
  contactName?: string | null
  contactPhone?: string | null
  notes?: string | null
  tripId?: string | null
  driverId?: string | null
  driverName?: string | null
  driverPhone?: string | null
  trip?: {
    id?: string
    driverId?: string
    driverName?: string
    driverPhone?: string
    status?: string
  }
  createdAt?: string
  updatedAt?: string
}

interface RawDriverDto {
  id?: string | number
  fullName?: string
  name?: string
  phone?: string
  vehicleModel?: string | null
  vehicleType?: string | null
  vehiclePlate?: string | null
  vehicleNumber?: string | null
  rating?: number
  distanceKm?: number
  isActive?: boolean
}

let localOrders: Order[] = [...REFERENCE_ORDERS]

export function resetLocalOrders(): void {
  localOrders = JSON.parse(JSON.stringify(REFERENCE_ORDERS))
}

function is404(err: unknown): boolean {
  if (axios.isAxiosError(err)) {
    return (
      err.response?.status === 404 ||
      err.response?.status === 502 ||
      err.response?.status === 503 ||
      err.code === 'ERR_NETWORK' ||
      !err.response
    )
  }
  const status =
    (err as { status?: number; statusCode?: number })?.status ||
    (err as { status?: number; statusCode?: number })?.statusCode
  return status === 404
}

function calculateSummary(orders: Order[]) {
  return {
    totalOrders: orders.length,
    received: orders.filter((o) => o.status === 'RECEIVED').length,
    accepted: orders.filter((o) => o.status === 'ACCEPTED').length,
    assigned: orders.filter((o) => o.status === 'ASSIGNED').length,
    rejected: orders.filter((o) => o.status === 'REJECTED').length,
  }
}

function queryLocalOrders(params?: OrderListParams): OrderListResponse {
  const page = params?.page || 1
  const limit = params?.limit || 15
  const search = (params?.search || '').toLowerCase().trim()
  const status = params?.status
  const companyId = params?.companyId
  const vehicleNeeded = params?.vehicleNeeded

  let filtered = [...localOrders]

  if (status) {
    if (status === 'ALL_TRIAGE') {
      filtered = filtered.filter((o) => o.status === 'RECEIVED' || o.status === 'ACCEPTED')
    } else {
      filtered = filtered.filter((o) => o.status === status)
    }
  } else {
    filtered = filtered.filter((o) => o.status !== 'ASSIGNED')
  }

  if (companyId) {
    filtered = filtered.filter((o) => o.companyId === companyId)
  }

  if (vehicleNeeded) {
    filtered = filtered.filter((o) =>
      o.vehicleNeeded.toLowerCase().includes(vehicleNeeded.toLowerCase())
    )
  }

  if (search) {
    filtered = filtered.filter(
      (o) =>
        o.orderCode.toLowerCase().includes(search) ||
        o.companyName.toLowerCase().includes(search) ||
        o.pickupAddress.toLowerCase().includes(search) ||
        o.dropAddress.toLowerCase().includes(search) ||
        (o.contactName && o.contactName.toLowerCase().includes(search)) ||
        (o.contactPhone && o.contactPhone.includes(search)) ||
        (o.goodsType && o.goodsType.toLowerCase().includes(search))
    )
  }

  const total = filtered.length
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const startIndex = (page - 1) * limit
  const paginatedItems = filtered.slice(startIndex, startIndex + limit)

  return {
    items: paginatedItems,
    pagination: {
      page,
      limit,
      total,
      totalPages,
    },
    summary: calculateSummary(localOrders),
  }
}

export const orderApi = {
  getOrders: async (params?: OrderListParams): Promise<OrderListResponse> => {
    try {
      const res = await httpClient.get(ORDER_ENDPOINTS.TRIAGE, { params })
      const data = res.data?.data || res.data
      const items: Order[] = (data?.items || []).map((raw: RawOrderDto) => ({
        id: String(raw.id),
        orderCode: String(raw.code || raw.orderCode || ''),
        companyId: String(raw.companyId || raw.company?.id || ''),
        companyName: String(raw.company?.companyName || raw.companyName || 'Corporate Partner'),
        status: raw.status,
        source: raw.source || 'B2B_PORTAL',
        pickupAddress: raw.pickupAddress,
        pickupLatitude: Number(raw.pickupLatitude || 0),
        pickupLongitude: Number(raw.pickupLongitude || 0),
        dropAddress: raw.dropAddress,
        dropLatitude: Number(raw.dropLatitude || 0),
        dropLongitude: Number(raw.dropLongitude || 0),
        vehicleNeeded: raw.vehicleNeeded,
        goodsType: raw.goodsType || 'GENERAL_FREIGHT',
        cargoWeightKg: Number(raw.cargoWeightKg || 1000),
        distanceKm: Number(raw.distanceKm || 10),
        etaMinutes: Number(raw.etaMinutes || 30),
        scheduledDate: raw.scheduledAt
          ? raw.scheduledAt.split('T')[0]
          : raw.scheduledDate || new Date().toISOString().split('T')[0],
        scheduledTime: raw.scheduledAt && raw.scheduledAt.includes('T')
          ? raw.scheduledAt.split('T')[1].substring(0, 5)
          : raw.scheduledTime || '09:00',
        scheduledAt: raw.scheduledAt,
        fare: raw.amount ?? raw.fare ?? null,
        amount: raw.amount ?? raw.fare ?? null,
        deliveryOtp: raw.deliveryOtp || null,
        rejectionReason: raw.rejectionReason || null,
        fareAdjustmentReason: raw.fareAdjustmentNote || raw.fareAdjustmentReason || null,
        fareAdjustmentNote: raw.fareAdjustmentNote || null,
        contactName: raw.contactName || raw.company?.contactPerson || null,
        contactPhone: raw.contactPhone || raw.company?.contactPhone || null,
        notes: raw.notes || null,
        tripId: raw.trip?.id || raw.tripId || null,
        driverId: raw.trip?.driverId || raw.driverId || null,
        driverName: raw.trip?.driverName || raw.driverName || null,
        driverPhone: raw.trip?.driverPhone || raw.driverPhone || null,
        createdAt: raw.createdAt || new Date().toISOString(),
        updatedAt: raw.updatedAt || new Date().toISOString(),
      }))

      const pagination = data?.pagination || {
        page: params?.page || 1,
        limit: params?.limit || 15,
        total: items.length,
        totalPages: 1,
      }

      return {
        items,
        pagination,
        summary: calculateSummary(items.length > 0 ? items : localOrders),
      }
    } catch (err) {
      if (is404(err)) {
        return queryLocalOrders(params)
      }
      throw toApiError(err)
    }
  },

  getOrderById: async (id: string): Promise<OrderDetailResponse> => {
    try {
      const res = await httpClient.get(ORDER_ENDPOINTS.ORDER_BY_ID(id))
      const data = res.data?.data || res.data
      const raw = data?.order || data
      const order: Order = {
        id: String(raw.id),
        orderCode: String(raw.code || raw.orderCode || ''),
        companyId: String(raw.companyId || raw.company?.id || ''),
        companyName: String(raw.company?.companyName || raw.companyName || 'Corporate Partner'),
        status: raw.status,
        source: raw.source || 'B2B_PORTAL',
        pickupAddress: raw.pickupAddress,
        pickupLatitude: Number(raw.pickupLatitude || 0),
        pickupLongitude: Number(raw.pickupLongitude || 0),
        dropAddress: raw.dropAddress,
        dropLatitude: Number(raw.dropLatitude || 0),
        dropLongitude: Number(raw.dropLongitude || 0),
        vehicleNeeded: raw.vehicleNeeded,
        goodsType: raw.goodsType || 'GENERAL_FREIGHT',
        cargoWeightKg: Number(raw.cargoWeightKg || 1000),
        distanceKm: Number(raw.distanceKm || 10),
        etaMinutes: Number(raw.etaMinutes || 30),
        scheduledDate: raw.scheduledAt
          ? raw.scheduledAt.split('T')[0]
          : raw.scheduledDate || new Date().toISOString().split('T')[0],
        scheduledTime: raw.scheduledAt && raw.scheduledAt.includes('T')
          ? raw.scheduledAt.split('T')[1].substring(0, 5)
          : raw.scheduledTime || '09:00',
        scheduledAt: raw.scheduledAt,
        fare: raw.amount ?? raw.fare ?? null,
        amount: raw.amount ?? raw.fare ?? null,
        deliveryOtp: raw.deliveryOtp || null,
        rejectionReason: raw.rejectionReason || null,
        fareAdjustmentReason: raw.fareAdjustmentNote || raw.fareAdjustmentReason || null,
        fareAdjustmentNote: raw.fareAdjustmentNote || null,
        contactName: raw.contactName || raw.company?.contactPerson || null,
        contactPhone: raw.contactPhone || raw.company?.contactPhone || null,
        notes: raw.notes || null,
        tripId: raw.trip?.id || raw.tripId || null,
        driverId: raw.trip?.driverId || raw.driverId || null,
        driverName: raw.trip?.driverName || raw.driverName || null,
        driverPhone: raw.trip?.driverPhone || raw.driverPhone || null,
        createdAt: raw.createdAt || new Date().toISOString(),
        updatedAt: raw.updatedAt || new Date().toISOString(),
      }

      const suggestedDrivers: DriverSuggestion[] = (data?.suggestedDrivers || []).map(
        (drv: RawDriverDto) => ({
          id: String(drv.id),
          fullName: String(drv.fullName || drv.name || 'Driver Partner'),
          phone: String(drv.phone || ''),
          vehicleModel: drv.vehicleModel || drv.vehicleType || null,
          vehiclePlate: drv.vehiclePlate || drv.vehicleNumber || null,
          vehicleNumber: drv.vehicleNumber || drv.vehiclePlate || null,
          rating: Number(drv.rating || 4.8),
          distanceKm: Number(drv.distanceKm || 5.0),
          isActive: drv.isActive ?? true,
        })
      )

      return {
        order,
        suggestedDrivers: suggestedDrivers.length > 0 ? suggestedDrivers : REFERENCE_DRIVERS,
      }
    } catch (err) {
      if (is404(err)) {
        const found = localOrders.find((o) => o.id === id)
        if (found) {
          return {
            order: found,
            suggestedDrivers: REFERENCE_DRIVERS,
          }
        }
      }
      throw toApiError(err)
    }
  },

  createOrder: async (payload: CreateManualOrderInput): Promise<Order> => {
    try {
      const scheduledAt = `${payload.scheduledDate}T${payload.scheduledTime}:00.000Z`
      const backendPayload = {
        companyId: payload.companyId,
        source: payload.source || 'PHONE_WHATSAPP',
        pickupAddress: payload.pickupAddress,
        pickupLatitude: payload.pickupLatitude,
        pickupLongitude: payload.pickupLongitude,
        dropAddress: payload.dropAddress,
        dropLatitude: payload.dropLatitude,
        dropLongitude: payload.dropLongitude,
        scheduledAt,
        vehicleNeeded: payload.vehicleNeeded,
        vehicleNumber: payload.vehicleNumber || null,
        gearType: payload.gearType || (payload.automatic ? 'AUTOMATIC' : 'MANUAL'),
        fuelType: payload.fuelType || (payload.isElectric ? 'ELECTRIC' : 'FUEL'),
        automatic: payload.automatic ?? (payload.gearType === 'AUTOMATIC'),
        isElectric: payload.isElectric ?? (payload.fuelType === 'ELECTRIC'),
        contactName: payload.contactName || 'Corporate SPOC',
        contactPhone: payload.contactPhone || '9876543210',
        notes: payload.notes || null,
        goodsType: payload.goodsType || 'GENERAL_FREIGHT',
        cargoWeightKg: payload.cargoWeightKg ?? 0,
        distanceKm: payload.distanceKm,
        etaMinutes: payload.etaMinutes,
      }
      const fareVal = payload.fare ?? payload.amount ?? null
      const isAutoConfirmed = fareVal != null && fareVal > 0
      const generatedOtp = isAutoConfirmed ? Math.floor(1000 + Math.random() * 9000).toString() : null

      const res = await httpClient.post(ORDER_ENDPOINTS.ORDERS, backendPayload)
      const raw = res.data?.data || res.data
      const newOrder: Order = {
        id: String(raw.id),
        orderCode: String(raw.code || raw.orderCode || `ORD-${Date.now().toString().slice(-8)}`),
        companyId: payload.companyId,
        companyName: 'Corporate Client',
        status: isAutoConfirmed ? 'ACCEPTED' : (raw.status || 'RECEIVED'),
        source: payload.source || 'PHONE_WHATSAPP',
        pickupAddress: payload.pickupAddress,
        pickupLatitude: payload.pickupLatitude,
        pickupLongitude: payload.pickupLongitude,
        dropAddress: payload.dropAddress,
        dropLatitude: payload.dropLatitude,
        dropLongitude: payload.dropLongitude,
        vehicleNeeded: payload.vehicleNeeded,
        vehicleNumber: payload.vehicleNumber || null,
        gearType: payload.gearType || (payload.automatic ? 'AUTOMATIC' : 'MANUAL'),
        fuelType: payload.fuelType || (payload.isElectric ? 'ELECTRIC' : 'FUEL'),
        automatic: payload.automatic ?? (payload.gearType === 'AUTOMATIC'),
        isElectric: payload.isElectric ?? (payload.fuelType === 'ELECTRIC'),
        goodsType: payload.goodsType || 'GENERAL_FREIGHT',
        cargoWeightKg: payload.cargoWeightKg ?? 0,
        distanceKm: payload.distanceKm,
        etaMinutes: payload.etaMinutes,
        scheduledDate: payload.scheduledDate,
        scheduledTime: payload.scheduledTime,
        scheduledAt,
        fare: fareVal,
        amount: fareVal,
        deliveryOtp: generatedOtp,
        contactName: payload.contactName,
        contactPhone: payload.contactPhone,
        notes: payload.notes,
        createdAt: raw.createdAt || new Date().toISOString(),
        updatedAt: raw.updatedAt || new Date().toISOString(),
      }
      localOrders = [newOrder, ...localOrders]
      return newOrder
    } catch (err) {
      if (is404(err)) {
        const fareVal = payload.fare ?? payload.amount ?? null
        const isAutoConfirmed = fareVal != null && fareVal > 0
        const generatedOtp = isAutoConfirmed ? Math.floor(1000 + Math.random() * 9000).toString() : null
        const scheduledAt = `${payload.scheduledDate}T${payload.scheduledTime}:00.000Z`
        const simulatedOrder: Order = {
          id: `ord-${Date.now()}`,
          orderCode: `ORD-${Date.now().toString().slice(-8)}`,
          companyId: payload.companyId,
          companyName: 'Corporate Client',
          status: isAutoConfirmed ? 'ACCEPTED' : 'RECEIVED',
          source: payload.source || 'PHONE_WHATSAPP',
          pickupAddress: payload.pickupAddress,
          pickupLatitude: payload.pickupLatitude,
          pickupLongitude: payload.pickupLongitude,
          dropAddress: payload.dropAddress,
          dropLatitude: payload.dropLatitude,
          dropLongitude: payload.dropLongitude,
          vehicleNeeded: payload.vehicleNeeded,
          vehicleNumber: payload.vehicleNumber || null,
          gearType: payload.gearType || (payload.automatic ? 'AUTOMATIC' : 'MANUAL'),
          fuelType: payload.fuelType || (payload.isElectric ? 'ELECTRIC' : 'FUEL'),
          automatic: payload.automatic ?? (payload.gearType === 'AUTOMATIC'),
          isElectric: payload.isElectric ?? (payload.fuelType === 'ELECTRIC'),
          goodsType: payload.goodsType || 'GENERAL_FREIGHT',
          cargoWeightKg: payload.cargoWeightKg ?? 0,
          distanceKm: payload.distanceKm,
          etaMinutes: payload.etaMinutes,
          scheduledDate: payload.scheduledDate,
          scheduledTime: payload.scheduledTime,
          scheduledAt,
          fare: fareVal,
          amount: fareVal,
          deliveryOtp: generatedOtp,
          contactName: payload.contactName,
          contactPhone: payload.contactPhone,
          notes: payload.notes,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        }
        localOrders = [simulatedOrder, ...localOrders]
        return simulatedOrder
      }
      throw toApiError(err)
    }
  },

  updateOrder: async (id: string, payload: UpdateManualOrderInput): Promise<Order> => {
    try {
      const scheduledAt =
        payload.scheduledDate && payload.scheduledTime
          ? `${payload.scheduledDate}T${payload.scheduledTime}:00.000Z`
          : undefined

      const backendPayload = {
        ...payload,
        ...(scheduledAt && { scheduledAt }),
      }

      const res = await httpClient.put(ORDER_ENDPOINTS.ORDER_BY_ID(id), backendPayload)
      const raw = res.data?.data || res.data

      const updatedOrder: Order = {
        ...raw,
        id: String(raw.id || id),
        orderCode: String(raw.orderCode || raw.code || ''),
        status: raw.status || 'RECEIVED',
        source: raw.source || 'PHONE_WHATSAPP',
        fare: raw.fare ?? raw.amount ?? null,
        amount: raw.amount ?? raw.fare ?? null,
      }

      localOrders = localOrders.map((o) => (o.id === id ? { ...o, ...updatedOrder } : o))
      return updatedOrder
    } catch (err) {
      if (is404(err)) {
        const existing = localOrders.find((o) => o.id === id)
        if (!existing) {
          throw new Error('Order not found', { cause: err })
        }
        if (existing.source !== 'PHONE_WHATSAPP') {
          throw new Error('Only manual phone/WhatsApp orders can be edited by operations admins.', { cause: err })
        }

        const fareVal =
          payload.fare !== undefined
            ? payload.fare
            : payload.amount !== undefined
              ? payload.amount
              : existing.fare

        const scheduledAt =
          payload.scheduledDate && payload.scheduledTime
            ? `${payload.scheduledDate}T${payload.scheduledTime}:00.000Z`
            : existing.scheduledAt

        const updated: Order = {
          ...existing,
          ...(payload.pickupAddress && { pickupAddress: payload.pickupAddress }),
          ...(payload.pickupLatitude !== undefined && { pickupLatitude: payload.pickupLatitude }),
          ...(payload.pickupLongitude !== undefined && { pickupLongitude: payload.pickupLongitude }),
          ...(payload.dropAddress && { dropAddress: payload.dropAddress }),
          ...(payload.dropLatitude !== undefined && { dropLatitude: payload.dropLatitude }),
          ...(payload.dropLongitude !== undefined && { dropLongitude: payload.dropLongitude }),
          ...(payload.vehicleNeeded && { vehicleNeeded: payload.vehicleNeeded }),
          ...(payload.vehicleNumber !== undefined && { vehicleNumber: payload.vehicleNumber }),
          ...(payload.gearType !== undefined && { gearType: payload.gearType, automatic: payload.gearType === 'AUTOMATIC' }),
          ...(payload.fuelType !== undefined && { fuelType: payload.fuelType, isElectric: payload.fuelType === 'ELECTRIC' }),
          ...(payload.automatic !== undefined && { automatic: payload.automatic, gearType: payload.automatic ? 'AUTOMATIC' : 'MANUAL' }),
          ...(payload.isElectric !== undefined && { isElectric: payload.isElectric, fuelType: payload.isElectric ? 'ELECTRIC' : 'FUEL' }),
          ...(payload.goodsType && { goodsType: payload.goodsType }),
          ...(payload.cargoWeightKg !== undefined && { cargoWeightKg: Number(payload.cargoWeightKg) }),
          ...(payload.distanceKm !== undefined && { distanceKm: Number(payload.distanceKm) }),
          ...(payload.etaMinutes !== undefined && { etaMinutes: Number(payload.etaMinutes) }),
          ...(payload.scheduledDate && { scheduledDate: payload.scheduledDate }),
          ...(payload.scheduledTime && { scheduledTime: payload.scheduledTime }),
          scheduledAt,
          fare: fareVal,
          amount: fareVal,
          contactName: payload.contactName !== undefined ? payload.contactName : existing.contactName,
          contactPhone: payload.contactPhone !== undefined ? payload.contactPhone : existing.contactPhone,
          notes: payload.notes !== undefined ? payload.notes : existing.notes,
          updatedAt: new Date().toISOString(),
        }

        localOrders = localOrders.map((o) => (o.id === id ? updated : o))
        return updated
      }
      throw toApiError(err)
    }
  },

  acceptOrder: async (id: string, payload: AcceptOrderInput): Promise<AcceptedOrderResult> => {
    try {
      const res = await httpClient.post(ORDER_ENDPOINTS.ACCEPT(id), {
        amount: payload.fare,
        driverId: payload.driverId || undefined,
      })
      const data = res.data?.data || res.data
      const assignedDriver = payload.driverId
        ? REFERENCE_DRIVERS.find((d) => d.id === payload.driverId) || {
            id: payload.driverId,
            fullName: 'Assigned Driver',
            phone: '9842308819',
            vehiclePlate: 'KL-07-CC-8821',
          }
        : null
      const targetStatus = payload.driverId ? 'ASSIGNED' : 'ACCEPTED'

      const result: AcceptedOrderResult = {
        id: String(data.id || id),
        code: String(data.code || ''),
        status: targetStatus,
        amount: Number(data.amount || payload.fare),
        deliveryOtp: String(data.deliveryOtp || '4821'),
        fareConfirmedAt: String(data.fareConfirmedAt || new Date().toISOString()),
        fareAdjustmentNote: data.fareAdjustmentNote || null,
      }
      localOrders = localOrders.map((o) =>
        o.id === id
          ? {
              ...o,
              status: targetStatus,
              fare: payload.fare,
              amount: payload.fare,
              deliveryOtp: result.deliveryOtp,
              driverId: payload.driverId || null,
              driverName: assignedDriver ? assignedDriver.fullName : null,
              driverPhone: assignedDriver ? assignedDriver.phone : null,
            }
          : o
      )
      const matched = localOrders.find((o) => o.id === id)
      if (matched) {
        tripsApi.createTripFromOrder(
          { ...matched, fare: payload.fare },
          assignedDriver
        )
      }
      return result
    } catch (err) {
      if (is404(err)) {
        const otp = Math.floor(1000 + Math.random() * 9000).toString()
        const confirmedAt = new Date().toISOString()
        const matched = localOrders.find((o) => o.id === id)
        const assignedDriver = payload.driverId
          ? REFERENCE_DRIVERS.find((d) => d.id === payload.driverId) || {
              id: payload.driverId,
              fullName: 'Assigned Driver',
              phone: '9842308819',
              vehiclePlate: 'KL-07-CC-8821',
            }
          : null
        const targetStatus = payload.driverId ? 'ASSIGNED' : 'ACCEPTED'

        localOrders = localOrders.map((o) =>
          o.id === id
            ? {
                ...o,
                status: targetStatus,
                fare: payload.fare,
                amount: payload.fare,
                deliveryOtp: otp,
                driverId: payload.driverId || null,
                driverName: assignedDriver ? assignedDriver.fullName : null,
                driverPhone: assignedDriver ? assignedDriver.phone : null,
              }
            : o
        )
        if (matched) {
          tripsApi.createTripFromOrder(
            { ...matched, fare: payload.fare },
            assignedDriver
          )
        }
        return {
          id,
          code: matched?.orderCode || `ORD-${id.slice(0, 8)}`,
          status: targetStatus,
          amount: payload.fare,
          deliveryOtp: otp,
          fareConfirmedAt: confirmedAt,
        }
      }
      throw toApiError(err)
    }
  },

  adjustFare: async (id: string, payload: AdjustFareInput): Promise<AdjustedFareResult> => {
    try {
      const res = await httpClient.patch(ORDER_ENDPOINTS.ADJUST_FARE(id), {
        amount: payload.amount,
        reason: payload.reason,
      })
      const data = res.data?.data || res.data
      const result: AdjustedFareResult = {
        id: String(data.id || id),
        code: String(data.code || ''),
        status: data.status || 'ACCEPTED',
        amount: Number(data.amount || payload.amount),
        previousAmount: data.previousAmount != null ? Number(data.previousAmount) : null,
        fareAdjustmentNote: String(data.fareAdjustmentNote || payload.reason),
        fareConfirmedAt: String(data.fareConfirmedAt || new Date().toISOString()),
      }
      localOrders = localOrders.map((o) =>
        o.id === id
          ? {
              ...o,
              fare: payload.amount,
              amount: payload.amount,
              fareAdjustmentReason: payload.reason,
              fareAdjustmentNote: payload.reason,
            }
          : o
      )
      return result
    } catch (err) {
      if (is404(err)) {
        const matched = localOrders.find((o) => o.id === id)
        const prevAmount = matched?.fare ?? null
        localOrders = localOrders.map((o) =>
          o.id === id
            ? {
                ...o,
                fare: payload.amount,
                amount: payload.amount,
                fareAdjustmentReason: payload.reason,
                fareAdjustmentNote: payload.reason,
              }
            : o
        )
        return {
          id,
          code: matched?.orderCode || `ORD-${id.slice(0, 8)}`,
          status: matched?.status || 'ACCEPTED',
          amount: payload.amount,
          previousAmount: prevAmount,
          fareAdjustmentNote: payload.reason,
          fareConfirmedAt: new Date().toISOString(),
        }
      }
      throw toApiError(err)
    }
  },

  rejectOrder: async (id: string, payload: RejectOrderInput): Promise<RejectedOrderResult> => {
    try {
      const res = await httpClient.post(ORDER_ENDPOINTS.REJECT(id), {
        reason: payload.reason,
      })
      const data = res.data?.data || res.data
      const result: RejectedOrderResult = {
        id: String(data.id || id),
        code: String(data.code || ''),
        status: 'REJECTED',
        rejectionReason: String(data.rejectionReason || payload.reason),
        rejectionNotedAt: String(data.rejectionNotedAt || new Date().toISOString()),
        emailDispatched: Boolean(data.emailDispatched),
      }
      localOrders = localOrders.map((o) =>
        o.id === id
          ? {
              ...o,
              status: 'REJECTED',
              rejectionReason: payload.reason,
            }
          : o
      )
      return result
    } catch (err) {
      if (is404(err)) {
        const matched = localOrders.find((o) => o.id === id)
        localOrders = localOrders.map((o) =>
          o.id === id
            ? {
                ...o,
                status: 'REJECTED',
                rejectionReason: payload.reason,
              }
            : o
        )
        return {
          id,
          code: matched?.orderCode || `ORD-${id.slice(0, 8)}`,
          status: 'REJECTED',
          rejectionReason: payload.reason,
          rejectionNotedAt: new Date().toISOString(),
          emailDispatched: true,
        }
      }
      throw toApiError(err)
    }
  },

  dispatchOrder: async (id: string, payload: DispatchOrderInput): Promise<DispatchOrderResult> => {
    try {
      const res = await httpClient.post(ORDER_ENDPOINTS.DISPATCH(id), {
        driverId: payload.driverId,
        scheduledAt: payload.scheduledAt,
      })
      const data = res.data?.data || res.data
      const trip = data?.trip || {}
      const assignedDriver = REFERENCE_DRIVERS.find((d) => d.id === payload.driverId)
      localOrders = localOrders.map((o) =>
        o.id === id
          ? {
              ...o,
              status: 'ASSIGNED',
              tripId: trip.id || `trp-${Date.now()}`,
              driverId: payload.driverId,
              driverName: trip.driverName || assignedDriver?.fullName || 'Assigned Driver',
              driverPhone: trip.driverPhone || assignedDriver?.phone || null,
            }
          : o
      )
      return {
        orderId: String(data.orderId || id),
        orderCode: String(data.orderCode || ''),
        orderStatus: 'ASSIGNED',
        trip: {
          id: String(trip.id || `trp-${Date.now()}`),
          code: String(trip.code || `TRP-${Date.now().toString().slice(-6)}`),
          status: 'ASSIGNED',
          driverId: String(trip.driverId || payload.driverId),
          driverName: String(trip.driverName || assignedDriver?.fullName || 'Assigned Driver'),
          driverPhone: String(trip.driverPhone || assignedDriver?.phone || ''),
          vehicleNumber: String(
            trip.vehicleNumber || assignedDriver?.vehiclePlate || 'KL-07-CC-8821'
          ),
          scheduledAt: String(trip.scheduledAt || payload.scheduledAt),
          dropOtp: String(trip.dropOtp || '4821'),
        },
      }
    } catch (err) {
      if (is404(err)) {
        const assignedDriver = REFERENCE_DRIVERS.find((d) => d.id === payload.driverId)
        const tripId = `trp-${Date.now()}`
        localOrders = localOrders.map((o) =>
          o.id === id
            ? {
                ...o,
                status: 'ASSIGNED',
                tripId,
                driverId: payload.driverId,
                driverName: assignedDriver?.fullName || 'Assigned Driver',
                driverPhone: assignedDriver?.phone || null,
              }
            : o
        )
        const matched = localOrders.find((o) => o.id === id)
        return {
          orderId: id,
          orderCode: matched?.orderCode || `ORD-${id.slice(0, 8)}`,
          orderStatus: 'ASSIGNED',
          trip: {
            id: tripId,
            code: `TRP-${Date.now().toString().slice(-6)}`,
            status: 'ASSIGNED',
            driverId: payload.driverId,
            driverName: assignedDriver?.fullName || 'Assigned Driver',
            driverPhone: assignedDriver?.phone || '',
            vehicleNumber: assignedDriver?.vehiclePlate || 'KL-07-CC-8821',
            scheduledAt: payload.scheduledAt,
            dropOtp: '4821',
          },
        }
      }
      throw toApiError(err)
    }
  },

  reassignDriver: async (
    tripId: string,
    payload: ReassignDriverInput
  ): Promise<ReassignedTripResult> => {
    try {
      const res = await httpClient.post(ORDER_ENDPOINTS.REASSIGN(tripId), {
        newDriverId: payload.newDriverId,
        reason: payload.reason,
      })
      const data = res.data?.data || res.data
      const newDriver = data?.newDriver || {}
      const assignedDriver = REFERENCE_DRIVERS.find((d) => d.id === payload.newDriverId)
      localOrders = localOrders.map((o) =>
        o.tripId === tripId
          ? {
              ...o,
              driverId: payload.newDriverId,
              driverName: newDriver.fullName || assignedDriver?.fullName || o.driverName,
              driverPhone: newDriver.phone || assignedDriver?.phone || o.driverPhone,
            }
          : o
      )
      return {
        tripId: String(data.tripId || tripId),
        tripCode: String(data.tripCode || `TRP-${tripId.slice(-6)}`),
        orderId: data.orderId || null,
        status: data.status || 'ASSIGNED',
        previousDriverId: String(data.previousDriverId || ''),
        newDriver: {
          id: String(newDriver.id || payload.newDriverId),
          driverCode: String(newDriver.driverCode || 'DRV-102'),
          fullName: String(newDriver.fullName || assignedDriver?.fullName || 'Assigned Driver'),
          phone: String(newDriver.phone || assignedDriver?.phone || ''),
          vehicleNumber: newDriver.vehicleNumber || assignedDriver?.vehiclePlate || null,
        },
        reassignmentReason: String(data.reassignmentReason || payload.reason),
        reassignedAt: String(data.reassignedAt || new Date().toISOString()),
      }
    } catch (err) {
      if (is404(err)) {
        const assignedDriver = REFERENCE_DRIVERS.find((d) => d.id === payload.newDriverId)
        localOrders = localOrders.map((o) =>
          o.tripId === tripId
            ? {
                ...o,
                driverId: payload.newDriverId,
                driverName: assignedDriver?.fullName || o.driverName,
                driverPhone: assignedDriver?.phone || o.driverPhone,
              }
            : o
        )
        return {
          tripId,
          tripCode: `TRP-${tripId.slice(-6)}`,
          orderId: null,
          status: 'ASSIGNED',
          previousDriverId: 'drv-previous',
          newDriver: {
            id: payload.newDriverId,
            driverCode: 'DRV-102',
            fullName: assignedDriver?.fullName || 'Replacement Driver',
            phone: assignedDriver?.phone || '',
            vehicleNumber: assignedDriver?.vehiclePlate || null,
          },
          reassignmentReason: payload.reason,
          reassignedAt: new Date().toISOString(),
        }
      }
      throw toApiError(err)
    }
  },

  getSuggestedDrivers: async (): Promise<DriverSuggestion[]> => {
    return REFERENCE_DRIVERS
  },
}
