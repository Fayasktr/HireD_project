export type DriverStatus =
  | 'PENDING_ONBOARDING'
  | 'PENDING_REVIEW'
  | 'ACTIVE'
  | 'SUSPENDED'

export type DriverType =
  | 'SALARIED'
  | 'COMMISSION_FULL_TIME'
  | 'COMMISSION_PART_TIME'
  | 'OUTSOURCED'

export type DriverVerificationStage =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'VERIFIED'
  | 'REJECTED'
  | 'APPROVED'
  | 'ACTIVE'

export type DriverDocumentType =
  | 'PCC'
  | 'PAN'
  | 'AADHAAR'
  | 'DRIVING_LICENCE'
  | 'PASSBOOK'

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
  | 'NOT_UPLOADED'
  | 'RE_UPLOADED'
  | 'UNDER_REVIEW'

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

export interface KycSummary {
  totalRequired: number
  approvedCount: number
  pendingCount: number
  rejectedCount: number
  missingCount?: number
  isFullyCompliant: boolean
}

export interface DriverBankAccount {
  accountHolderName?: string | null
  accountNumber?: string | null
  ifscCode?: string | null
  bankName?: string | null
}

export interface DriverAvailabilityData {
  driverId: string
  driverCode?: string
  unavailableDates: string[]
  tripAssignedDates: string[]
}

export interface Driver {
  id: string
  driverCode: string
  fullName: string
  email?: string | null
  phone: string
  status: DriverStatus
  district?: string | null
  zone?: string | null
  preferredZone?: string | null
  preferredZones?: string[]
  pincode?: string | null
  locality?: string | null
  profileImageUrl?: string | null
  vehicleType?: string | null
  vehicleNumber?: string | null
  vehicleModel?: string | null
  rating?: number
  totalTrips?: number
  completedTrips?: number
  ongoingTrips?: number
  walletBalance?: number
  isOnline?: boolean
  bankAccountNumber?: string | null
  bankIfscCode?: string | null
  bankAccountName?: string | null
  upiId?: string | null
  isBankVerified?: boolean
  kycSummary?: KycSummary
  documents?: DriverDocumentItem[]
  unavailableDates?: string[]
  tripAssignedDates?: string[]
  suspensionReason?: string | null
  suspendedAt?: string | null
  driverType?: DriverType | string | null
  salaryPercentageOverride?: number | null
  monthlySalary?: string | number | null
  salaryPayoutPercent?: string | number | null
  verificationStage?: DriverVerificationStage | null
  assignedRegions?: string[]
  regionId?: string | null
  createdAt: string
  updatedAt: string
}

export interface LeaveRequestRecord {
  id: string
  driverId: string
  forDate: string
  responseStatus: 'YES' | 'NO'
  requestStatus: 'PENDING' | 'APPROVED' | 'REJECTED'
  reason?: string | null
  reviewedByAdminId?: string | null
  reviewedAt?: string | null
  reviewReason?: string | null
  promptSentAt?: string | null
  escalatedAt?: string | null
  slaDueAt?: string | null
  createdAt: string
  updatedAt: string
  driver?: {
    id: string
    driverCode: string
    fullName: string
    phone: string
    regionId?: string | null
    zone?: string | null
  }
}

export interface LeaveRequestListResponse {
  items: LeaveRequestRecord[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export interface ReviewLeaveRequestInput {
  action: 'APPROVE' | 'REJECT'
  reviewReason?: string
}

export interface SetFirstWeekAvailabilityInput {
  driverId: string
  entries: Array<{
    forDate: string
    available: boolean
  }>
}

/**
 * Pure domain helper to determine the 5-stage pipeline step for a driver lead.
 */
export function getDriverVerificationStage(driver: Driver): DriverVerificationStage {
  if (driver.verificationStage) return driver.verificationStage
  if (driver.status === 'ACTIVE') return 'ACTIVE'
  const docs = driver.documents || []
  const hasRejected = docs.some((d) => d.status === 'REJECTED')
  if (hasRejected) return 'REJECTED'
  const mandatoryTypes = ['DRIVING_LICENCE', 'AADHAAR', 'PAN', 'PCC']
  const approvedCount = docs.filter(
    (d) => mandatoryTypes.includes(d.documentType) && d.status === 'APPROVED'
  ).length
  if (approvedCount >= 4 || driver.kycSummary?.isFullyCompliant) {
    return 'APPROVED'
  }
  if (approvedCount > 0) {
    return 'VERIFIED'
  }
  if (driver.status === 'PENDING_REVIEW') {
    return 'UNDER_REVIEW'
  }
  return 'SUBMITTED'
}

export interface DriverOnboardingSummary {
  totalOnboarding?: number
  pendingReview?: number
  pendingOnboarding?: number
  correctionsNeeded?: number
  activatedCount?: number
  totalVerificationPending?: number
  newOnboardings?: number
  reuploadPending?: number
  pending_verification?: number
  on_boardings?: number
  're-uploads'?: number
  reuploads?: number
}

export interface DriverDirectorySummary {
  totalDrivers: number
  activeCount: number
  suspendedCount: number
  inReviewCount: number
  // Alternative backend payload keys
  total?: number
  active?: number
  activatedCount?: number
  suspended?: number
  pendingReview?: number
  inReview?: number
  pending_verification?: number
  on_boardings?: number
  're-uploads'?: number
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
  zone?: string
  sort?: string
  availableDate?: string
  region?: string
  regions?: string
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
  documentType: 'PCC' | 'PAN' | 'AADHAAR' | 'DRIVING_LICENCE'
  side: DriverDocumentSide
  status: 'APPROVED' | 'REJECTED'
  rejectionReason?: string | null
}

export interface BatchReviewBankDocument {
  status: 'APPROVED' | 'REJECTED'
  rejectionReason?: string | null
}
export type BankDocumentReviewSlot = BatchReviewBankDocument

export interface BatchReviewSubmitInput {
  driverId: string
  reviews: BatchReviewSlot[]
  /** Approves/rejects passbook + bank account verification together. */
  bankDocument?: BatchReviewBankDocument | null
  autoActivate?: boolean
}

export interface BatchReviewResponse {
  driver: Driver
  profileImageUrl?: string | null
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
  bankDocument?: DriverOnboardingBankDocument | DriverDocumentItem | null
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
  profileImageUrl?: string | null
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
