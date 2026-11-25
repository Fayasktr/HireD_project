import { S3DriverDocumentStorage } from '../../../infrastructure/storage/s3-private-object-storage.js';
import type { DriverDocumentStorage } from '@shared/storage/private-object-storage.js';
import {
  ActivateDriverResponseDto,
  AdminDriverAvailabilityDto,
  AdminDriverBankDetailsDto,
  AdminDriverKYCOverviewDto,
  AdminDriverProfileDetailDto,
  BatchReviewOnboardingDocumentsDto,
  BatchReviewOnboardingResponseDto,
  CreateAdminDriverDto,
  CreateAdminDriverResult,
  DriverContractActor,
  DriverDirectoryQueryDto,
  DriverDirectoryResponseDto,
  DriverDocumentType,
  DriverOnboardingBankDocumentDto,
  DriverOnboardingDirectoryResponseDto,
  DriverOnboardingDocumentsResponseDto,
  DriverPayoutBatchResponseDto,
  IAdminDriversRepository,
  IAdminDriversService,
  OnboardingDirectoryQueryDto,
  ReviewBankDocumentDto,
  ReviewDriverBankDto,
  ReviewDriverDocumentDto,
  ReviewDriverDocumentResult,
  SettleDriverPayoutsDto,
  SuspendDriverDto,
  SuspendDriverResponseDto,
  UpdateDriverContractDto,
  UpdateDriverContractResponseDto,
  UpdateDriverStatusDto,
  UpdateDriverStatusResult,
} from '../types/admin-drivers.types.js';
import { logger } from '@shared/utils/logger.util.js';
import {
  INotificationService,
  notificationService as defaultNotificationService,
  noopNotificationService,
} from '@modules/notifications/index.js';
import { PrismaAdminDriversRepository } from '../repositories/admin-drivers.repository.js';
import {
  generateDriverTemporaryPassword,
  generateUniqueDriverCode,
  getDriverKycDocuments,
  registerWalkInDriver,
  reviewSingleDriverDocument,
} from './admin-drivers.registration-kyc.service.js';
import {
  executeBankDocumentReview,
  executeBatchOnboardingReview,
  fetchOnboardingDocuments,
} from './admin-drivers.onboarding.service.js';
import {
  executeDriverActivation,
  executeDriverReactivation,
  executeDriverStatusUpdate,
  executeDriverSuspension,
  fetchDriverProfileDetails,
} from './admin-drivers.lifecycle.service.js';
import {
  fetchDriversDirectory,
  fetchOnboardingDirectory,
} from './admin-drivers.directory.service.js';
import {
  executeDriverBankReview,
  executeDriverPayoutSettlement,
  fetchDriverBankDetails,
} from './admin-drivers.payout-bank.service.js';
import { executeUpdateDriverContract } from './admin-drivers.contract.service.js';

export class AdminDriversService implements IAdminDriversService {
  public readonly storage: DriverDocumentStorage;
  public readonly notificationService: INotificationService;

  constructor(
    public readonly repository: IAdminDriversRepository,
    storage?: DriverDocumentStorage,
    notificationService?: INotificationService
  ) {
    this.notificationService =
      notificationService ??
      (repository instanceof PrismaAdminDriversRepository
        ? defaultNotificationService
        : noopNotificationService);
    try {
      this.storage = storage ?? new S3DriverDocumentStorage();
    } catch {
      this.storage = storage ?? {
        createUploadUrl: async () => ({ uploadUrl: '', expiresAt: '' }),
        createDownloadUrl: async () => ({ viewUrl: '', expiresAt: '' }),
        getObjectMetadata: async () => ({ contentType: undefined, sizeBytes: undefined }),
      };
    }
  }

  public async safeGetDownloadUrl(objectKey: string | null): Promise<string | null> {
    if (!objectKey) return null;
    try {
      const result = await this.storage.createDownloadUrl(objectKey);
      return result?.viewUrl ?? null;
    } catch (error) {
      logger.warn(
        { objectKey, err: error instanceof Error ? error.message : String(error) },
        'Failed to generate presigned download URL for document objectKey; defaulting to null'
      );
      return null;
    }
  }

