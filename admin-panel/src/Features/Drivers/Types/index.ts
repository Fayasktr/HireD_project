export type DriverStatus =
  | 'PENDING_ONBOARDING'
  | 'PENDING_REVIEW'
  | 'ACTIVE'
  | 'SUSPENDED'

export type DriverDocumentType =
  | 'PCC'
  | 'PAN'
  | 'AADHAAR'
  | 'DRIVING_LICENCE'

export type DriverDocumentSide =
  | 'SINGLE'
  | 'FRONT'
  | 'BACK'

export type DriverDocumentStatus =
  | 'PENDING_UPLOAD'
  | 'UPLOADED'
  | 'PENDING_REVIEW'
  | 'APPROVED'
  | 'REJECTED'
  | 'MISSING'

export interface DriverDocumentItem {
  id: string
  documentType: DriverDocumentType
  side: DriverDocumentSide
  status: DriverDocumentStatus
  objectKey?: string | null
  originalFileName?: string | null
  contentType?: string | null
  sizeBytes?: number | null
  submittedAt?: string | null
  reviewedAt?: string | null
  rejectionReason?: string | null
  viewUrl?: string | null
  viewUrlExpiresAt?: string | null
}

export interface DriverLocation {
  district: string
  pincode: string
  locality?: string | null
}

export interface DriverVehicle {
  vehicleType: string
  vehicleNumber: string
  vehicleModel?: string | null
}

export interface Driver {
  id: string
  driverCode: string
  fullName: string
  email?: string | null
  phone: string
  status: DriverStatus
  district?: string | null
  pincode?: string | null
  locality?: string | null
  vehicleType?: string | null
  vehicleNumber?: string | null
  vehicleModel?: string | null
  rating?: number
  totalTrips?: number
  walletBalance?: number
  isOnline?: boolean
  bankAccountNumber?: string | null
  bankIfscCode?: string | null
  bankAccountName?: string | null
  upiId?: string | null
  isBankVerified?: boolean
  documents?: DriverDocumentItem[]
  unavailableDates?: string[]
  tripAssignedDates?: string[]
  suspensionReason?: string | null
  suspendedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface DriverOnboardingSummary {
  totalOnboarding: number
  pendingReview: number
  pendingOnboarding: number
  correctionsNeeded: number
  activatedCount: number
}

export interface DriverDirectorySummary {
  totalDrivers: number
  activeCount: number
  suspendedCount: number
  inReviewCount: number
}

export interface DriverPagination {
  page: number
  limit: number
  total: number
  totalPages: number
}

export interface DriverListParams {
  page?: number
  limit?: number
  status?: string
  search?: string
  vehicleType?: string
  district?: string
  sort?: string
  availableDate?: string
}

export interface DriverListResponse {
  items: Driver[]
  pagination: DriverPagination
  summary: DriverDirectorySummary
}

export interface DriverOnboardingListResponse {
  items: Driver[]
  pagination: DriverPagination
  summary: DriverOnboardingSummary
}

export interface RejectDocumentInput {
  driverId: string
  documentType: DriverDocumentType
  side: DriverDocumentSide
  rejectionReason: string
}

export interface ApproveDocumentInput {
  driverId: string
  documentType: DriverDocumentType
  side: DriverDocumentSide
}

export interface ActivateDriverInput {
  driverId: string
}

export interface SuspendDriverInput {
  reason: string
}

export interface BatchReviewSlot {
  documentType: DriverDocumentType
  side: DriverDocumentSide
  status: 'APPROVED' | 'REJECTED'
  rejectionReason?: string | null
}

export interface BatchReviewBankDocument {
  status: 'APPROVED' | 'REJECTED'
  rejectionReason?: string | null
}

export interface BatchReviewSubmitInput {
  driverId: string
  reviews: BatchReviewSlot[]
  /** Approves/rejects passbook + bank account verification together. */
  bankDocument?: BatchReviewBankDocument | null
  autoActivate?: boolean
}

export interface BatchReviewResponse {
  driver: Driver
  activated: boolean
  reviewsAppliedCount: number
  approvedSlotsCount: number
  rejectedSlotsCount: number
  compliance: {
    totalRequired: number
    approvedCount: number
    pendingCount: number
    rejectedCount: number
    missingCount: number
    isFullyCompliant: boolean
  }
  bankAccount?: DriverOnboardingBankAccount | null
  bankDocument?: DriverOnboardingBankDocument | null
  message: string
}

export type DriverBankVerificationStatus =
  | 'PENDING_REVIEW'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED'

export interface DriverOnboardingBankAccount {
  accountHolderName: string | null
  accountNumber: string | null
  ifscCode: string | null
  bankName: string | null
  verificationStatus: DriverBankVerificationStatus | null
  rejectedFields: string[]
  rejectionReason: string | null
  fieldRejectionReasons: Record<string, string> | null
  reviewedAt: string | null
}

export interface DriverOnboardingBankDocument {
  id: string
  documentType: 'PASSBOOK'
  side: 'SINGLE'
  status: DriverDocumentStatus | string
  originalFileName?: string | null
  contentType?: string | null
  sizeBytes?: number | null
  submittedAt?: string | null
  reviewedAt?: string | null
  rejectionReason?: string | null
  viewUrl?: string | null
}

export interface DriverBankDetails {
  driverId: string
  driverCode: string
  fullName: string
  accountHolderName: string
  accountNumber: string
  ifscCode: string
  passbookImageUrl: string | null
  /** Passbook row in driver_documents — synced with verificationStatus on approve/reject. */
  passbookDocumentStatus: DriverDocumentStatus | string | null
  verificationStatus: DriverBankVerificationStatus
  rejectedFields: string[]
  rejectionReason: string | null
  fieldRejectionReasons: Record<string, string> | null
  reviewedAt: string | null
  updatedAt: string
}

export interface ReviewDriverBankInput {
  status: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED'
  rejectedFields?: string[]
  rejectionReason?: string | null
  fieldRejectionReasons?: Record<string, string> | null
}

export interface DriverOnboardingDocumentsResponse {
  driver: Driver
  bankAccount: DriverOnboardingBankAccount | null
  bankDocument: DriverOnboardingBankDocument | null
  documents: DriverDocumentItem[]
  slots: Array<{
    documentType: DriverDocumentType
    side: DriverDocumentSide
    status: string
    isApproved: boolean
    document: DriverDocumentItem | null
  }>
  compliance: {
    totalRequired: number
    approvedCount: number
    pendingCount: number
    rejectedCount: number
    missingCount: number
    isFullyCompliant: boolean
  }
}
