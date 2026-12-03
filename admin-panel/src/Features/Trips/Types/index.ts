import type { TripStatus, VehicleRequirementType } from '../Constants/TripsConstants'
import type { B2CTripType, B2CTripDetail } from './B2CTypes'

export type { TripStatus, VehicleRequirementType }

export interface TripLocationPoint {
  address: string
  latitude: number
  longitude: number
}

export interface Trip {
  isDashboardDelayed?: boolean
  id: string
  tripCode: string
  orderCode?: string
  orderId?: string | null
  operationalStatus?: string
  orderStatus?: string | null
  recoveryOrderId?: string | null
  requiresRescueDriver?: boolean
  clientName: string
  contactPersonName: string
  contactPersonPhone: string
  contactEmail?: string | null
  additionalPhones?: string[]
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
  driverSplitPercent?: number
  driverShareAmount: number
  companyShareAmount?: number
  status: 'UNASSIGNED' | 'ASSIGNED' | 'STARTED' | 'COMPLETED' | 'CANCELLED' | 'CLOSED' | 'FAILED' | 'INTERRUPTED'
  otpCode: string
  yardReceiverOtp?: string | null
  b2cLinkOtp?: string | null
  driverId?: string | null
  driverName?: string | null
  driverPhone?: string | null
  driverVehicleNumber?: string | null
  driverType?: 'SALARIED' | 'COMMISSION_FULL_TIME' | 'COMMISSION_PART_TIME' | 'OUTSOURCED' | string | null
  outsourcedAmount?: number | null
  outsourcedShareStatus?: 'MISSING' | 'ADMIN_CONFIRMATION' | 'LEAD_HEAD_SIGN_OFF' | 'AGREED' | 'REJECTED'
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
  isEditable?: boolean
  isAmountEditable?: boolean
  amountEditLockReason?: string | null
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS'
  otpRequired?: boolean
  customChecklistConfig?: Array<{
    id: string
    label: string
    type?: 'checkbox' | 'photo' | 'number' | 'text'
    required: boolean
  }>
  isBackdated?: boolean
  manualEvidence?: boolean
  reviewStatus?: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
  justification?: string | null
  notes?: string | null
  startOdometerReading?: number | null
  endOdometerReading?: number | null
  completedAt?: string | null
  endedAt?: string | null
  payoutStatus?: string | null
  payoutHoldStatus?: string | null
  appliedDriverType?: string | null
  startSelfieVerified?: boolean
  closeSelfieVerified?: boolean
  evidence?: TripEvidence | null
  closure?: TripClosure | null
  expenses?: TripExpenseItem[]
  payoutSnapshot?: TripPayoutSnapshot | null
  review?: TripReview | null
  concern?: {
    isPending: boolean
    type: string | null
    reason: string | null
    description: string | null
    raisedAt: string | null
  } | null
  categoryView?: {
    category?: string
    entityType?: string
    b2cType?: string | null
    otpRequired?: boolean
    returnDetails?: {
      collectionPointAddress?: string
      collectionPointEtaMinutes?: number
      collectionPointArrivedAt?: string | null
      yardAddress?: string
      yardReceiverName?: string | null
      yardReceiverPhone?: string | null
      yardReceiverOtp?: string | null
    }
    vehicleChangeDetails?: {
      handoverChecklist?: { keyHandoverConfirmed?: boolean; notes?: string | null } | null
      keyHandoverConfirmed?: boolean
    }
    otherWorksDetails?: {
      customChecklistConfig?: Array<{
    id: string
    label: string
    type?: 'checkbox' | 'photo' | 'number' | 'text'
    required: boolean
  }> | null
      customChecklistItems?: TripChecklistEvidenceItem[] | null
      otpRequired?: boolean
    }
    b2cDetails?: {
      b2cType?: B2CTripType
      customerName?: string | null
      customerPhone?: string | null
      customerEmail?: string | null
      extraContactPhone?: string | null
      trackingToken?: string | null
      b2cLinkOtp?: string | null
    }
  } | null
  createdAt: string
  updatedAt: string
}

export interface TripProofPhoto {
  key: string
  viewUrl: string | null
}

interface TripChecklistEvidenceItem {
  id: string
  label: string
  completed: boolean
  value?: string | number | null
  photo?: TripProofPhoto
}

export interface TripVehicleAnglesProof {
  front?: TripProofPhoto | null
  back?: TripProofPhoto | null
  left?: TripProofPhoto | null
  right?: TripProofPhoto | null
}

export interface TripEvidence {
  startSelfie: TripProofPhoto | null
  closeSelfie: TripProofPhoto | null
  startOdometerReading: number | null
  startOdometerPhoto: TripProofPhoto | null
  endOdometerReading: number | null
  endOdometerPhoto: TripProofPhoto | null
  odometerDistanceKm: number | null
  gpsDistanceKm: number | null
  discrepancyPercent: number | null
  gpsSignalPoor: boolean
  driverExplanation: string | null
  startVehiclePhotos: TripVehicleAnglesProof | TripProofPhoto[] | null
  closeVehiclePhotos: TripVehicleAnglesProof | TripProofPhoto[] | null
  secondaryVehiclePhotos: TripVehicleAnglesProof | TripProofPhoto[] | null
  backdatedEvidencePhotos: TripProofPhoto[]
  handoverChecklist: { keyHandoverConfirmed?: boolean; notes?: string | null } | null
  customChecklistItems: TripChecklistEvidenceItem[] | null
  startCoordinates: { latitude: number; longitude: number } | null
  endCoordinates: { latitude: number; longitude: number } | null
  startedAt: string | null
  completedAt: string | null
  endedAt: string | null
}

export interface TripExpenseItem {
  id: string
  type: string
  amount: number
  description: string | null
  status: string
  approvedAmount: number | null
  rejectionReason: string | null
  receiptPath: string | null
  receiptViewUrl: string | null
  createdAt: string
  reviewedAt: string | null
}

export interface TripClosure {
  outcome: string | null
  closedBy: string | null
  closureNote: string | null
  closureNotedAt: string | null
}

export interface TripPayoutSnapshot {
  driverType: string
  distanceKm: number
  baseRate: number
  applicablePercent: number
  isAfterEightPm: boolean
  calculatedAmount: number
  outsourcedAmount: number | null
  isHeldForReview: boolean
  holdReason: string | null
  releasedAt: string | null
}

export interface TripReview {
  rating: number
  comment: string | null
  createdAt: string
}

export interface CreateTripInput {
  clientName: string
  contactPersonName: string
  contactPersonPhone: string
  contactEmail?: string | null
  additionalPhones?: string[]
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
  driverSplitPercent?: number
  opsOverrideConfirm?: boolean
  driverId?: string | null
  outsourcedAmount?: number
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS'
  otpRequired?: boolean
  customChecklistConfig?: Array<{
    id: string
    label: string
    type?: 'checkbox' | 'photo' | 'number' | 'text'
    required: boolean
  }>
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
