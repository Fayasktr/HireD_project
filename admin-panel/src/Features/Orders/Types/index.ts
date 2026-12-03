import type {
  CandidateDriverAvailabilityStatus,
  OrderSource,
  OrderStatus,
} from '../Constants/OrdersConstants'
import { ORDER_VEHICLE_CATEGORY } from '../Constants/OrdersConstants'

export type { CandidateDriverAvailabilityStatus, OrderSource, OrderStatus }

export type VehicleCategory =
  | (typeof ORDER_VEHICLE_CATEGORY)[keyof typeof ORDER_VEHICLE_CATEGORY]
  | (string & {})

export interface CandidateDriverConflictTrip {
  id: string
  code: string
  scheduledAt: string
  expectedCompletionAt?: string | null
  estimatedPickupArrivalAt?: string | null
}

export interface DriverSuggestion {
  id: string
  driverCode?: string
  fullName: string
  phone: string
  vehicleModel?: string | null
  vehiclePlate?: string | null
  vehicleNumber?: string | null
  rating?: number | null
  distanceKm?: number
  isActive?: boolean
  driverType?: string | null
  availabilityStatus?: CandidateDriverAvailabilityStatus
  availabilityLabel?: string
  isSelectable?: boolean
  requiresOverride?: boolean
  conflictTrip?: CandidateDriverConflictTrip | null
}

export interface OrderVehicle {
  id?: string
  vehicleType?: string | null
  fuelType?: string | null
  transmission?: string | null
  vehicleNumber?: string | null
  makeAndModel?: string | null
}

export interface OrderCustomChecklistItem {
  id?: string
  label: string
  type?: string
  required: boolean
}

export interface OrderDraftVehicleData {
  vehicleType?: string | null
  fuelType?: string | null
  transmission?: string | null
  registrationNumber?: string | null
  makeAndModel?: string | null
  hasKey?: boolean
  notes?: string | null
}

export interface OrderB2CTripDetail {
  customerName: string
  customerPhone: string
  customerEmail: string | null
  extraContactPhone: string | null
  trackingToken: string | null
  packageId: string | null
  packageName: string | null
  customerRating: number | null
  customerFeedback: string | null
}

export interface OrderTripDetail {
  id: string
  code: string
  status: string
  driverId: string
  driverName: string
  driverPhone: string
  vehicleNumber?: string | null
  secondaryVehicleNumber?: string | null
  vehicleNeeded?: string | null
  scheduledAt?: string | null
  startedAt?: string | null
  completedAt?: string | null
  notes?: string | null
  dropOtp?: string | null
  yardReceiverOtp?: string | null
  b2cLinkOtp?: string | null
  vehiclePhotos?: unknown
  secondaryVehiclePhotos?: unknown
  handoverChecklist?: {
    keyHandoverConfirmed?: boolean
    items?: Array<{ id?: string; label?: string; checked?: boolean }>
  } | null
  customChecklistItems?: unknown
  startOdometerReading?: number | null
  endOdometerReading?: number | null
  odometerDistanceKm?: number | null
  gpsDistanceKm?: number | null
  discrepancyPercent?: number | null
  outcome?: string | null
  b2cDetail?: OrderB2CTripDetail | null
}

export interface OrderCategoryDetails {
  category: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C' | string
  entityType: 'B2B' | 'B2C'
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null
  otpRequired: boolean
  yardRuleRequired: boolean
  deliveryDetails?: {
    yardRuleRequired: boolean
    reportingAt: string | null
    receiverName: string
    receiverPhone: string
    receiverEmail: string | null
    additionalPhones: string[]
    deliveryOtp: string | null
  }
  returnDetails?: {
    collectionPointAddress: string
    collectionPointShortName: string | null
    yardAddress: string
    yardShortName: string | null
    yardRuleRequired: boolean
    reportingAt: string | null
    yardReceiverName: string
    yardReceiverPhone: string
    yardReceiverEmail: string | null
    additionalPhones: string[]
    yardReceiverOtp: string | null
  }
  vehicleChangeDetails?: {
    primaryVehicle: OrderVehicle | null
    secondaryVehicle: OrderVehicle | null
    yardRuleRequired: boolean
    reportingAt: string | null
    receiverName: string
    receiverPhone: string
    receiverEmail: string | null
    additionalPhones: string[]
    handoverChecklist?: {
      keyHandoverConfirmed?: boolean
      items?: Array<{ id?: string; label?: string; checked?: boolean }>
    } | null
    keyHandoverConfirmed?: boolean
    primaryVehiclePhotos?: unknown
    secondaryVehiclePhotos?: unknown
  }
  otherWorksDetails?: {
    workType: string | null
    otpRequired: boolean
    yardRuleRequired: boolean
    reportingAt: string | null
    customChecklistConfig: OrderCustomChecklistItem[] | null
    customChecklistItems?: unknown
    receiverName: string
    receiverPhone: string
    receiverEmail: string | null
    additionalPhones: string[]
  }
  b2cDetails?: {
    b2cType: 'ONE_WAY' | 'ROUND_TRIP'
    customerName: string
    customerPhone: string
    customerEmail: string | null
    extraContactPhone: string | null
    additionalPhones: string[]
    b2cLinkOtp: string | null
    trackingToken?: string | null
    packageId?: string | null
    packageName?: string | null
    customerRating?: number | null
    customerFeedback?: string | null
  }
}

