/**
 * ==============================================================================
 * Admin Drivers Domain Types, Entity & Contract Interfaces
 * File: src/modules/admin-drivers/types/admin-drivers.types.ts
 *
 * Implements Section 4 & Section 8 of architecture.md, ADM-007 (US-018),
 * and ADM-008 (US-019) Driver KYC Document Inspection & Verification Desk.
 * Zero Prisma ORM and zero HTTP framework coupling in domain entities.
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';

// ==============================================================================
// Domain Enums & Constants
// ==============================================================================

export enum DriverStatus {
  PENDING_ONBOARDING = 'PENDING_ONBOARDING',
  PENDING_REVIEW = 'PENDING_REVIEW',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
}

export enum DriverDocumentType {
  PCC = 'PCC',
  PAN = 'PAN',
  AADHAAR = 'AADHAAR',
  DRIVING_LICENCE = 'DRIVING_LICENCE',
}

export enum DriverDocumentSide {
  SINGLE = 'SINGLE',
  FRONT = 'FRONT',
  BACK = 'BACK',
}

export enum DriverDocumentStatus {
  PENDING_UPLOAD = 'PENDING_UPLOAD',
  UPLOADED = 'UPLOADED',
  RE_UPLOADED = 'RE_UPLOADED',
  PENDING_REVIEW = 'PENDING_REVIEW',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export interface KYCSlotDefinition {
  documentType: DriverDocumentType;
  side: DriverDocumentSide;
}

export const REQUIRED_KYC_SLOTS: readonly KYCSlotDefinition[] = [
  { documentType: DriverDocumentType.PCC, side: DriverDocumentSide.SINGLE },
  { documentType: DriverDocumentType.PAN, side: DriverDocumentSide.SINGLE },
  { documentType: DriverDocumentType.AADHAAR, side: DriverDocumentSide.FRONT },
  { documentType: DriverDocumentType.AADHAAR, side: DriverDocumentSide.BACK },
  { documentType: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.FRONT },
  { documentType: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.BACK },
] as const;

/** Passbook / bank proof — counted in onboarding desk KYC summary (not an activation gate). */
export const PASSBOOK_DOCUMENT_SLOT = {
  documentType: 'PASSBOOK' as const,
  side: DriverDocumentSide.SINGLE,
};

/** Six KYC slots + passbook (totalRequired = 7 on onboarding desk). */
export const ONBOARDING_DOCUMENT_SLOTS: readonly {
  documentType: DriverDocumentType | 'PASSBOOK';
  side: DriverDocumentSide;
}[] = [...REQUIRED_KYC_SLOTS, PASSBOOK_DOCUMENT_SLOT];

/** Driver statuses that belong on the onboarding queue (never ACTIVE / SUSPENDED). */
export const ONBOARDING_QUEUE_STATUSES: readonly DriverStatus[] = [
  DriverStatus.PENDING_ONBOARDING,
  DriverStatus.PENDING_REVIEW,
] as const;

/**
 * Onboarding desk list filter. `CORRECTIONS` = drivers with ≥1 `RE_UPLOADED` document.
 */
export type OnboardingDirectoryStatusFilter =
  | DriverStatus.PENDING_ONBOARDING
  | DriverStatus.PENDING_REVIEW
  | 'CORRECTIONS';

// ==============================================================================
// Domain Entity: AdminDriverEntity (ADM-007)
// ==============================================================================

/**
 * Domain entity constructor properties
 */
