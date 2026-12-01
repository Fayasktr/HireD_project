import { Request, Response, NextFunction } from 'express';
import type {
  AdminDriverAvailabilityDto,
  AdminDriverDocumentEntity,
  AdminDriverEntity,
  CreateAdminDriverDto,
  CreateAdminDriverResult,
  CreateDriverPersistenceInput,
} from './admin-drivers.entities.types.js';
import type {
  ActivateDriverResponseDto,
  AdminDriverBankAccountRecord,
  AdminDriverBankDetailsDto,
  AdminDriverKYCOverviewDto,
  AdminDriverProfileDetailDto,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverOngoingTripDetailDto,
  DriverTripCounts,
  DriverStatus,
  ImpactedUpcomingTripDto,
  ReviewDriverBankDto,
  ReviewDriverDocumentDto,
  ReviewDriverDocumentResult,
  SuspendDriverDto,
  SuspendDriverPersistenceInput,
  SuspendDriverPersistenceResult,
  SuspendDriverResponseDto,
  UpdateDriverBankVerificationPersistence,
  UpdateDriverStatusDto,
  UpdateDriverStatusPersistenceInput,
  UpdateDriverStatusPersistenceResult,
  UpdateDriverStatusResult,
} from './admin-drivers.kyc-bank.types.js';
import type {
  AdminDriverListItemDto,
  BatchReviewOnboardingDocumentsDto,
  BatchReviewOnboardingResponseDto,
  BatchReviewOnboardingSlotDto,
  BatchReviewPersistenceResult,
  CreatePayoutBatchPersistenceInput,
  CreatePayoutBatchResult,
  DriverDirectoryQueryDto,
  DriverDirectoryResponseDto,
  DriverOnboardingBankDocumentDto,
  DriverOnboardingDirectoryResponseDto,
  DriverOnboardingDocumentsResponseDto,
  DriverOnboardingInspectionRecord,
  DriverOnboardingSummaryDto,
  DriverPayoutBatchResponseDto,
  DriverPayoutBatchWithRelations,
  OnboardingDirectoryQueryDto,
  PendingCreditedTripDto,
  ReviewBankDocumentDto,
  SettleDriverPayoutsDto,
} from './admin-drivers.directory-payout.types.js';

import type {
  DriverContractActor,
  DriverContractRecord,
  UpdateDriverContractDto,
  UpdateDriverContractPersistenceInput,
  UpdateDriverContractResponseDto,
} from './admin-drivers.contract.types.js';

export * from './admin-drivers.entities.types.js';
export * from './admin-drivers.kyc-bank.types.js';
export * from './admin-drivers.directory-payout.types.js';
export * from './admin-drivers.contract.types.js';

// repository contract interface
export interface IAdminDriversRepository {
  findByPhone(phone: string): Promise<AdminDriverEntity | null>;
  findByEmail(email: string): Promise<AdminDriverEntity | null>;
  findByDriverCode(driverCode: string): Promise<AdminDriverEntity | null>;
  createDriver(data: CreateDriverPersistenceInput): Promise<AdminDriverEntity>;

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

  findActiveTripsCountByDriverId(driverId: string): Promise<number>;
  revokeDriverSessions(driverId: string): Promise<number>;
  updateDriverStatusWithAudit(
    input: UpdateDriverStatusPersistenceInput
  ): Promise<UpdateDriverStatusPersistenceResult>;

  findOngoingTripsCountByDriverId(driverId: string): Promise<number>;
  findUpcomingAssignedTripsByDriverId(driverId: string): Promise<ImpactedUpcomingTripDto[]>;
  findOngoingTripByDriverId(driverId: string): Promise<DriverOngoingTripDetailDto | null>;
  getDriverTripCounts(driverId: string): Promise<DriverTripCounts>;
  suspendDriverWithTripImpact(
    input: SuspendDriverPersistenceInput
  ): Promise<SuspendDriverPersistenceResult>;
  activateDriver(
    driverId: string
  ): Promise<{ driver: AdminDriverEntity; previousStatus: DriverStatus; activatedAt: Date }>;