  public generateTemporaryPassword(): string {
    return generateDriverTemporaryPassword();
  }

  public generateDriverCode(): Promise<string> {
    return generateUniqueDriverCode(this.repository);
  }

  public registerDriver(dto: CreateAdminDriverDto): Promise<CreateAdminDriverResult> {
    return registerWalkInDriver(this, dto);
  }

  public getDriverDocuments(driverId: string): Promise<AdminDriverKYCOverviewDto> {
    return getDriverKycDocuments(this.repository, driverId);
  }

  public reviewDriverDocument(
    driverId: string,
    documentType: DriverDocumentType,
    dto: ReviewDriverDocumentDto
  ): Promise<ReviewDriverDocumentResult> {
    return reviewSingleDriverDocument(this, driverId, documentType, dto);
  }

  public getOnboardingDocuments(driverId: string): Promise<DriverOnboardingDocumentsResponseDto> {
    return fetchOnboardingDocuments(this, driverId);
  }

  public reviewBankDocument(
    driverId: string,
    dto: ReviewBankDocumentDto
  ): Promise<DriverOnboardingBankDocumentDto> {
    return executeBankDocumentReview(this, driverId, dto);
  }

  public batchReviewOnboardingDocuments(
    driverId: string,
    dto: BatchReviewOnboardingDocumentsDto
  ): Promise<BatchReviewOnboardingResponseDto> {
    return executeBatchOnboardingReview(this, driverId, dto);
  }

  public updateDriverStatus(
    driverId: string,
    dto: UpdateDriverStatusDto
  ): Promise<UpdateDriverStatusResult> {
    return executeDriverStatusUpdate(this, driverId, dto);
  }

  public suspendDriver(
    driverId: string,
    dto: SuspendDriverDto
  ): Promise<SuspendDriverResponseDto> {
    return executeDriverSuspension(this, driverId, dto);
  }

  public activateDriver(driverId: string): Promise<ActivateDriverResponseDto> {
    return executeDriverActivation(this, driverId);
  }

  public reactivateDriver(driverId: string): Promise<ActivateDriverResponseDto> {
    return executeDriverReactivation(this, driverId);
  }

  public getDriverProfile(
    driverId: string,
    actor?: DriverContractActor
  ): Promise<AdminDriverProfileDetailDto> {
    return fetchDriverProfileDetails(this, driverId, actor);
  }

  public updateDriverContract(
    actor: DriverContractActor,
    driverId: string,
    dto: UpdateDriverContractDto
  ): Promise<UpdateDriverContractResponseDto> {
    return executeUpdateDriverContract(this.repository, actor, driverId, dto);
  }

  public getDriverAvailability(driverId: string): Promise<AdminDriverAvailabilityDto> {
    return this.repository.getDriverAvailability(driverId);
  }

  public getOnboardingDirectory(
    query: OnboardingDirectoryQueryDto
  ): Promise<DriverOnboardingDirectoryResponseDto> {
    return fetchOnboardingDirectory(this, query);
  }

  public getDriversDirectory(
    query: DriverDirectoryQueryDto
  ): Promise<DriverDirectoryResponseDto> {
    return fetchDriversDirectory(this.repository, query);
  }

  public settleDriverPayouts(
    adminId: string,
    dto: SettleDriverPayoutsDto
  ): Promise<DriverPayoutBatchResponseDto> {
    return executeDriverPayoutSettlement(this, adminId, dto);
  }

  public getDriverBankDetails(driverId: string): Promise<AdminDriverBankDetailsDto> {
    return fetchDriverBankDetails(this, driverId);
  }

  public reviewDriverBank(
    driverId: string,
    dto: ReviewDriverBankDto
  ): Promise<AdminDriverBankDetailsDto> {
    return executeDriverBankReview(this, driverId, dto);
  }
}
