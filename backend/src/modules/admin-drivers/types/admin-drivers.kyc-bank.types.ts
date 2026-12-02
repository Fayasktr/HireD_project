import type {
  AdminDriverDocumentResponseDto,
  AdminDriverEntity,
  AdminDriverResponseDto,
} from './admin-drivers.entities.types.js';
import {
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  ONBOARDING_DOCUMENT_SLOTS,
  ONBOARDING_QUEUE_STATUSES,
  PASSBOOK_DOCUMENT_SLOT,
  REQUIRED_KYC_SLOTS,
} from './admin-drivers.constants.types.js';
import type {
  KYCSlotDefinition,
  OnboardingDirectoryStatusFilter,
} from './admin-drivers.constants.types.js';

export {
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  ONBOARDING_DOCUMENT_SLOTS,
  ONBOARDING_QUEUE_STATUSES,
  PASSBOOK_DOCUMENT_SLOT,
  REQUIRED_KYC_SLOTS,
};
export type {
  KYCSlotDefinition,
  OnboardingDirectoryStatusFilter,
};

// KYC desk DTOs
export interface AdminDriverKYCSlotDto {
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

export interface ReviewDriverDocumentResult {
  document: AdminDriverDocumentResponseDto;
  driverStatus: DriverStatus;
  isFullyCompliant: boolean;
  allSlotsApproved: boolean;
}

// driver bank verification desk types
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

// status transition and suspension DTOs
export interface UpdateDriverStatusDto {
  status: DriverStatus;
  reason?: string | null;
}

export interface UpdateDriverStatusPersistenceInput {
  driverId: string;
  targetStatus: DriverStatus;
  reason?: string | null;
  adminId?: string | null;
}

export interface UpdateDriverStatusPersistenceResult {
  driver: AdminDriverEntity;
  previousStatus: DriverStatus;
  newStatus: DriverStatus;
  revokedSessionsCount: number;
  reason?: string | null;
  updatedAt: Date;
}

export interface UpdateDriverStatusResult {
  driver: AdminDriverResponseDto;
  previousStatus: DriverStatus;
  newStatus: DriverStatus;
  revokedSessionsCount: number;
  reason?: string | null;
  updatedAt: Date;
}

export interface SuspendDriverDto {
  reason: string;
}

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

export interface SuspendDriverPersistenceInput {
  driverId: string;
  reason: string;
  adminId?: string | null;
}

export interface SuspendDriverPersistenceResult {
  driver: AdminDriverEntity;
  previousStatus: DriverStatus;
  newStatus: DriverStatus;
  reason: string;
  revokedSessionsCount: number;
  impactedUpcomingTrips: ImpactedUpcomingTripDto[];
  suspendedAt: Date;
}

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

export interface DriverTripCounts {
  totalTripsCount: number;
  activeOngoingTripsCount: number;
  totalCompletedTripsCount: number;
}

export interface FleetReadinessStatsDto extends DriverTripCounts {
  isAvailableForDispatch: boolean;
  upcomingAssignedTripsCount: number;
  kycCompliant: boolean;
}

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
