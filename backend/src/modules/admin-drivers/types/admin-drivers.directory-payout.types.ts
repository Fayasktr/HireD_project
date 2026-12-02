import type { DriverVerificationStage } from '@prisma/client';
import type {
  AdminDriverDocumentEntity,
  AdminDriverEntity,
} from './admin-drivers.entities.types';
import type {
  AdminDriverBankFieldRejectionReasons,
  AdminDriverBankRejectedField,
  AdminDriverBankVerificationStatus,
  AdminDriverKYCComplianceDto,
  AdminDriverKYCSlotDto,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
} from './admin-drivers.kyc-bank.types';

export type DriverDirectorySortBy =
  | 'createdAt'
  | 'updatedAt'
  | 'fullName'
  | 'driverCode'
  | 'status';

export type DriverDirectorySortOrder = 'asc' | 'desc';

export interface DriverDirectoryQueryDto {
  page: number;
  limit: number;
  status?: DriverStatus | 'CORRECTIONS' | 'REUPLOAD_PENDING' | 'READY_FOR_ACTIVATION';
  verificationStage?: DriverVerificationStage;
  vehicleType?: string;
  zone?: string;
  search?: string;
  regionId?: string;
  regionIds?: string[];
  region?: string;
  regions?: string[];
  sortBy: DriverDirectorySortBy;
  sortOrder: DriverDirectorySortOrder;
  onboardingQueue?: boolean;
}

export type OnboardingDirectoryQueryDto = Pick<
  DriverDirectoryQueryDto,
  | 'page'
  | 'limit'
  | 'status'
  | 'verificationStage'
  | 'search'
  | 'zone'
  | 'regionId'
  | 'regionIds'
  | 'region'
  | 'regions'
>;

export interface OnboardingCardDocumentDto {
  id: string;
  documentType: DriverDocumentType;
  side: DriverDocumentSide;
  status: DriverDocumentStatus;
  rejectionReason: string | null;
}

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
  verificationStage?: DriverVerificationStage;
  zone: string | null;
  regionId?: string | null;
  preferredZones?: string[];
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
  profileImageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
  documents?: DriverDocumentItemDto[];
  kycSummary: AdminDriverKycSummaryDto;
  fleetStats?: {
    hasOngoingTrip: boolean;
    activeTripsCount: number;
    completedTripsCount: number;
  };
  unavailableDates?: string[];
  tripAssignedDates?: string[];
}

export interface DriverDirectoryPaginationDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPrevPage: boolean;
}

export interface DriverOnboardingSummaryDto {
  pending_verification: number;
  on_boardings: number;
  're-uploads': number;
}

export interface ReviewBankDocumentDto {
  status: typeof DriverDocumentStatus.APPROVED | typeof DriverDocumentStatus.REJECTED;
  rejectionReason?: string | null;
}

export interface DriverOnboardingBankAccountDto {
  accountHolderName: string | null;
  accountNumber: string | null;
  ifscCode: string | null;
  bankName: string | null;
  verificationStatus: AdminDriverBankVerificationStatus | null;
  rejectedFields: AdminDriverBankRejectedField[];
  rejectionReason: string | null;
  fieldRejectionReasons: AdminDriverBankFieldRejectionReasons | null;
  reviewedAt: string | null;
}

export interface DriverOnboardingBankDocumentDto
  extends Omit<DriverDocumentItemDto, 'documentType' | 'side'> {
  documentType: 'PASSBOOK';
  side: typeof DriverDocumentSide.SINGLE;
}

export interface DriverOnboardingInspectionRecord {
  driver: AdminDriverEntity;
  preferredZones?: string[];
  documents: AdminDriverDocumentEntity[];
  bankAccount?: DriverOnboardingBankAccountDto | null;
  bankDocument?: (Omit<DriverOnboardingBankDocumentDto, 'viewUrl'> & {
    objectKey: string | null;
  }) | null;
}

export type AdminOnboardingDriverDto = Omit<
  AdminDriverListItemDto,
  'vehicleType' | 'vehicleNumber' | 'vehicleModel' | 'documents' | 'fleetStats'
> & {
  documents?: OnboardingCardDocumentDto[];
};

export interface DriverDirectoryResponseDto {
  drivers: AdminDriverListItemDto[];
  pagination: DriverDirectoryPaginationDto;
  summary?: DriverOnboardingSummaryDto;
}

export interface DriverOnboardingDirectoryResponseDto
  extends Omit<DriverDirectoryResponseDto, 'items' | 'drivers'> {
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
  status: typeof DriverDocumentStatus.APPROVED | typeof DriverDocumentStatus.REJECTED;
  rejectionReason?: string | null;
}

export interface BatchReviewOnboardingDocumentsDto {
  reviews?: BatchReviewOnboardingSlotDto[];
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

// payout settlement DTOs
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

export interface CreatePayoutBatchResult {
  batch: DriverPayoutBatchWithRelations;
  created: boolean;
}