export interface Order {
  id: string
  pickupRegionId?: string | null
  orderCode: string
  companyId: string
  companyName: string
  status: OrderStatus
  source: OrderSource
  entityType?: 'B2B' | 'B2C'
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C' | string | null
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null
  otpRequired?: boolean
  yardRuleRequired?: boolean
  workType?: string | null
  customChecklistConfig?: OrderCustomChecklistItem[] | null
  pickupAddress: string
  pickupShortName?: string | null
  pickupLatitude: number
  pickupLongitude: number
  dropAddress: string
  dropShortName?: string | null
  dropLatitude: number
  dropLongitude: number
  vehicle?: OrderVehicle | null
  secondaryVehicleId?: string | null
  secondaryVehicle?: OrderVehicle | null
  draftVehicleData?: OrderDraftVehicleData | null
  vehicleNeeded: string
  vehicleNumber?: string | null
  makeAndModel?: string | null
  gearType?: 'AUTOMATIC' | 'MANUAL' | string | null
  fuelType?: 'ELECTRIC' | 'FUEL' | string | null
  automatic?: boolean
  isElectric?: boolean
  goodsType: string
  cargoWeightKg: number
  distance?: number
  distanceKm: number
  eta?: number
  etaMinutes: number
  scheduledDate: string
  scheduledTime: string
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
  trip?: OrderTripDetail | null
  driverId?: string | null
  driverName?: string | null
  driverPhone?: string | null
  createdAt: string
  updatedAt: string
}

export interface OrderSummary {
  totalOrders: number
  received: number
  accepted: number
  assigned: number
  rejected: number
}

export interface OrderPagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface OrderFilterValues {
  status?: 'ALL_TRIAGE' | OrderStatus
  companyId?: string
  regionId?: string
  date?: string
  fromDate?: string
  toDate?: string
  limit?: number
}

export interface OrderListParams {
  page?: number
  limit?: number
  status?: 'ALL_TRIAGE' | OrderStatus
  companyId?: string
  vehicleNeeded?: string
  date?: string
  fromDate?: string
  toDate?: string
  search?: string
  sort?: 'asc' | 'desc' | string
  entityType?: 'B2B' | 'B2C'
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C' | string
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP'
  regionId?: string
  includeCompleted?: boolean
  isBackdated?: boolean
  hasDiscrepancy?: boolean
  isDiscrepancyHeld?: boolean
}

export interface OrderListResponse {
  items: Order[]
  pagination: OrderPagination
  summary: OrderSummary
}

export interface OrderDetailResponse {
  order: Order
  suggestedDrivers: DriverSuggestion[]
}

export interface CreateManualOrderInput {
  pickupRegionId?: string
  companyId: string
  source?: OrderSource
  pickupAddress: string
  pickupLatitude: number
  pickupLongitude: number
  dropAddress: string
  dropLatitude: number
  dropLongitude: number
  vehicleNeeded: string
  vehicleNumber?: string | null
  gearType?: 'AUTOMATIC' | 'MANUAL' | string
  fuelType?: 'ELECTRIC' | 'FUEL' | string
  automatic?: boolean
  isElectric?: boolean
  goodsType?: string
  cargoWeightKg?: number
  distance?: number
  distanceKm: number
  eta?: number
  etaMinutes: number
  scheduledDate: string
  scheduledTime: string
  fare?: number | null
  amount?: number | null
  contactName?: string
  contactPhone?: string
  contactEmail?: string | null
  additionalPhones?: string[]
  workType?: string | null
  otpRequired?: boolean
  yardRuleRequired?: boolean
  customChecklistConfig?: OrderCustomChecklistItem[] | null
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | string
  notes?: string
}