  findDriversDirectory(
    query: DriverDirectoryQueryDto
  ): Promise<{
    drivers: AdminDriverListItemDto[];
    total: number;
    summary?: DriverOnboardingSummaryDto;
  }>;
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

  findPayoutBatchByIdempotencyKey(key: string): Promise<DriverPayoutBatchWithRelations | null>;
  verifyDriversExist(driverIds: string[]): Promise<string[]>;
  findPendingCreditedTrips(driverIds?: string[]): Promise<PendingCreditedTripDto[]>;
  createPayoutBatch(
    input: CreatePayoutBatchPersistenceInput
  ): Promise<CreatePayoutBatchResult>;

  findBankAccountByDriverId(driverId: string): Promise<AdminDriverBankAccountRecord | null>;
  updateBankVerification(
    driverId: string,
    data: UpdateDriverBankVerificationPersistence
  ): Promise<AdminDriverBankAccountRecord>;

  getDriverAvailability(driverId: string): Promise<AdminDriverAvailabilityDto>;

  findDriverContract(driverId: string): Promise<DriverContractRecord | null>;
  findActiveRegionIds(regionIds: string[]): Promise<string[]>;
  updateDriverContract(
    driverId: string,
    input: UpdateDriverContractPersistenceInput
  ): Promise<DriverContractRecord>;
}

// service contract interface
export interface IAdminDriversService {
  registerDriver(dto: CreateAdminDriverDto): Promise<CreateAdminDriverResult>;
  generateTemporaryPassword(): string;
  generateDriverCode(): Promise<string>;

  getDriverDocuments(driverId: string): Promise<AdminDriverKYCOverviewDto>;
  reviewDriverDocument(
    driverId: string,
    documentType: DriverDocumentType,
    dto: ReviewDriverDocumentDto
  ): Promise<ReviewDriverDocumentResult>;

  updateDriverStatus(
    driverId: string,
    dto: UpdateDriverStatusDto
  ): Promise<UpdateDriverStatusResult>;

  suspendDriver(driverId: string, dto: SuspendDriverDto): Promise<SuspendDriverResponseDto>;
  activateDriver(driverId: string): Promise<ActivateDriverResponseDto>;
  reactivateDriver(driverId: string): Promise<ActivateDriverResponseDto>;
  getDriverProfile(
    driverId: string,
    actor?: DriverContractActor
  ): Promise<AdminDriverProfileDetailDto>;
  updateDriverContract(
    actor: DriverContractActor,
    driverId: string,
    dto: UpdateDriverContractDto
  ): Promise<UpdateDriverContractResponseDto>;
  getDriverAvailability(driverId: string): Promise<AdminDriverAvailabilityDto>;

  getDriversDirectory(query: DriverDirectoryQueryDto): Promise<DriverDirectoryResponseDto>;
  getOnboardingDirectory(
    query: OnboardingDirectoryQueryDto
  ): Promise<DriverOnboardingDirectoryResponseDto>;
  getOnboardingDocuments(driverId: string): Promise<DriverOnboardingDocumentsResponseDto>;
  reviewBankDocument(
    driverId: string,
    dto: ReviewBankDocumentDto
  ): Promise<DriverOnboardingBankDocumentDto>;
  batchReviewOnboardingDocuments(
    driverId: string,
    dto: BatchReviewOnboardingDocumentsDto
  ): Promise<BatchReviewOnboardingResponseDto>;

  settleDriverPayouts(
    adminId: string,
    dto: SettleDriverPayoutsDto
  ): Promise<DriverPayoutBatchResponseDto>;

  getDriverBankDetails(driverId: string): Promise<AdminDriverBankDetailsDto>;
  reviewDriverBank(driverId: string, dto: ReviewDriverBankDto): Promise<AdminDriverBankDetailsDto>;
}

// controller contract interface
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
