import { HTTP_STATUS } from '@/Lib/Constants'
import { httpClient } from '@/Lib/Http/Client'
import { toApiError } from '@/Lib/Http/Errors'
import { ORDER_ENDPOINTS } from '@/Features/Orders/Api/Endpoints'
import type {
  Order,
  OrderVehicle,
  OrderCategoryDetails,
  OrderCustomChecklistItem,
  OrderDraftVehicleData,
  OrderTripDetail,
  DriverSuggestion,
  OrderListParams,
  OrderListResponse,
  OrderDetailResponse,
  CreateManualOrderInput,
  UpdateManualOrderInput,
  AcceptOrderInput,
  OrderEstimateResponse,
  AdjustFareInput,
  RejectOrderInput,
  CreditDecisionInput,
  CreditDecisionResult,
  DispatchOrderInput,
  ReassignDriverInput,
  AcceptedOrderResult,
  AdjustedFareResult,
  RejectedOrderResult,
  DispatchOrderResult,
  ReassignedTripResult,
  OrderAnalyticsResponse,
  OrderAnalyticsTimeframe,
  OrderAnalyticsQueryParams,
} from '@/Features/Orders/Types'

interface RawVehicleDto {
  id?: string
  vehicleType?: string | null
  fuelType?: string | null
  transmission?: string | null
  vehicleNumber?: string | null
  makeAndModel?: string | null
}

interface RawOrderDto {
  id?: string | number
  code?: string
  orderCode?: string
  companyId?: string
  company?: {
    id?: string
    companyName?: string
    contactPerson?: string
    contactPhone?: string
    contactEmail?: string
  }
  companyName?: string
  status?: Order['status']
  source?: Order['source']
  pickupRegionId?: string | null
  entityType?: 'B2B' | 'B2C'
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C' | string | null
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null
  otpRequired?: boolean
  yardRuleRequired?: boolean
  workType?: string | null
  customChecklistConfig?: OrderCustomChecklistItem[] | null
  pickupAddress?: string
  pickupShortName?: string | null
  pickupLatitude?: number
  pickupLongitude?: number
  dropAddress?: string
  dropShortName?: string | null
  dropLatitude?: number
  dropLongitude?: number
  vehicleNeeded?: string
  vehicleNumber?: string | null
  makeAndModel?: string | null
  vehicle?: RawVehicleDto | null
  secondaryVehicleId?: string | null
  secondaryVehicle?: RawVehicleDto | null
  draftVehicleData?: OrderDraftVehicleData | null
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
  scheduledStartAt?: string | null
  scheduledEndAt?: string | null
  reportingAt?: string | null
  fare?: number | null
  amount?: number | null
  estimatedAmount?: number | null
  deliveryOtp?: string | null
  yardReceiverOtp?: string | null
  b2cLinkOtp?: string | null
  rejectionReason?: string | null
  rejectionNotedAt?: string | null
  isCreditHeld?: boolean
  creditHeldReason?: string | null
  fareAdjustmentReason?: string | null
  fareAdjustmentNote?: string | null
  contactName?: string | null
  contactPhone?: string | null
  contactEmail?: string | null
  additionalPhones?: string[]
  notes?: string | null
  categoryDetails?: OrderCategoryDetails | null
  tripId?: string | null
  driverId?: string | null
  driverName?: string | null
  driverPhone?: string | null
  trip?: Partial<OrderTripDetail> | null
  createdAt?: string
  updatedAt?: string
}

interface RawDriverDto {
  id?: string | number
  driverCode?: string
  fullName?: string
  name?: string
  phone?: string
  vehicleModel?: string | null
  vehicleType?: string | null
  vehiclePlate?: string | null
  vehicleNumber?: string | null
  rating?: number | null
  distanceKm?: number
  isActive?: boolean
  driverType?: string | null
  availabilityStatus?: DriverSuggestion['availabilityStatus']
  availabilityLabel?: string
  isSelectable?: boolean
  requiresOverride?: boolean
  conflictTrip?: DriverSuggestion['conflictTrip']
}

