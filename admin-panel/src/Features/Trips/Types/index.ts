import type { B2CTripType, B2CTripDetail } from './B2CTypes'

export type TripStatus =
  | 'ALL'
  | 'UNASSIGNED'
  | 'ASSIGNED'
  | 'STARTED'
  | 'COMPLETED'
  | 'CANCELLED'
  | 'CLOSED'

export type VehicleRequirementType =
  | 'Car'
  | 'Pickup'
  | 'Van'
  | 'Traveller'
  | 'Executive Sedan'
  | 'SUV/MUV'
  | 'Luxury/Premium'
  | 'Hatchback/Compact'
  | 'Commercial Van/Shuttle'

export interface TripLocationPoint {
  address: string
  latitude: number
  longitude: number
}

export interface Trip {
  id: string
  tripCode: string
  orderCode?: string
  orderId?: string | null
  clientName: string
  contactPersonName: string
  contactPersonPhone: string
  billingReference?: string | null
  pickupAddress: string
  pickupLatitude: number
  pickupLongitude: number
  dropAddress: string
  dropLatitude: number
  dropLongitude: number
  scheduledDatetime: string
  vehicleType: VehicleRequirementType
  vehicleName?: string | null
  vehicleNumber?: string | null
  transmission?: 'MANUAL' | 'AUTOMATIC' | string | null
  tripAmount: number
  driverSplitPercent: number
  driverShareAmount: number
  companyShareAmount: number
  status: 'UNASSIGNED' | 'ASSIGNED' | 'STARTED' | 'COMPLETED' | 'CANCELLED' | 'CLOSED'
  otpCode: string
  driverId?: string | null
  driverName?: string | null
  driverPhone?: string | null
  driverVehicleNumber?: string | null
  driverType?: 'SALARIED' | 'COMMISSION_FULL_TIME' | 'COMMISSION_PART_TIME' | 'OUTSOURCED' | string | null
  outsourcedAmount?: number | null
  isHeldForReview?: boolean | null
  configuredByAdminId?: string | null
  configuredByAdminName?: string | null
  assignedAt?: string | null
  startedAt?: string | null
  closedAt?: string | null
  entityType?: 'B2B' | 'B2C'
  b2cType?: B2CTripType | null
  b2cDetail?: B2CTripDetail | null
  pickupRegionId?: string | null
  isAmountEditable?: boolean
  amountEditLockReason?: string | null
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS'
  otpRequired?: boolean
  customChecklistConfig?: Array<{ id: string; label: string; required: boolean }>
  isBackdated?: boolean
  manualEvidence?: boolean
  reviewStatus?: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
  justification?: string | null
  startOdometerReading?: number | null
  endOdometerReading?: number | null
  createdAt: string
  updatedAt: string
}

export interface CreateTripInput {
  clientName: string
  contactPersonName: string
  contactPersonPhone: string
  billingReference?: string
  pickupAddress: string
  pickupLatitude: number
  pickupLongitude: number
  dropAddress: string
  dropLatitude: number
  dropLongitude: number
  scheduledDatetime: string
  vehicleType: VehicleRequirementType
  vehicleName?: string | null
  vehicleNumber?: string | null
  transmission?: 'MANUAL' | 'AUTOMATIC' | string | null
  tripAmount: number
  driverSplitPercent: number
  driverId?: string | null
  outsourcedAmount?: number
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS'
  otpRequired?: boolean
  customChecklistConfig?: Array<{ id: string; label: string; required: boolean }>
}

export interface TripsSummary {
  totalTrips: number
  unassignedCount: number
  inTransitCount: number
  completedTodayCount: number
}

export * from './B2CTypes'
export * from './TripOperationTypes'
export * from './OdometerTypes'
