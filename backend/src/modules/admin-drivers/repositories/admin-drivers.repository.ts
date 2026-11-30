import { PrismaClient } from '@prisma/client';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  AdminDriverBankAccountRecord,
  CreateDriverPersistenceInput,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  IAdminDriversRepository,
  DriverOnboardingInspectionRecord,
  ReviewBankDocumentDto,
  UpdateDriverBankVerificationPersistence,
  UpdateDriverStatusPersistenceInput,
  UpdateDriverStatusPersistenceResult,
  ImpactedUpcomingTripDto,
  DriverOngoingTripDetailDto,
  DriverTripCounts,
  SuspendDriverPersistenceInput,
  SuspendDriverPersistenceResult,
  DriverDirectoryQueryDto,
  AdminDriverListItemDto,
  DriverOnboardingSummaryDto,
  BatchReviewOnboardingSlotDto,
  BatchReviewPersistenceResult,
  PendingCreditedTripDto,
  CreatePayoutBatchPersistenceInput,
  CreatePayoutBatchResult,
  DriverPayoutBatchWithRelations,
  AdminDriverAvailabilityDto,
  DriverContractRecord,
  UpdateDriverContractPersistenceInput,
} from '../types/admin-drivers.types.js';
import { AdminDriversKycRepository } from './admin-drivers.kyc.repository.js';
import { AdminDriversStatusRepository } from './admin-drivers.status.repository.js';
import { AdminDriversDirectoryRepository } from './admin-drivers.directory.repository.js';
import { AdminDriversOnboardingRepository } from './admin-drivers.onboarding.repository.js';
import { AdminDriversPayoutRepository } from './admin-drivers.payout.repository.js';
import { AdminDriversContractRepository } from './admin-drivers.contract.repository.js';

export class PrismaAdminDriversRepository implements IAdminDriversRepository {
  private readonly kycRepo: AdminDriversKycRepository;
  private readonly statusRepo: AdminDriversStatusRepository;
  private readonly directoryRepo: AdminDriversDirectoryRepository;
  private readonly onboardingRepo: AdminDriversOnboardingRepository;
  private readonly payoutRepo: AdminDriversPayoutRepository;
  private readonly contractRepo: AdminDriversContractRepository;

  constructor(public readonly prisma: PrismaClient) {
    this.kycRepo = new AdminDriversKycRepository(prisma);
    this.statusRepo = new AdminDriversStatusRepository(prisma);
    this.directoryRepo = new AdminDriversDirectoryRepository(prisma);
    this.onboardingRepo = new AdminDriversOnboardingRepository(prisma);
    this.payoutRepo = new AdminDriversPayoutRepository(prisma);
    this.contractRepo = new AdminDriversContractRepository(prisma);
  }

  public findByPhone(phone: string): Promise<AdminDriverEntity | null> {
    return this.kycRepo.findByPhone(phone);
  }

  public findByEmail(email: string): Promise<AdminDriverEntity | null> {
    return this.kycRepo.findByEmail(email);
  }

  public findByDriverCode(driverCode: string): Promise<AdminDriverEntity | null> {
    return this.kycRepo.findByDriverCode(driverCode);
  }

  public createDriver(data: CreateDriverPersistenceInput): Promise<AdminDriverEntity> {
    return this.kycRepo.createDriver(data);
  }

  public findById(id: string): Promise<AdminDriverEntity | null> {
    return this.kycRepo.findById(id);
  }

  public findDocumentsByDriverId(driverId: string): Promise<AdminDriverDocumentEntity[]> {
    return this.kycRepo.findDocumentsByDriverId(driverId);
  }

  public findDocumentBySlot(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide
  ): Promise<AdminDriverDocumentEntity | null> {
    return this.kycRepo.findDocumentBySlot(driverId, documentType, side);
  }

  public updateDocumentReview(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date
  ): Promise<AdminDriverDocumentEntity> {
    return this.kycRepo.updateDocumentReview(
      driverId,
      documentType,
      side,
      status,
      rejectionReason,
      reviewedAt
    );
  }

  public updateDriverStatus(driverId: string, status: DriverStatus): Promise<AdminDriverEntity> {
    return this.kycRepo.updateDriverStatus(driverId, status);
  }

  public reviewDocumentWithPromotion(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date,
    promoteToActive: boolean
  ): Promise<{ document: AdminDriverDocumentEntity; updatedDriverStatus?: DriverStatus }> {
    return this.kycRepo.reviewDocumentWithPromotion(
      driverId,
      documentType,
      side,
      status,
      rejectionReason,
      reviewedAt,
      promoteToActive
    );
  }