export function resetLocalOrders(): void {
  // Retained for test setup compatibility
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

function toIstDateAndTime(isoString?: string): { date: string; time: string } | null {
  if (!isoString) return null
  const parsed = new Date(isoString)
  if (Number.isNaN(parsed.getTime())) return null

  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(parsed)

  const get = (type: string) => parts.find((p) => p.type === type)?.value || ''
  const hour = get('hour') === '24' ? '00' : get('hour')
  return {
    date: `${get('year')}-${get('month')}-${get('day')}`,
    time: `${hour}:${get('minute')}`,
  }
}

function toOrderVehicle(raw?: RawVehicleDto | null): OrderVehicle | null {
  if (!raw) return null
  return {
    ...(raw.id ? { id: raw.id } : {}),
    vehicleType: raw.vehicleType || null,
    fuelType: raw.fuelType || null,
    transmission: raw.transmission || null,
    vehicleNumber: raw.vehicleNumber || null,
    makeAndModel: raw.makeAndModel || null,
  }
}

function mapRawTrip(raw?: Partial<OrderTripDetail> | null): OrderTripDetail | null {
  if (!raw?.id) return null
  return {
    id: String(raw.id),
    code: String(raw.code || ''),
    status: String(raw.status || ''),
    driverId: String(raw.driverId || ''),
    driverName: String(raw.driverName || ''),
    driverPhone: String(raw.driverPhone || ''),
    vehicleNumber: raw.vehicleNumber ?? null,
    secondaryVehicleNumber: raw.secondaryVehicleNumber ?? null,
    vehicleNeeded: raw.vehicleNeeded ?? null,
    scheduledAt: raw.scheduledAt ?? null,
    startedAt: raw.startedAt ?? null,
    completedAt: raw.completedAt ?? null,
    notes: raw.notes ?? null,
    dropOtp: raw.dropOtp ?? null,
    yardReceiverOtp: raw.yardReceiverOtp ?? null,
    b2cLinkOtp: raw.b2cLinkOtp ?? null,
    vehiclePhotos: raw.vehiclePhotos ?? null,
    secondaryVehiclePhotos: raw.secondaryVehiclePhotos ?? null,
    handoverChecklist: raw.handoverChecklist ?? null,
    customChecklistItems: raw.customChecklistItems ?? null,
    startOdometerReading: raw.startOdometerReading ?? null,
    endOdometerReading: raw.endOdometerReading ?? null,
    odometerDistanceKm: raw.odometerDistanceKm ?? null,
    gpsDistanceKm: raw.gpsDistanceKm ?? null,
    discrepancyPercent: raw.discrepancyPercent ?? null,
    outcome: raw.outcome ?? null,
    b2cDetail: raw.b2cDetail ?? null,
  }
}

function mapRawOrder(raw: RawOrderDto): Order {
  const istSchedule = toIstDateAndTime(raw.scheduledAt)
  const vehicleObj = toOrderVehicle(raw.vehicle)
  const secondaryVehicleObj = toOrderVehicle(raw.secondaryVehicle)
  const tripObj = mapRawTrip(raw.trip)

  const vehicleNumber = vehicleObj?.vehicleNumber || raw.vehicleNumber || null
  const makeAndModel = vehicleObj?.makeAndModel || raw.makeAndModel || null
  const fuelType = (vehicleObj?.fuelType || raw.fuelType) as Order['fuelType']
  const gearType = (raw.gearType || vehicleObj?.transmission) as Order['gearType']
  const isElectric = Boolean(
    raw.isElectric !== undefined && raw.isElectric !== null
      ? raw.isElectric
      : raw.fuelType === 'ELECTRIC' || vehicleObj?.fuelType?.toUpperCase() === 'ELECTRIC'
  )

  return {
    id: String(raw.id ?? ''),
    orderCode: String(raw.code || raw.orderCode || ''),
    companyId: String(raw.companyId || raw.company?.id || ''),
    companyName: String(raw.company?.companyName || raw.companyName || ''),
    status: raw.status || 'RECEIVED',
    source: raw.source || 'B2B_PORTAL',
    entityType: raw.entityType,
    category: raw.category ?? null,
    b2cType: raw.b2cType ?? null,
    otpRequired: raw.otpRequired,
    yardRuleRequired: raw.yardRuleRequired,
    workType: raw.workType ?? null,
    customChecklistConfig: raw.customChecklistConfig ?? null,
    pickupRegionId: raw.pickupRegionId ?? null,
    pickupAddress: raw.pickupAddress || '',
    pickupShortName: raw.pickupShortName ?? null,
    pickupLatitude: Number(raw.pickupLatitude || 0),
    pickupLongitude: Number(raw.pickupLongitude || 0),
    dropAddress: raw.dropAddress || '',
    dropShortName: raw.dropShortName ?? null,
    dropLatitude: Number(raw.dropLatitude || 0),
    dropLongitude: Number(raw.dropLongitude || 0),
    vehicle: vehicleObj,
    secondaryVehicleId: raw.secondaryVehicleId ?? secondaryVehicleObj?.id ?? null,
    secondaryVehicle: secondaryVehicleObj,
    draftVehicleData: raw.draftVehicleData ?? null,
    vehicleNeeded: raw.vehicleNeeded || vehicleObj?.vehicleType || '—',
    vehicleNumber,
    makeAndModel,
    gearType,
    fuelType,
    automatic: Boolean(raw.automatic ?? (gearType === 'AUTOMATIC')),
    isElectric,
    goodsType: raw.goodsType || '',
    cargoWeightKg: raw.cargoWeightKg != null ? Number(raw.cargoWeightKg) : 0,
    distanceKm: raw.distanceKm != null ? Number(raw.distanceKm) : 0,
    etaMinutes: raw.etaMinutes != null ? Number(raw.etaMinutes) : 0,
    scheduledDate: istSchedule?.date || raw.scheduledDate || '',
    scheduledTime: istSchedule?.time || raw.scheduledTime || '',
    scheduledAt: raw.scheduledAt,
    scheduledStartAt: raw.scheduledStartAt ?? null,
    scheduledEndAt: raw.scheduledEndAt ?? null,
    reportingAt: raw.reportingAt ?? null,
    fare: raw.amount ?? raw.fare ?? null,
    amount: raw.amount ?? raw.fare ?? null,
    estimatedAmount: raw.estimatedAmount ?? null,
    deliveryOtp: raw.deliveryOtp || null,
    yardReceiverOtp: raw.yardReceiverOtp ?? raw.trip?.yardReceiverOtp ?? null,
    b2cLinkOtp: raw.b2cLinkOtp ?? raw.trip?.b2cLinkOtp ?? null,
    rejectionReason: raw.rejectionReason || null,
    rejectionNotedAt: raw.rejectionNotedAt ?? null,
    isCreditHeld: raw.isCreditHeld,
    creditHeldReason: raw.creditHeldReason ?? null,
    fareAdjustmentReason: raw.fareAdjustmentNote || raw.fareAdjustmentReason || null,
    fareAdjustmentNote: raw.fareAdjustmentNote || null,
    contactName: raw.contactName || raw.company?.contactPerson || null,
    contactPhone: raw.contactPhone || raw.company?.contactPhone || null,
    contactEmail: raw.contactEmail ?? raw.company?.contactEmail ?? null,
    additionalPhones: raw.additionalPhones ?? [],
    notes: raw.notes || null,
    categoryDetails: raw.categoryDetails ?? null,
    tripId: raw.trip?.id || raw.tripId || null,
    trip: tripObj,
    driverId: raw.trip?.driverId || raw.driverId || null,
    driverName: raw.trip?.driverName || raw.driverName || null,
    driverPhone: raw.trip?.driverPhone || raw.driverPhone || null,
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  }
}

const inFlightOrderRequests = new Map<string, Promise<OrderListResponse>>()

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const ALLOWED_ORDER_TRIAGE_QUERY_KEYS = [
  'page',
  'limit',
  'status',
  'companyId',
  'vehicleNeeded',
  'date',
  'fromDate',
  'toDate',
  'search',
  'entityType',
  'category',
  'b2cType',
  'regionId',
  'includeCompleted',
  'isBackdated',
  'hasDiscrepancy',
  'isDiscrepancyHeld',
  'sort',
] as const

/**
 * Whitelists only backend-accepted `listTriageOrdersQuerySchema` keys so strict
 * query validation never receives legacy parameters like `regions` or `region`.
 */
function buildOrderTriageQueryParams(params?: OrderListParams): Record<string, unknown> {
  if (!params) return {}
  const record = params as Record<string, unknown>
  const queryParams: Record<string, unknown> = {}

  for (const key of ALLOWED_ORDER_TRIAGE_QUERY_KEYS) {
    const val = record[key]
    if (val === undefined || val === null || val === '') continue
    if (key === 'regionId' && (typeof val !== 'string' || !UUID_REGEX.test(val.trim()))) {
      continue
    }
    queryParams[key] = typeof val === 'string' ? val.trim() : val
  }

  return queryParams
}

export const orderApi = {
  getOrders: async (params?: OrderListParams): Promise<OrderListResponse> => {
    const queryParams = buildOrderTriageQueryParams(params)
    const key = JSON.stringify(queryParams)
    const existing = inFlightOrderRequests.get(key)
    if (existing) {
      return existing
    }

    const promise = (async () => {
      try {
        const res = await httpClient.get(ORDER_ENDPOINTS.TRIAGE, { params: queryParams })
        const data = res.data?.data || res.data
        const rawItems = data?.items || (Array.isArray(data) ? data : [])
        const items: Order[] = rawItems.map(mapRawOrder)

        const pagination = data?.pagination || {
          page: params?.page || 1,
          limit: params?.limit || (items.length || 10),
          total: data?.total ?? items.length,
          totalPages: data?.totalPages ?? 1,
        }

        return {
          items,
          pagination,
          summary: data?.summary || calculateSummary(items),
        }
      } catch (err) {
        throw toApiError(err)
      } finally {
        inFlightOrderRequests.delete(key)
      }
    })()

    inFlightOrderRequests.set(key, promise)
    return promise
  },

  getOrderById: async (id: string): Promise<OrderDetailResponse> => {
    try {
      const res = await httpClient.get(ORDER_ENDPOINTS.ORDER_BY_ID(id))
      const data = res.data?.data || res.data
      const raw = data?.order || data
      const order = mapRawOrder(raw)

      const suggestedDrivers: DriverSuggestion[] = (data?.suggestedDrivers || []).map(
        (drv: RawDriverDto) => ({
          id: String(drv.id),
          fullName: String(drv.fullName || drv.name || '—'),
          phone: String(drv.phone || ''),
          vehicleModel: drv.vehicleModel || drv.vehicleType || null,
          vehiclePlate: drv.vehiclePlate || drv.vehicleNumber || null,
          vehicleNumber: drv.vehicleNumber || drv.vehiclePlate || null,
          rating: typeof drv.rating === 'number' ? drv.rating : undefined,
          distanceKm: typeof drv.distanceKm === 'number' ? drv.distanceKm : 0,
          isActive: drv.isActive ?? true,
        })
      )

      return {
        order,
        suggestedDrivers,
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  createOrder: async (payload: CreateManualOrderInput): Promise<Order> => {
    try {
      const scheduledAt = new Date(`${payload.scheduledDate}T${payload.scheduledTime}:00+05:30`).toISOString()
      const fareAmount = payload.amount !== undefined && payload.amount !== null
        ? Number(payload.amount)
        : (payload.fare !== undefined && payload.fare !== null ? Number(payload.fare) : undefined)

      const backendPayload: Record<string, unknown> = {
        companyId: payload.companyId,
        pickupRegionId: payload.pickupRegionId,
        category: payload.category,
        source: payload.source || 'PHONE_WHATSAPP',
        pickupAddress: payload.pickupAddress,
        pickupLatitude: Number(payload.pickupLatitude),
        pickupLongitude: Number(payload.pickupLongitude),
        dropAddress: payload.dropAddress,
        dropLatitude: Number(payload.dropLatitude),
        dropLongitude: Number(payload.dropLongitude),
        vehicleNeeded: payload.vehicleNeeded,
        vehicleNumber: payload.vehicleNumber || undefined,
        gearType: payload.gearType || (payload.automatic ? 'AUTOMATIC' : 'MANUAL'),
        fuelType: payload.fuelType || (payload.isElectric ? 'ELECTRIC' : 'FUEL'),
        automatic: Boolean(payload.automatic ?? (payload.gearType === 'AUTOMATIC')),
        isElectric: Boolean(payload.isElectric ?? (payload.fuelType === 'ELECTRIC')),
        goodsType: payload.goodsType || undefined,
        cargoWeightKg: payload.cargoWeightKg ? Number(payload.cargoWeightKg) : undefined,
        distance: payload.distance !== undefined ? Number(payload.distance) : (payload.distanceKm ? Number(payload.distanceKm) : undefined),
        distanceKm: payload.distanceKm ? Number(payload.distanceKm) : undefined,
        eta: payload.eta !== undefined ? Number(payload.eta) : (payload.etaMinutes ? Number(payload.etaMinutes) : undefined),
        etaMinutes: payload.etaMinutes ? Number(payload.etaMinutes) : undefined,
        scheduledAt,
        fare: fareAmount,
        amount: fareAmount,
        contactName: payload.contactName || 'Corporate SPOC',
        contactPhone: payload.contactPhone || '9876543210',
        notes: payload.notes || undefined,
      }

      let res
      try {
        res = await httpClient.post(ORDER_ENDPOINTS.ORDERS, backendPayload)
      } catch (err: unknown) {
        const errorObj = err as { response?: { status?: number; data?: { message?: string } } }
        // Fail-closed defensive retry with strictly sanitized fields if real backend rejected extra keys
        if (
          errorObj?.response?.status === HTTP_STATUS.BAD_REQUEST &&
          typeof errorObj?.response?.data?.message === 'string' &&
          errorObj.response.data.message.includes('Unrecognized key')
        ) {
          const strictPayload = {
            companyId: payload.companyId,
            pickupRegionId: payload.pickupRegionId,
            category: payload.category,
            source: payload.source || 'PHONE_WHATSAPP',
            pickupAddress: payload.pickupAddress,
            pickupLatitude: Number(payload.pickupLatitude),
            pickupLongitude: Number(payload.pickupLongitude),
            dropAddress: payload.dropAddress,
            dropLatitude: Number(payload.dropLatitude),
            dropLongitude: Number(payload.dropLongitude),
            scheduledAt,
            vehicleNeeded: payload.vehicleNeeded,
            automatic: Boolean(payload.automatic ?? (payload.gearType === 'AUTOMATIC')),
            isElectric: Boolean(payload.isElectric ?? (payload.fuelType === 'ELECTRIC')),
            contactName: payload.contactName || 'Corporate SPOC',
            contactPhone: payload.contactPhone || '9876543210',
            notes: payload.notes || undefined,
            amount: fareAmount,
          }
          res = await httpClient.post(ORDER_ENDPOINTS.ORDERS, strictPayload)
        } else {
          throw err
        }
      }

      const data = res.data?.data || res.data
      const raw = data?.order || data
      return mapRawOrder(raw)
    } catch (err) {
      throw toApiError(err)
    }
  },

  updateManualOrder: async (id: string, payload: UpdateManualOrderInput): Promise<Order> => {
    try {
      const scheduledAt =
        payload.scheduledDate && payload.scheduledTime
          ? new Date(`${payload.scheduledDate}T${payload.scheduledTime}:00+05:30`).toISOString()
          : undefined

      const backendPayload: Record<string, unknown> = {
        ...(payload.pickupAddress !== undefined ? { pickupAddress: payload.pickupAddress } : {}),
        ...(payload.pickupLatitude !== undefined ? { pickupLatitude: Number(payload.pickupLatitude) } : {}),
        ...(payload.pickupLongitude !== undefined ? { pickupLongitude: Number(payload.pickupLongitude) } : {}),
        ...(payload.dropAddress !== undefined ? { dropAddress: payload.dropAddress } : {}),
        ...(payload.dropLatitude !== undefined ? { dropLatitude: Number(payload.dropLatitude) } : {}),
        ...(payload.dropLongitude !== undefined ? { dropLongitude: Number(payload.dropLongitude) } : {}),
        ...(scheduledAt !== undefined ? { scheduledAt } : {}),
        ...(payload.vehicleNeeded !== undefined ? { vehicleNeeded: payload.vehicleNeeded } : {}),
        ...(payload.automatic !== undefined ? { automatic: Boolean(payload.automatic) } : {}),
        ...(payload.isElectric !== undefined ? { isElectric: Boolean(payload.isElectric) } : {}),
        ...(payload.contactName !== undefined ? { contactName: payload.contactName } : {}),
        ...(payload.contactPhone !== undefined ? { contactPhone: payload.contactPhone } : {}),
        ...(payload.contactEmail !== undefined ? { contactEmail: payload.contactEmail } : {}),
        ...(payload.additionalPhones !== undefined ? { additionalPhones: payload.additionalPhones } : {}),
        ...(payload.workType !== undefined ? { workType: payload.workType } : {}),
        ...(payload.otpRequired !== undefined ? { otpRequired: payload.otpRequired } : {}),
        ...(payload.yardRuleRequired !== undefined ? { yardRuleRequired: payload.yardRuleRequired } : {}),
        ...(payload.customChecklistConfig !== undefined
          ? {
              customChecklistConfig: payload.customChecklistConfig
                ? payload.customChecklistConfig.map((item) => ({
                    id: item.id,
                    label: item.label,
                    type: item.type ?? 'checkbox',
                    required: Boolean(item.required),
                  }))
                : null,
            }
          : {}),
        ...(payload.amount !== undefined && payload.amount !== null ? { amount: Number(payload.amount) } : {}),
        ...(payload.notes !== undefined ? { notes: payload.notes } : {}),
      }

      const res = await httpClient.patch(ORDER_ENDPOINTS.ORDER_BY_ID(id), backendPayload)
      const data = res.data?.data || res.data
      const raw = data?.order || data
      return mapRawOrder(raw)
    } catch (err) {
      throw toApiError(err)
    }
  },

  updateOrder: async (id: string, payload: UpdateManualOrderInput): Promise<Order> => {
    return orderApi.updateManualOrder(id, payload)
  },

  getOrderEstimate: async (
    id: string,
    driverId?: string,
    routeOverride?: {
      pickupLatitude: number
      pickupLongitude: number
      dropLatitude: number
      dropLongitude: number
    }
  ): Promise<OrderEstimateResponse> => {
    try {
      const res = await httpClient.get(ORDER_ENDPOINTS.ESTIMATE(id), {
        params: {
          ...(driverId ? { driverId } : {}),
          ...(routeOverride ?? {}),
        },
      })
      const data = res.data?.data || res.data
      return data as OrderEstimateResponse
    } catch (err) {
      throw toApiError(err)
    }
  },

  acceptOrder: async (id: string, payload: AcceptOrderInput): Promise<AcceptedOrderResult> => {
    try {
      const explicitAmount = payload.amount !== undefined ? payload.amount : payload.fare
      const driverId = payload.driverId || undefined
      const res = await httpClient.post(ORDER_ENDPOINTS.ACCEPT(id), {
        ...(explicitAmount !== undefined && explicitAmount > 0 ? { amount: explicitAmount } : {}),
        note: payload.note || undefined,
        ...(driverId ? { driverId } : {}),
        ...(payload.opsOverrideConfirm ? { opsOverrideConfirm: true } : {}),
      })
      const data = res.data?.data || res.data

      const result: AcceptedOrderResult = {
        id: String(data.id || id),
        code: String(data.code || ''),
        status: data.status || (driverId ? 'ASSIGNED' : 'ACCEPTED'),
        amount: Number(data.amount ?? explicitAmount ?? 0),
        deliveryOtp: data.deliveryOtp ? String(data.deliveryOtp) : '',
        fareConfirmedAt: String(data.fareConfirmedAt || new Date().toISOString()),
        fareAdjustmentNote: data.fareAdjustmentNote || null,
      }

      return result
    } catch (err) {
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
      return {
        id: String(data.id || id),
        code: String(data.code || ''),
        status: data.status || 'ACCEPTED',
        amount: Number(data.amount || payload.amount),
        previousAmount: data.previousAmount != null ? Number(data.previousAmount) : null,
        fareAdjustmentNote: String(data.fareAdjustmentNote || payload.reason),
        fareConfirmedAt: String(data.fareConfirmedAt || new Date().toISOString()),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  rejectOrder: async (id: string, payload: RejectOrderInput): Promise<RejectedOrderResult> => {
    try {
      const res = await httpClient.post(ORDER_ENDPOINTS.REJECT(id), {
        reason: payload.reason,
      })
      const data = res.data?.data || res.data
      return {
        id: String(data.id || id),
        code: String(data.code || ''),
        status: 'REJECTED',
        rejectionReason: String(data.rejectionReason || payload.reason),
        rejectionNotedAt: String(data.rejectionNotedAt || new Date().toISOString()),
        emailDispatched: Boolean(data.emailDispatched),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  decideCreditHold: async (id: string, payload: CreditDecisionInput): Promise<CreditDecisionResult> => {
    try {
      const res = await httpClient.post(ORDER_ENDPOINTS.CREDIT_DECISION(id), {
        action: payload.action,
        reason: payload.reason,
        ...(payload.amount !== undefined && payload.amount > 0 ? { amount: payload.amount } : {}),
        ...(payload.driverId ? { driverId: payload.driverId } : {}),
        ...(payload.opsOverrideConfirm ? { opsOverrideConfirm: true } : {}),
      })
      const data = res.data?.data || res.data
      return {
        id: String(data.id || id),
        code: String(data.code || ''),
        status: data.status || (payload.action === 'APPROVE' ? 'ACCEPTED' : 'REJECTED'),
        isCreditHeld: Boolean(data.isCreditHeld),
        creditHeldReason: data.creditHeldReason ?? null,
        decision: data.decision || payload.action,
        reason: String(data.reason || payload.reason),
        decidedByAdminId: String(data.decidedByAdminId || ''),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  dispatchOrder: async (id: string, payload: DispatchOrderInput): Promise<DispatchOrderResult> => {
    try {
      const res = await httpClient.post(ORDER_ENDPOINTS.DISPATCH(id), {
        driverId: payload.driverId,
        scheduledAt: payload.scheduledAt,
        ...(payload.amount !== undefined && payload.amount > 0 ? { amount: payload.amount } : {}),
        ...(payload.note ? { note: payload.note } : {}),
        ...(payload.opsOverrideConfirm ? { opsOverrideConfirm: true } : {}),
      })
      const data = res.data?.data || res.data
      const trip = data?.trip || {}
      return {
        orderId: String(data.orderId || id),
        orderCode: String(data.orderCode || ''),
        orderStatus: 'ASSIGNED',
        trip: {
          id: String(trip.id || ''),
          code: String(trip.code || ''),
          status: 'ASSIGNED',
          driverId: String(trip.driverId || payload.driverId),
          driverName: String(trip.driverName || ''),
          driverPhone: String(trip.driverPhone || ''),
          vehicleNumber: String(trip.vehicleNumber || ''),
          scheduledAt: String(trip.scheduledAt || payload.scheduledAt),
          dropOtp: trip.dropOtp ? String(trip.dropOtp) : '',
        },
      }
    } catch (err) {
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
        ...(payload.opsOverrideConfirm ? { opsOverrideConfirm: true } : {}),
      })
      const data = res.data?.data || res.data
      const newDriver = data?.newDriver || {}
      return {
        tripId: String(data.tripId || tripId),
        tripCode: String(data.tripCode || ''),
        orderId: data.orderId || null,
        status: data.status || 'ASSIGNED',
        previousDriverId: String(data.previousDriverId || ''),
        newDriver: {
          id: String(newDriver.id || payload.newDriverId),
          driverCode: String(newDriver.driverCode || ''),
          fullName: String(newDriver.fullName || ''),
          phone: String(newDriver.phone || ''),
          vehicleNumber: newDriver.vehicleNumber || null,
        },
        reassignmentReason: String(data.reassignmentReason || payload.reason),
        reassignedAt: String(data.reassignedAt || new Date().toISOString()),
      }
    } catch (err) {
      throw toApiError(err)
    }
  },

  getSuggestedDrivers: async (params?: {
    scheduledAt?: string
    excludeTripId?: string
    regionId?: string
    pickupLatitude?: number
    pickupLongitude?: number
  }): Promise<DriverSuggestion[]> => {
    try {
      const queryParams: Record<string, string> = {}
      if (params?.scheduledAt) queryParams.scheduledAt = params.scheduledAt
      if (params?.pickupLatitude != null && params.pickupLongitude != null) {
        queryParams.pickupLatitude = String(params.pickupLatitude)
        queryParams.pickupLongitude = String(params.pickupLongitude)
      }
      if (params?.excludeTripId) queryParams.excludeTripId = params.excludeTripId
      if (params?.regionId) queryParams.regionId = params.regionId

      const res = await httpClient.get(ORDER_ENDPOINTS.CANDIDATE_DRIVERS, {
        params: queryParams,
      })
      const data = res.data?.data || res.data
      const rawDrivers = data?.drivers || data?.items || (Array.isArray(data) ? data : [])
      return rawDrivers.map((drv: RawDriverDto) => ({
        id: String(drv.id),
        driverCode: drv.driverCode,
        fullName: String(drv.fullName || drv.name || '—'),
        phone: String(drv.phone || ''),
        vehicleModel: drv.vehicleModel || drv.vehicleType || null,
        vehiclePlate: drv.vehiclePlate || drv.vehicleNumber || null,
        vehicleNumber: drv.vehicleNumber || drv.vehiclePlate || null,
        rating: typeof drv.rating === 'number' ? drv.rating : undefined,
        distanceKm: typeof drv.distanceKm === 'number' ? drv.distanceKm : 0,
        isActive: drv.isActive ?? true,
        driverType: drv.driverType ?? null,
        availabilityStatus: drv.availabilityStatus ?? 'AVAILABLE',
        availabilityLabel: drv.availabilityLabel ?? 'Available',
        isSelectable: drv.isSelectable ?? true,
        requiresOverride: drv.requiresOverride ?? false,
        conflictTrip: drv.conflictTrip ?? null,
      }))
    } catch {
      return []
    }
  },

  getOrderAnalytics: async (
    params?: OrderAnalyticsTimeframe | OrderAnalyticsQueryParams
  ): Promise<OrderAnalyticsResponse> => {
    try {
      const queryParams: Record<string, string> = {}
      if (typeof params === 'string') {
        queryParams.timeframe = params
      } else if (params) {
        if (params.timeframe) queryParams.timeframe = params.timeframe
        if (params.companyId) queryParams.companyId = params.companyId
        if (params.startDate) queryParams.startDate = params.startDate
        if (params.endDate) queryParams.endDate = params.endDate
      } else {
        queryParams.timeframe = 'WEEK'
      }

      const res = await httpClient.get(ORDER_ENDPOINTS.ANALYTICS, { params: queryParams })
      const data = res.data?.data || res.data
      return data as OrderAnalyticsResponse
    } catch (err) {
      throw toApiError(err)
    }
  },
}