export interface UpdateManualOrderInput {
  pickupAddress?: string
  pickupLatitude?: number
  pickupLongitude?: number
  dropAddress?: string
  dropLatitude?: number
  dropLongitude?: number
  vehicleNeeded?: string
  vehicleNumber?: string | null
  gearType?: 'AUTOMATIC' | 'MANUAL' | string
  fuelType?: 'ELECTRIC' | 'FUEL' | string
  automatic?: boolean
  isElectric?: boolean
  goodsType?: string
  cargoWeightKg?: number
  distance?: number
  distanceKm?: number
  eta?: number
  etaMinutes?: number
  scheduledDate?: string
  scheduledTime?: string
  fare?: number | null
  amount?: number | null
  contactName?: string
  contactPhone?: string
  contactEmail?: string | null
  additionalPhones?: string[]
  workType?: string | null
  otpRequired?: boolean
  yardRuleRequired?: boolean
  customChecklistConfig?: OrderCustomChecklistItem[] | null
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | string
  notes?: string
}

export interface ClientFareEstimateSummary {
  chartId: string
  chartName: string
  source: 'COMPANY_CUSTOM' | 'GLOBAL_DEFAULT'
  pricingMode: 'EXCESS_KM' | 'PROGRESSIVE' | 'TOTAL_KM'
  distanceKm: number
  baseFare: number
  ratePerKm: number
  billableKm: number
  distanceFare: number
  estimatedFare: number
}

export interface DriverPayoutEstimateSummary {
  driverId: string
  driverName: string
  driverType: 'SALARIED' | 'COMMISSION' | 'OUTSOURCED'
  chartId: string | null
  chartName: string | null
  distanceKm: number
  scheduledAt: string
  isAfterEightPm: boolean
  timeBandLabel: 'STANDARD' | 'AFTER_8_PM'
  baseRate: number | null
  applicablePercent: number | null
  estimatedPayout: number | null
  requiresManualShare: boolean
}

export interface OrderEstimateResponse {
  orderId: string
  hasEstimate: boolean
  priceMasked: boolean
  clientEstimate: ClientFareEstimateSummary | null
  driverPayoutEstimate: DriverPayoutEstimateSummary | null
}

export interface AcceptOrderInput {
  amount?: number
  fare?: number
  note?: string
  driverId?: string | null
  opsOverrideConfirm?: boolean
}

export interface AdjustFareInput {
  amount: number
  reason: string
}

export interface RejectOrderInput {
  reason: string
}

export interface CreditDecisionInput {
  action: 'APPROVE' | 'REJECT'
  reason: string
  amount?: number
  driverId?: string | null
  opsOverrideConfirm?: boolean
}

export interface CreditDecisionResult {
  id: string
  code: string
  status: OrderStatus
  isCreditHeld: boolean
  creditHeldReason: string | null
  decision: 'APPROVE' | 'REJECT'
  reason: string
  decidedByAdminId: string
}

export interface DispatchOrderInput {
  driverId: string
  scheduledAt: string
  amount?: number
  note?: string
  opsOverrideConfirm?: boolean
}

export interface ReassignDriverInput {
  newDriverId: string
  reason: string
  opsOverrideConfirm?: boolean
}

export interface AcceptedOrderResult {
  id: string
  code: string
  status: OrderStatus
  amount: number
  deliveryOtp: string
  fareConfirmedAt: string
  fareAdjustmentNote?: string | null
}

export interface AdjustedFareResult {
  id: string
  code: string
  status: OrderStatus
  amount: number
  previousAmount?: number | null
  fareAdjustmentNote: string
  fareConfirmedAt: string
}

export interface RejectedOrderResult {
  id: string
  code: string
  status: OrderStatus
  rejectionReason: string
  rejectionNotedAt: string
  emailDispatched?: boolean
}

export interface DispatchedTripDetails {
  id: string
  code: string
  status: string
  driverId: string
  driverName: string
  driverPhone: string
  vehicleNumber: string
  scheduledAt: string
  dropOtp: string
}

export interface DispatchOrderResult {
  orderId: string
  orderCode: string
  orderStatus: OrderStatus
  trip: DispatchedTripDetails
}

export interface ReassignedTripDriver {
  id: string
  driverCode: string
  fullName: string
  phone: string
  vehicleNumber: string | null
}

export interface ReassignedTripResult {
  tripId: string
  tripCode: string
  orderId: string | null
  status: string
  previousDriverId: string
  newDriver: ReassignedTripDriver
  reassignmentReason: string
  reassignedAt: string
}

export * from './analytics.types'
