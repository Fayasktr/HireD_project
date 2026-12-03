export type TripCategory = 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS'

export interface ChecklistItem {
  id: string
  label: string
  type?: 'checkbox' | 'photo' | 'number' | 'text'
  required: boolean
}

export interface EditPreStartTripInput {
  vehicleNeeded?: string
  pickupAddress?: string
  pickupLatitude?: number
  pickupLongitude?: number
  dropAddress?: string
  dropLatitude?: number
  dropLongitude?: number
  driverId?: string
  pickupRegionId?: string | null
  contactName?: string
  contactPhone?: string
  customerEmail?: string | null
  extraContactPhone?: string | null
  scheduledAt?: string
  notes?: string | null
  company?: string
  otpRequired?: boolean
  tripAmount?: number
  customChecklistConfig?: ChecklistItem[] | null
  driverMessage?: string | null
  reason?: string
  opsOverrideConfirm?: boolean
}

export interface EditTripAmountInput {
  tripAmount: number
  reason: string
}

export interface EditTripAmountResponse {
  id: string
  code: string
  previousAmount: number
  tripAmount: number
  companyShareAmount: number
  walletCreditAmount: number
  reason: string
  editedByAdminId: string
  editedAt: string
}

export interface CreateBackdatedTripInput {
  pickupRegionId?: string
  scheduledAt: string
  driverId: string
  clientName: string
  companyId?: string | null
  contactPersonName: string
  contactPersonPhone: string
  pickupAddress: string
  dropAddress: string
  pickupLatitude?: number
  pickupLongitude?: number
  dropLatitude?: number
  dropLongitude?: number
  vehicleNeeded: string
  startOdometerReading: number
  endOdometerReading: number
  justification: string
  evidencePhotos?: string[]
  tripAmount?: number
  category?: TripCategory
}

export interface BackdatedReviewItem {
  id: string
  code: string
  status: string
  isBackdated: boolean
  manualEvidence: boolean
  reviewStatus: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
  creatorAdminId: string | null
  backdatedApprovedById: string | null
  backdatedRejectedById: string | null
  justification: string | null
  rejectionReason: string | null
  evidencePhotos: string[]
  scheduledAt: string
  startOdometerReading: number | null
  endOdometerReading: number | null
  odometerDistanceKm: number | null
  vehicleNeeded: string
  driver: {
    id: string
    driverCode: string
    fullName: string
  }
  createdAt: string
}

export interface PendingBackdatedReviewsResponse {
  items: BackdatedReviewItem[]
  pagination: {
    total: number
    page: number
    limit: number
    totalPages?: number
  }
}