export interface AdminDriverProps {
  id: string;
  driverCode: string;
  fullName: string;
  email: string | null;
  phone: string;
  passwordHash: string;
  zone: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
  /** Public profile image URL from `drivers.profile_image_url`. */
  profileImageUrl?: string | null;
  status: DriverStatus;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Sanitized driver response DTO (passwordHash stripped)
 */
export interface AdminDriverResponseDto {
  id: string;
  driverCode: string;
  fullName: string;
  email: string | null;
  phone: string;
  zone: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
  profileImageUrl: string | null;
  status: DriverStatus;
  createdAt: Date;
  updatedAt: Date;
  unavailableDates?: string[];
  tripAssignedDates?: string[];
}

export interface AdminDriverAvailabilityDto {
  driverId: string;
  driverCode?: string;
  unavailableDates: string[];
  tripAssignedDates: string[];
}

/**
 * Rich domain entity encapsulating driver identity invariants
 */
export class AdminDriverEntity {
  public readonly id: string;
  public readonly driverCode: string;
  public readonly fullName: string;
  public readonly email: string | null;
  public readonly phone: string;
  public readonly passwordHash: string;
  public readonly zone: string | null;
  public readonly pincode: string | null;
  public readonly locality: string | null;
  public readonly vehicleType: string | null;
  public readonly vehicleNumber: string | null;
  public readonly vehicleModel: string | null;
  public readonly profileImageUrl: string | null;
  public readonly status: DriverStatus;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(props: AdminDriverProps) {
    this.id = props.id;
    this.driverCode = props.driverCode;
    this.fullName = props.fullName.trim();
    this.email = props.email ? props.email.toLowerCase().trim() : null;
    this.phone = props.phone.trim();
    this.passwordHash = props.passwordHash;
    this.zone = props.zone?.trim() || null;
    this.pincode = props.pincode?.trim() || null;
    this.locality = props.locality?.trim() || null;
    this.vehicleType = props.vehicleType?.trim() || null;
    this.vehicleNumber = props.vehicleNumber?.trim() || null;
    this.vehicleModel = props.vehicleModel?.trim() || null;
    this.profileImageUrl = props.profileImageUrl?.trim() || null;
    this.status = props.status;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  public isPendingOnboarding(): boolean {
    return this.status === DriverStatus.PENDING_ONBOARDING;
  }

  public isActive(): boolean {
    return this.status === DriverStatus.ACTIVE;
  }

  public isSuspended(): boolean {
    return this.status === DriverStatus.SUSPENDED;
  }

  /**
   * Safe serialization: Omits passwordHash from response payloads
   */
  public toJSON(): AdminDriverResponseDto {
    return {
      id: this.id,
      driverCode: this.driverCode,
      fullName: this.fullName,
      email: this.email,
      phone: this.phone,
      zone: this.zone,
      pincode: this.pincode,
      locality: this.locality,
      vehicleType: this.vehicleType,
      vehicleNumber: this.vehicleNumber,
      vehicleModel: this.vehicleModel,
      profileImageUrl: this.profileImageUrl,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

// ==============================================================================
// Domain Entity: AdminDriverDocumentEntity (ADM-008)
// ==============================================================================

export interface AdminDriverDocumentProps {
  id: string;
  driverId: string;
  documentType: DriverDocumentType;
  side: DriverDocumentSide;
  objectKey: string;
  originalFileName: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  status: DriverDocumentStatus;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
  viewUrl?: string | null;
}

export interface AdminDriverDocumentResponseDto {
  id: string;
  driverId: string;
  documentType: DriverDocumentType;
  side: DriverDocumentSide;
  objectKey: string;
  originalFileName: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  status: DriverDocumentStatus;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export class AdminDriverDocumentEntity {
  public readonly id: string;
  public readonly driverId: string;
  public readonly documentType: DriverDocumentType;
  public readonly side: DriverDocumentSide;
  public readonly objectKey: string;
  public readonly originalFileName: string | null;
  public readonly contentType: string | null;
  public readonly sizeBytes: number | null;
  public readonly status: DriverDocumentStatus;
  public readonly submittedAt: Date | null;
  public readonly reviewedAt: Date | null;
  public readonly rejectionReason: string | null;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(props: AdminDriverDocumentProps) {
    this.id = props.id;
    this.driverId = props.driverId;
    this.documentType = props.documentType;
    this.side = props.side;
    this.objectKey = props.objectKey;
    this.originalFileName = props.originalFileName ?? null;
    this.contentType = props.contentType ?? null;
    this.sizeBytes = props.sizeBytes ?? null;
    this.status = props.status;
    this.submittedAt = props.submittedAt ?? null;
    this.reviewedAt = props.reviewedAt ?? null;
    this.rejectionReason = props.rejectionReason ? props.rejectionReason.trim() : null;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  public isApproved(): boolean {
    return this.status === DriverDocumentStatus.APPROVED;
  }

  public isRejected(): boolean {
    return this.status === DriverDocumentStatus.REJECTED;
  }

  public isPendingReview(): boolean {
    return (
      this.status === DriverDocumentStatus.PENDING_REVIEW ||
      this.status === DriverDocumentStatus.UPLOADED ||
      this.status === DriverDocumentStatus.RE_UPLOADED
    );
  }

  public toJSON(): AdminDriverDocumentResponseDto {
    return {
      id: this.id,
      driverId: this.driverId,
      documentType: this.documentType,
      side: this.side,
      objectKey: this.objectKey,
      originalFileName: this.originalFileName,
      contentType: this.contentType,
      sizeBytes: this.sizeBytes,
      status: this.status,
      submittedAt: this.submittedAt,
      reviewedAt: this.reviewedAt,
      rejectionReason: this.rejectionReason,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

// ==============================================================================
// DTOs for Admin Driver Creation (ADM-007)
// ==============================================================================

/**
 * Incoming Request DTO for Admin Driver Registration
 */
export interface CreateAdminDriverDto {
  fullName: string;
  phone: string;
  email?: string | null;
  zone?: string | null;
  pincode?: string | null;
  locality?: string | null;
  vehicleType?: string | null;
  vehicleNumber?: string | null;
  vehicleModel?: string | null;
}

/**
 * Repository creation persistence contract
 */
export interface CreateDriverPersistenceInput {
  driverCode: string;
  fullName: string;
  phone: string;
  email: string | null;
  passwordHash: string;
  status: DriverStatus;
  zone: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
}

/**
 * Service Output Result
 */
export interface CreateAdminDriverResult {
  driver: AdminDriverResponseDto;
  temporaryPassword: string;
}

// ==============================================================================
// DTOs for KYC Desk Endpoints (ADM-008)
// ==============================================================================

export interface AdminDriverKYCSlotDto {
  /** Six identity KYC types, or `PASSBOOK` for the bank-details (7th) onboarding slot. */
  documentType: DriverDocumentType | 'PASSBOOK';
  side: DriverDocumentSide;
  status: DriverDocumentStatus | 'NOT_UPLOADED';
  isApproved: boolean;
  document: AdminDriverDocumentResponseDto | null;
}

export interface AdminDriverKYCComplianceDto {
  totalRequired: number;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
  missingCount: number;
  isFullyCompliant: boolean;
}

export interface AdminDriverKYCOverviewDto {
  driver: {
    id: string;
    driverCode: string;
    fullName: string;
    phone: string;
    email: string | null;
    status: DriverStatus;
  };
  slots: AdminDriverKYCSlotDto[];
  compliance: AdminDriverKYCComplianceDto;
}

export interface ReviewDriverDocumentDto {
  status: DriverDocumentStatus.APPROVED | DriverDocumentStatus.REJECTED;
  side?: DriverDocumentSide;
  rejectionReason?: string | null;
}

// ==============================================================================
// Driver Bank Verification Desk (post-onboarding; does not gate DriverStatus)
// ==============================================================================

export type AdminDriverBankVerificationStatus =
  | 'PENDING_REVIEW'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'REJECTED';

export type AdminDriverBankRejectedField =
  | 'ACCOUNT_HOLDER_NAME'
  | 'ACCOUNT_NUMBER'
  | 'IFSC_CODE'
  | 'PASSBOOK';

export type AdminDriverBankFieldRejectionReasons = Partial<
  Record<AdminDriverBankRejectedField, string>
>;

export interface AdminDriverBankDetailsDto {
  driverId: string;
  driverCode: string;
  fullName: string;
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  passbookImageUrl: string | null;
  /** Passbook row in `driver_documents` — kept in sync on APPROVED/REJECTED bank reviews. */
  passbookDocumentStatus: DriverDocumentStatus | null;
  verificationStatus: AdminDriverBankVerificationStatus;
  rejectedFields: AdminDriverBankRejectedField[];
  rejectionReason: string | null;
  fieldRejectionReasons: AdminDriverBankFieldRejectionReasons | null;
  reviewedAt: string | null;
  updatedAt: string;
}

export interface ReviewDriverBankDto {
  status: 'UNDER_REVIEW' | 'APPROVED' | 'REJECTED';
  rejectedFields?: AdminDriverBankRejectedField[];
  rejectionReason?: string | null;
  fieldRejectionReasons?: AdminDriverBankFieldRejectionReasons | null;
}

export interface AdminDriverBankAccountRecord {
  driverId: string;
  accountHolderName: string | null;
  accountNumber: string | null;
  ifscCode: string | null;
  verificationStatus: AdminDriverBankVerificationStatus;
  rejectedFields: AdminDriverBankRejectedField[];
  rejectionReason: string | null;
  fieldRejectionReasons: AdminDriverBankFieldRejectionReasons | null;
  reviewedAt: Date | null;
  updatedAt: Date;
}

export interface UpdateDriverBankVerificationPersistence {
  verificationStatus: AdminDriverBankVerificationStatus;
  rejectedFields: AdminDriverBankRejectedField[];
  rejectionReason: string | null;
  fieldRejectionReasons: AdminDriverBankFieldRejectionReasons | null;
  reviewedAt: Date | null;
}

export interface ReviewDriverDocumentResult {
  document: AdminDriverDocumentResponseDto;
  driverStatus: DriverStatus;
  isFullyCompliant: boolean;
  allSlotsApproved: boolean;
}

// ==============================================================================
// ADM-009: Driver Status Transition DTOs
// ==============================================================================

/**
 * Incoming Request DTO for PATCH /api/v1/admin/drivers/:id/status
 */
export interface UpdateDriverStatusDto {
  status: DriverStatus;
  reason?: string | null;
}

/**
 * Persistence input for atomic repository execution
 */
export interface UpdateDriverStatusPersistenceInput {
  driverId: string;
  targetStatus: DriverStatus;
  reason?: string | null;
  adminId?: string | null;
}

/**
 * Transactional result returned by repository
 */
export interface UpdateDriverStatusPersistenceResult {
  driver: AdminDriverEntity;
  previousStatus: DriverStatus;
  newStatus: DriverStatus;
  revokedSessionsCount: number;
  reason?: string | null;
  updatedAt: Date;
}

/**
 * Final Service & Controller response DTO
 */
export interface UpdateDriverStatusResult {
  driver: AdminDriverResponseDto;
  previousStatus: DriverStatus;
  newStatus: DriverStatus;
  revokedSessionsCount: number;
  reason?: string | null;
  updatedAt: Date;
}

// ==============================================================================
// ADM-010: Driver Suspension & Trip Reassignment Alert DTOs
// ==============================================================================

/**
 * Incoming Request DTO for POST /api/v1/admin/drivers/:id/suspend
 */
export interface SuspendDriverDto {
  reason: string;
}

/**
 * Details of an upcoming scheduled trip impacted by driver suspension
 */
export interface ImpactedUpcomingTripDto {
  tripId: string;
  tripCode: string;
  scheduledAt: Date;
  pickupAddress: string;
  dropAddress: string;
  company: string;
  etaMinutes: number;
  distanceKm: number;
  vehicleNeeded?: string | null;
}

/**
 * Response payload for POST /api/v1/admin/drivers/:id/suspend
 */
export interface SuspendDriverResponseDto {
  driver: AdminDriverResponseDto;
  previousStatus: DriverStatus;
  newStatus: DriverStatus;
  reason: string;
  revokedSessionsCount: number;
  impactedTripsCount: number;
  reassignmentRequired: boolean;
  impactedUpcomingTrips: ImpactedUpcomingTripDto[];
  suspendedAt: Date;
}

/**
 * Repository input contract for atomic suspension and trip identification
 */
export interface SuspendDriverPersistenceInput {
  driverId: string;
  reason: string;
  adminId?: string | null;
}

/**
 * Repository result contract for atomic suspension
 */
export interface SuspendDriverPersistenceResult {
  driver: AdminDriverEntity;
  previousStatus: DriverStatus;
  newStatus: DriverStatus;
  reason: string;
  revokedSessionsCount: number;
  impactedUpcomingTrips: ImpactedUpcomingTripDto[];
  suspendedAt: Date;
}

// ==============================================================================
// ADM-010: 1-Click Driver Activation DTOs
// ==============================================================================

/**
 * Response payload for POST /api/v1/admin/drivers/:id/activate
 */
export interface ActivateDriverResponseDto {
  driver: AdminDriverResponseDto;
  previousStatus: DriverStatus;
  newStatus: DriverStatus;
  activatedAt: Date;
  kycSummary: {
    totalRequired: number;
    approvedCount: number;
    isFullyCompliant: boolean;
  };
}

// ==============================================================================
// ADM-010: Driver Profile & Fleet Audit Inspector DTOs
// ==============================================================================

/**
 * Details of an active ongoing trip currently being driven
 */
export interface DriverOngoingTripDetailDto {
  tripId: string;
  tripCode: string;
  status: 'ONGOING';
  scheduledAt: Date;
  startedAt: Date | null;
  pickupAddress: string;
  dropAddress: string;
  company: string;
  etaMinutes: number;
  distanceKm: number;
  contactName: string;
  contactPhone: string;
}

/**
 * Fleet readiness metrics computed for dispatcher decisioning
 */
export interface FleetReadinessStatsDto {
  isAvailableForDispatch: boolean;
  activeOngoingTripsCount: number;
  upcomingAssignedTripsCount: number;
  totalCompletedTripsCount: number;
  kycCompliant: boolean;
}

/**
 * Aggregate Inspector DTO for GET /api/v1/admin/drivers/:id
 */
export interface AdminDriverProfileDetailDto {
  driver: AdminDriverResponseDto;
  kyc: {
    summary: AdminDriverKYCComplianceDto;
    slots: AdminDriverKYCSlotDto[];
  };
  ongoingTrip: DriverOngoingTripDetailDto | null;
  upcomingAssignedTrips: ImpactedUpcomingTripDto[];
  fleetReadiness: FleetReadinessStatsDto;
  unavailableDates?: string[];
  tripAssignedDates?: string[];
}

// ==============================================================================
// ADM-011 (US-023): Driver Directory Search, Multi-Filter & Pagination Types
// ==============================================================================

/**
 * Permitted sort fields for driver directory queries
 */
export type DriverDirectorySortBy =
  | 'createdAt'
  | 'updatedAt'
  | 'fullName'
  | 'driverCode'
  | 'status';

/**
 * Permitted sort orders
 */
export type DriverDirectorySortOrder = 'asc' | 'desc';

/**
 * Validated and coerced query DTO passed into Service and Repository layers
 */
export interface DriverDirectoryQueryDto {
  page: number;
  limit: number;
  /** Driver lifecycle status, or onboarding-only `CORRECTIONS` (RE_UPLOADED docs). */
  status?: DriverStatus | 'CORRECTIONS';
  vehicleType?: string;
  zone?: string;
  search?: string;
  sortBy: DriverDirectorySortBy;
  sortOrder: DriverDirectorySortOrder;
  /**
   * When true (onboarding desk), restrict to PENDING_ONBOARDING | PENDING_REVIEW
   * and support `CORRECTIONS`. ACTIVE / SUSPENDED never appear.
   */
  onboardingQueue?: boolean;
}

/** Query for GET /api/v1/admin/driver-onboarding */
export type OnboardingDirectoryQueryDto = Pick<
  DriverDirectoryQueryDto,
  'page' | 'limit' | 'status' | 'search' | 'zone'
>;

/**
 * Dispatcher-enriched item in the Driver Directory listing
 */

export interface DriverDocumentItemDto {
  id: string;
  documentType: DriverDocumentType;
  side: DriverDocumentSide;
  status: DriverDocumentStatus;
  originalFileName: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;
  viewUrl?: string | null;
}

export interface AdminDriverKycSummaryDto {
  totalRequired: number;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
  isFullyCompliant: boolean;
}

export interface AdminDriverListItemDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  email: string | null;
  status: DriverStatus;
  zone: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
  /** Public URL from `drivers.profile_image_url`; null when not uploaded. */
  profileImageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  /** Present on general directory; omitted on onboarding desk list/detail. */
  documents?: DriverDocumentItemDto[];
  kycSummary: AdminDriverKycSummaryDto;
  /** Present on general directory; omitted on onboarding desk list/detail. */
  fleetStats?: {
    hasOngoingTrip: boolean;
    activeTripsCount: number;
    completedTripsCount: number;
  };
  unavailableDates?: string[];
  tripAssignedDates?: string[];
}

/**
 * Standard pagination metadata block
 */
export interface DriverDirectoryPaginationDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

/**
 * Outbound response payload for GET /api/v1/admin/drivers
 */

/**
 * KPI strip on GET /api/v1/admin/driver-onboarding.
 * - pending_verification: queue drivers awaiting admin review (PENDING_REVIEW), including re-uploads
 * - on_boardings: new applicants still in PENDING_ONBOARDING
 * - re-uploads: queue drivers with ≥1 REJECTED doc (admin requested a new upload)
 */
export interface DriverOnboardingSummaryDto {
  pending_verification: number;
  on_boardings: number;
  're-uploads': number;
}

export interface ReviewBankDocumentDto {
  status: DriverDocumentStatus.APPROVED | DriverDocumentStatus.REJECTED;
  rejectionReason?: string | null;
}

export interface DriverOnboardingBankAccountDto {
  accountHolderName: string | null;
  accountNumber: string | null;
  ifscCode: string | null;
  bankName: string | null;
  /** From `driver_bank_accounts.verification_status` — not passbook document status. */
  verificationStatus: AdminDriverBankVerificationStatus | null;
  rejectedFields: AdminDriverBankRejectedField[];
  rejectionReason: string | null;
  fieldRejectionReasons: AdminDriverBankFieldRejectionReasons | null;
  reviewedAt: string | null;
}

export interface DriverOnboardingBankDocumentDto extends Omit<DriverDocumentItemDto, 'documentType' | 'side'> {
  documentType: 'PASSBOOK';
  side: DriverDocumentSide.SINGLE;
}

export interface DriverOnboardingInspectionRecord {
  driver: AdminDriverEntity;
  documents: AdminDriverDocumentEntity[];
  bankAccount?: DriverOnboardingBankAccountDto | null;
  bankDocument?: (Omit<DriverOnboardingBankDocumentDto, 'viewUrl'> & { objectKey: string | null }) | null;
}

/** Onboarding desk driver card — no nested documents / fleetStats. */
export type AdminOnboardingDriverDto = Omit<
  AdminDriverListItemDto,
  'vehicleType' | 'vehicleNumber' | 'vehicleModel' | 'documents' | 'fleetStats'
>;

export interface DriverOnboardingDirectoryResponseDto extends Omit<DriverDirectoryResponseDto, 'items' | 'drivers'> {
  drivers: AdminOnboardingDriverDto[];
}

export interface DriverOnboardingDocumentsResponseDto {
  driver: AdminOnboardingDriverDto;
  bankAccount: DriverOnboardingBankAccountDto | null;
  bankDocument: DriverOnboardingBankDocumentDto | null;
  documents: DriverDocumentItemDto[];
  slots: AdminDriverKYCSlotDto[];
  compliance: AdminDriverKYCComplianceDto;
}

export interface BatchReviewOnboardingSlotDto {
  documentType: DriverDocumentType;
  side: DriverDocumentSide;
  status: DriverDocumentStatus.APPROVED | DriverDocumentStatus.REJECTED;
  rejectionReason?: string | null;
}

export interface BatchReviewOnboardingDocumentsDto {
  /** KYC slot decisions; may be empty when only `bankDocument` is reviewed. */
  reviews?: BatchReviewOnboardingSlotDto[];
  /** Optional passbook review applied in the same request as KYC decisions. */
  bankDocument?: ReviewBankDocumentDto | null;
  autoActivate?: boolean;
}

export interface BatchReviewOnboardingResponseDto {
  driver: AdminOnboardingDriverDto;
  activated: boolean;
  reviewsAppliedCount: number;
  approvedSlotsCount: number;
  rejectedSlotsCount: number;
  compliance: AdminDriverKYCComplianceDto;
  /** Payout account status — updated together with passbook when `bankDocument` is reviewed. */
  bankAccount?: DriverOnboardingBankAccountDto | null;
  bankDocument?: DriverOnboardingBankDocumentDto | null;
  message: string;
}

export interface BatchReviewPersistenceResult {
  driver: AdminDriverEntity;
  documents: AdminDriverDocumentEntity[];
  activated: boolean;
  reviewsAppliedCount: number;
  approvedSlotsCount: number;
  rejectedSlotsCount: number;
  isFullyCompliant: boolean;
}

export interface DriverDirectoryResponseDto {
  drivers: AdminDriverListItemDto[];
  pagination: DriverDirectoryPaginationDto;
  summary?: DriverOnboardingSummaryDto;
}

// ==============================================================================
// ADM-034 (US-077): Driver Wallet Settlement & Payout Dispersal Desk DTOs
// ==============================================================================

export interface SettleDriverPayoutsDto {
  driverIds?: string[] | null;
  idempotencyKey: string;
  notes?: string | null;
}

export interface DriverPayoutBatchItemDto {
  id: string;
  payoutBatchId: string;
  driverId: string;
  driverCode?: string;
  driverName?: string;
  amount: number;
  tripsCount: number;
  createdAt: Date;
}

export interface DriverPayoutBatchResponseDto {
  id: string;
  batchNumber: string;
  settledByAdminId: string;
  totalAmount: number;
  tripsCount: number;
  driversCount: number;
  idempotencyKey: string;
  notes: string | null;
  settledAt: Date;
  createdAt: Date;
  updatedAt: Date;
  items: DriverPayoutBatchItemDto[];
  trips?: Array<{
    id: string;
    code: string;
    walletCreditAmount: number;
    driverId: string;
  }>;
}

export interface PendingCreditedTripDto {
  id: string;
  code: string;
  driverId: string;
  driverCode?: string;
  driverFullName?: string;
  walletCreditAmount: number;
}

export interface CreatePayoutBatchPersistenceInput {
  batchNumber: string;
  settledByAdminId: string;
  idempotencyKey: string;
  notes: string | null;
  totalAmount: number;
  tripsCount: number;
  driversCount: number;
  tripIds: string[];
  items: Array<{
    driverId: string;
    amount: number;
    tripsCount: number;
  }>;
}

export interface DriverPayoutBatchWithRelations {
  id: string;
  batchNumber: string;
  settledByAdminId: string;
  totalAmount: any;
  tripsCount: number;
  driversCount: number;
  idempotencyKey: string;
  notes: string | null;
  settledAt: Date;
  createdAt: Date;
  updatedAt: Date;
  items: Array<{
    id: string;
    payoutBatchId: string;
    driverId: string;
    amount: any;
    tripsCount: number;
    createdAt: Date;
    driver?: {
      id: string;
      fullName: string;
      driverCode: string;
    };
  }>;
  trips?: Array<{
    id: string;
    code: string;
    walletCreditAmount: any;
    driverId: string;
  }>;
}

// ==============================================================================
// Repository Contract Interface: IAdminDriversRepository
// ==============================================================================

export interface IAdminDriversRepository {
  // ADM-007 Walk-in Registration
  findByPhone(phone: string): Promise<AdminDriverEntity | null>;
  findByEmail(email: string): Promise<AdminDriverEntity | null>;
  findByDriverCode(driverCode: string): Promise<AdminDriverEntity | null>;
  createDriver(data: CreateDriverPersistenceInput): Promise<AdminDriverEntity>;

  // ADM-008 KYC Inspection & Verification Desk
  findById(id: string): Promise<AdminDriverEntity | null>;
  findDocumentsByDriverId(driverId: string): Promise<AdminDriverDocumentEntity[]>;
  findDocumentBySlot(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide
  ): Promise<AdminDriverDocumentEntity | null>;
  updateDocumentReview(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date
  ): Promise<AdminDriverDocumentEntity>;
  updateDriverStatus(driverId: string, status: DriverStatus): Promise<AdminDriverEntity>;
  reviewDocumentWithPromotion(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date,
    promoteToActive: boolean
  ): Promise<{ document: AdminDriverDocumentEntity; updatedDriverStatus?: DriverStatus }>;

  // ==============================================================================
  // ADM-009: Driver Status Transition Desk Contracts
  // ==============================================================================

  /**
   * Counts active trips (ASSIGNED or ONGOING) assigned to the driver.
   * Suspension must be rejected if count > 0.
   */
  findActiveTripsCountByDriverId(driverId: string): Promise<number>;

  /**
   * Atomically marks all active refresh tokens for the driver as revoked.
   * Returns count of revoked tokens.
   */
  revokeDriverSessions(driverId: string): Promise<number>;

  /**
   * Transactional status transition:
   * 1. Updates driver status to targetStatus
   * 2. If targetStatus === SUSPENDED, revokes all active driver refresh tokens
   * 3. Formulates structured audit log
   */
  updateDriverStatusWithAudit(
    input: UpdateDriverStatusPersistenceInput
  ): Promise<UpdateDriverStatusPersistenceResult>;

  // ==============================================================================
  // ADM-010: Driver Suspension & Fleet Audit Query Contracts
  // ==============================================================================

  /**
   * Counts active trips in status 'ONGOING' for the given driver.
   * If count > 0, suspension is blocked by Ongoing Trip Immunity Guard.
   */
  findOngoingTripsCountByDriverId(driverId: string): Promise<number>;

  /**
   * Fetches upcoming trips in status 'ASSIGNED' for the driver, sorted by scheduledAt ASC.
   */
  findUpcomingAssignedTripsByDriverId(driverId: string): Promise<ImpactedUpcomingTripDto[]>;

  /**
   * Finds the currently ongoing trip for the driver, if one exists.
   */
  findOngoingTripByDriverId(driverId: string): Promise<DriverOngoingTripDetailDto | null>;

  /**
   * Counts total closed/completed trips for the driver.
   */
  countCompletedTripsByDriverId(driverId: string): Promise<number>;

  /**
   * Atomically executes driver suspension:
   * 1. Verifies driver exists and is not already suspended
   * 2. Verifies no 'ONGOING' trips exist
   * 3. Queries upcoming 'ASSIGNED' trips
   * 4. Revokes all active refresh tokens
   * 5. Updates driver status to SUSPENDED
   */
  suspendDriverWithTripImpact(
    input: SuspendDriverPersistenceInput
  ): Promise<SuspendDriverPersistenceResult>;

  /**
   * Atomically updates driver status to ACTIVE.
   */
  activateDriver(
    driverId: string
  ): Promise<{ driver: AdminDriverEntity; previousStatus: DriverStatus; activatedAt: Date }>;

  // ==============================================================================
  // ADM-011 (US-023): Driver Directory Search, Multi-Filter & Pagination Desk
  // ==============================================================================
  findDriversDirectory(
    query: DriverDirectoryQueryDto
  ): Promise<{ drivers: AdminDriverListItemDto[]; total: number; summary?: DriverOnboardingSummaryDto }>;
  reviewBankDocument(
    driverId: string,
    dto: ReviewBankDocumentDto,
    options?: { syncBankAccount?: boolean }
  ): Promise<void>;
  findDriverWithAllDocuments(
    driverId: string
  ): Promise<DriverOnboardingInspectionRecord | null>;
  batchReviewDocumentsWithAutoActivation(
    driverId: string,
    reviews: BatchReviewOnboardingSlotDto[],
    autoActivate: boolean
  ): Promise<BatchReviewPersistenceResult>;

  // ==============================================================================
  // ADM-034 (US-077): Driver Wallet Settlement & Payout Dispersal Desk
  // ==============================================================================
  findPayoutBatchByIdempotencyKey(key: string): Promise<DriverPayoutBatchWithRelations | null>;
  verifyDriversExist(driverIds: string[]): Promise<string[]>;
  findPendingCreditedTrips(driverIds?: string[]): Promise<PendingCreditedTripDto[]>;
  createPayoutBatch(input: CreatePayoutBatchPersistenceInput): Promise<DriverPayoutBatchWithRelations>;

  // Driver Bank Verification Desk
  findBankAccountByDriverId(driverId: string): Promise<AdminDriverBankAccountRecord | null>;
  updateBankVerification(
    driverId: string,
    data: UpdateDriverBankVerificationPersistence
  ): Promise<AdminDriverBankAccountRecord>;

  // Driver Availability Schedule Desk
  getDriverAvailability(driverId: string): Promise<AdminDriverAvailabilityDto>;
}

// ==============================================================================
// Service Contract Interface: IAdminDriversService
// ==============================================================================

export interface IAdminDriversService {
  // ADM-007
  registerDriver(dto: CreateAdminDriverDto): Promise<CreateAdminDriverResult>;
  generateTemporaryPassword(): string;
  generateDriverCode(): Promise<string>;

  // ADM-008
  getDriverDocuments(driverId: string): Promise<AdminDriverKYCOverviewDto>;
  reviewDriverDocument(
    driverId: string,
    documentType: DriverDocumentType,
    dto: ReviewDriverDocumentDto
  ): Promise<ReviewDriverDocumentResult>;

  // ADM-009: Driver Status Transition
  updateDriverStatus(
    driverId: string,
    dto: UpdateDriverStatusDto
  ): Promise<UpdateDriverStatusResult>;

  // ADM-010: Driver Suspension, Activation, and Profile Inspector
  suspendDriver(driverId: string, dto: SuspendDriverDto): Promise<SuspendDriverResponseDto>;
  activateDriver(driverId: string): Promise<ActivateDriverResponseDto>;
  reactivateDriver(driverId: string): Promise<ActivateDriverResponseDto>;
  getDriverProfile(driverId: string): Promise<AdminDriverProfileDetailDto>;
  getDriverAvailability(driverId: string): Promise<AdminDriverAvailabilityDto>;

  // ADM-011: Driver Directory Search & Multi-Filter Desk
  getDriversDirectory(
    query: DriverDirectoryQueryDto
  ): Promise<DriverDirectoryResponseDto>;
  getOnboardingDirectory(
    query: OnboardingDirectoryQueryDto
  ): Promise<DriverOnboardingDirectoryResponseDto>;
  getOnboardingDocuments(driverId: string): Promise<DriverOnboardingDocumentsResponseDto>;
  /** Internal/service helper — passbook review is exposed via batch submit, not a dedicated route. */
  reviewBankDocument(driverId: string, dto: ReviewBankDocumentDto): Promise<DriverOnboardingBankDocumentDto>;
  batchReviewOnboardingDocuments(
    driverId: string,
    dto: BatchReviewOnboardingDocumentsDto
  ): Promise<BatchReviewOnboardingResponseDto>;

  // ADM-034: Driver Wallet Settlement & Payout Dispersal Desk
  settleDriverPayouts(
    adminId: string,
    dto: SettleDriverPayoutsDto
  ): Promise<DriverPayoutBatchResponseDto>;

  // Driver Bank Verification Desk
  getDriverBankDetails(driverId: string): Promise<AdminDriverBankDetailsDto>;
  reviewDriverBank(driverId: string, dto: ReviewDriverBankDto): Promise<AdminDriverBankDetailsDto>;
}

// ==============================================================================
// Controller Contract Interface: IAdminDriversController
// ==============================================================================

export interface IAdminDriversController {
  createDriver(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getDriverDocuments(req: Request, res: Response, next?: NextFunction): Promise<void>;
  reviewDriverDocument(req: Request, res: Response, next?: NextFunction): Promise<void>;
  updateDriverStatus(req: Request, res: Response, next?: NextFunction): Promise<void>;
  suspendDriver(req: Request, res: Response, next?: NextFunction): Promise<void>;
  activateDriver(req: Request, res: Response, next?: NextFunction): Promise<void>;
  reactivateDriver(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getDriverProfile(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getDriverAvailability(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getDriversDirectory(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getOnboardingDirectory(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getOnboardingDocuments(req: Request, res: Response, next?: NextFunction): Promise<void>;
  batchReviewOnboardingDocuments(req: Request, res: Response, next?: NextFunction): Promise<void>;
  settleDriverPayouts(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getDriverBankDetails(req: Request, res: Response, next?: NextFunction): Promise<void>;
  reviewDriverBank(req: Request, res: Response, next?: NextFunction): Promise<void>;
}