  public findActiveTripsCountByDriverId(driverId: string): Promise<number> {
    return this.statusRepo.findActiveTripsCountByDriverId(driverId);
  }

  public revokeDriverSessions(driverId: string): Promise<number> {
    return this.statusRepo.revokeDriverSessions(driverId);
  }

  public updateDriverStatusWithAudit(
    input: UpdateDriverStatusPersistenceInput
  ): Promise<UpdateDriverStatusPersistenceResult> {
    return this.statusRepo.updateDriverStatusWithAudit(input);
  }

  public findOngoingTripsCountByDriverId(driverId: string): Promise<number> {
    return this.statusRepo.findOngoingTripsCountByDriverId(driverId);
  }

  public findUpcomingAssignedTripsByDriverId(driverId: string): Promise<ImpactedUpcomingTripDto[]> {
    return this.statusRepo.findUpcomingAssignedTripsByDriverId(driverId);
  }

  public findOngoingTripByDriverId(driverId: string): Promise<DriverOngoingTripDetailDto | null> {
    return this.statusRepo.findOngoingTripByDriverId(driverId);
  }

  public getDriverTripCounts(driverId: string): Promise<DriverTripCounts> {
    return this.statusRepo.getDriverTripCounts(driverId);
  }

  public suspendDriverWithTripImpact(
    input: SuspendDriverPersistenceInput
  ): Promise<SuspendDriverPersistenceResult> {
    return this.statusRepo.suspendDriverWithTripImpact(input);
  }

  public activateDriver(
    driverId: string
  ): Promise<{ driver: AdminDriverEntity; previousStatus: DriverStatus; activatedAt: Date }> {
    return this.statusRepo.activateDriver(driverId);
  }

  public findDriversDirectory(
    query: DriverDirectoryQueryDto
  ): Promise<{
    drivers: AdminDriverListItemDto[];
    total: number;
    summary: DriverOnboardingSummaryDto;
  }> {
    return this.directoryRepo.findDriversDirectory(query);
  }

  public findDriverWithAllDocuments(
    driverId: string
  ): Promise<DriverOnboardingInspectionRecord | null> {
    return this.onboardingRepo.findDriverWithAllDocuments(driverId);
  }

  public reviewBankDocument(
    driverId: string,
    dto: ReviewBankDocumentDto,
    options?: { syncBankAccount?: boolean }
  ): Promise<void> {
    return this.onboardingRepo.reviewBankDocument(driverId, dto, options);
  }

  public batchReviewDocumentsWithAutoActivation(
    driverId: string,
    reviews: BatchReviewOnboardingSlotDto[],
    autoActivate: boolean
  ): Promise<BatchReviewPersistenceResult> {
    return this.onboardingRepo.batchReviewDocumentsWithAutoActivation(
      driverId,
      reviews,
      autoActivate
    );
  }

  public findPayoutBatchByIdempotencyKey(
    key: string
  ): Promise<DriverPayoutBatchWithRelations | null> {
    return this.payoutRepo.findPayoutBatchByIdempotencyKey(key);
  }

  public verifyDriversExist(driverIds: string[]): Promise<string[]> {
    return this.payoutRepo.verifyDriversExist(driverIds);
  }

  public findPendingCreditedTrips(driverIds?: string[]): Promise<PendingCreditedTripDto[]> {
    return this.payoutRepo.findPendingCreditedTrips(driverIds);
  }

  public createPayoutBatch(
    input: CreatePayoutBatchPersistenceInput
  ): Promise<CreatePayoutBatchResult> {
    return this.payoutRepo.createPayoutBatch(input, (key) =>
      this.findPayoutBatchByIdempotencyKey(key)
    );
  }

  public findBankAccountByDriverId(driverId: string): Promise<AdminDriverBankAccountRecord | null> {
    return this.kycRepo.findBankAccountByDriverId(driverId);
  }

  public updateBankVerification(
    driverId: string,
    data: UpdateDriverBankVerificationPersistence
  ): Promise<AdminDriverBankAccountRecord> {
    return this.kycRepo.updateBankVerification(driverId, data);
  }

  public getDriverAvailability(driverId: string): Promise<AdminDriverAvailabilityDto> {
    return this.kycRepo.getDriverAvailability(driverId);
  }

  public findDriverContract(driverId: string): Promise<DriverContractRecord | null> {
    return this.contractRepo.findDriverContract(driverId);
  }

  public findActiveRegionIds(regionIds: string[]): Promise<string[]> {
    return this.contractRepo.findActiveRegionIds(regionIds);
  }

  public updateDriverContract(
    driverId: string,
    input: UpdateDriverContractPersistenceInput
  ): Promise<DriverContractRecord> {
    return this.contractRepo.updateDriverContract(driverId, input);
  }
}
