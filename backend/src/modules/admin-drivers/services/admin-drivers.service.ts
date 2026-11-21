import { Prisma } from '@prisma/client';
import { S3DriverDocumentStorage } from '../../../infrastructure/storage/s3-private-object-storage.js';
import type { DriverDocumentStorage } from '../../../shared/storage/private-object-storage.js';
/**
 * ==============================================================================
 * Admin Drivers Service: Business Logic Layer (S in MVCS)
 * File: src/modules/admin-drivers/services/admin-drivers.service.ts
 *
 * Enforces business invariants:
 * ADM-007: phone/email uniqueness, temporary password generation, Argon2id hashing,
 *          collision-resistant code generation, and PENDING_ONBOARDING status.
 * ADM-008: Driver KYC document inspection desk, side topology verification, rejection reason
 *          validation, and atomic state machine promotion to ACTIVE.
 * Adheres strictly to Section 4.5 of adm-007 and Section 6 & 7 of adm-008 blueprints.
 * ==============================================================================
 */

import crypto from 'node:crypto';
import argon2 from 'argon2';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  CreateAdminDriverDto,
  CreateAdminDriverResult,
  DriverStatus,
  DriverDocumentType,
  DriverDocumentSide,
  DriverDocumentStatus,
  REQUIRED_KYC_SLOTS,
  ONBOARDING_DOCUMENT_SLOTS,
  AdminOnboardingDriverDto,
  DriverOnboardingDirectoryResponseDto,
  AdminDriverKYCComplianceDto,
  DriverDocumentItemDto,
  DriverOnboardingDocumentsResponseDto,
  DriverOnboardingBankDocumentDto,
  ReviewBankDocumentDto,
  BatchReviewOnboardingDocumentsDto,
  BatchReviewOnboardingResponseDto,
  AdminDriverKYCSlotDto,
  AdminDriverKYCOverviewDto,
  ReviewDriverDocumentDto,
  ReviewDriverDocumentResult,
  UpdateDriverStatusDto,
  UpdateDriverStatusResult,
  SuspendDriverDto,
  SuspendDriverResponseDto,
  ActivateDriverResponseDto,
  AdminDriverProfileDetailDto,
  DriverDirectoryQueryDto,
  OnboardingDirectoryQueryDto,
  DriverDirectoryResponseDto,
  SettleDriverPayoutsDto,
  DriverPayoutBatchResponseDto,
  DriverPayoutBatchWithRelations,
  IAdminDriversRepository,
  IAdminDriversService,
  AdminDriverBankDetailsDto,
  AdminDriverBankAccountRecord,
  ReviewDriverBankDto,
  AdminDriverBankRejectedField,
  AdminDriverBankFieldRejectionReasons,
  AdminDriverAvailabilityDto,
} from '../types/admin-drivers.types.js';
import {
  DuplicateError,
  ConflictError,
  NotFoundError,
  BadRequestError,
} from '@shared/errors/app.error.js';
import { logger } from '@shared/utils/logger.util.js';
import {
  INotificationService,
  notificationService as defaultNotificationService,
  noopNotificationService,
} from '@modules/notifications/index.js';
import { PrismaAdminDriversRepository } from '../repositories/admin-drivers.repository.js';

export class AdminDriversService implements IAdminDriversService {
  private readonly storage: DriverDocumentStorage;
  private readonly notificationService: INotificationService;

  constructor(
    private readonly repository: IAdminDriversRepository,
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

  private async safeGetDownloadUrl(objectKey: string | null): Promise<string | null> {
    if (!objectKey) {
      return null;
    }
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

  // ==============================================================================
  // ADM-007: Walk-in Driver Manual Registration
  // ==============================================================================

  /**
   * Generates a cryptographically strong temporary password.
   * Format: Drv@<8HexChars>! (contains uppercase, lowercase, numbers, special chars)
   */
  public generateTemporaryPassword(): string {
    const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `Drv@${randomHex}!`;
  }

  /**
   * Generates collision-resistant driverCode: DRV-YYYYMMDD-XXXX (max 5 retries)
   */
  public async generateDriverCode(): Promise<string> {
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(now.getUTCDate()).padStart(2, '0');
    const datePrefix = `${yyyy}${mm}${dd}`;

    const maxAttempts = 5;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
      const candidateCode = `DRV-${datePrefix}-${randomSuffix}`;

      const existing = await this.repository.findByDriverCode(candidateCode);
      if (!existing) {
        return candidateCode;
      }

      logger.warn(
        { candidateCode, attempt },
        'Collision detected during driverCode generation. Retrying candidate code...'
      );
    }

    throw new ConflictError(
      'Unable to generate unique driverCode after maximum attempts. Please try again.'
    );
  }

  /**
   * Registers walk-in driver and returns sanitized entity alongside temporary password
   */
  public async registerDriver(dto: CreateAdminDriverDto): Promise<CreateAdminDriverResult> {
    const normalizedPhone = dto.phone.trim();
    const normalizedEmail = dto.email ? dto.email.trim().toLowerCase() : null;

    // 1. Phone Uniqueness Check (Invariant 1)
    const existingPhone = await this.repository.findByPhone(normalizedPhone);
    if (existingPhone) {
      throw new DuplicateError('Driver', 'phone', normalizedPhone);
    }

    // 2. Email Uniqueness Check (Invariant 2)
    if (normalizedEmail) {
      const existingEmail = await this.repository.findByEmail(normalizedEmail);
      if (existingEmail) {
        throw new DuplicateError('Driver', 'email', normalizedEmail);
      }
    }

    // 3. Collision-resistant driverCode generation (Invariant 3)
    const driverCode = await this.generateDriverCode();

    // 4. Generate temporary password & hash with Argon2id (Invariant 4)
    const temporaryPassword = this.generateTemporaryPassword();
    const passwordHash = await argon2.hash(temporaryPassword, {
      type: argon2.argon2id,
    });

    // 5. Persist driver with PENDING_ONBOARDING status (Invariant 5)
    const driverEntity: AdminDriverEntity = await this.repository.createDriver({
      driverCode,
      fullName: dto.fullName.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      passwordHash,
      status: DriverStatus.PENDING_ONBOARDING,
      zone: dto.zone?.trim() || null,
      pincode: dto.pincode?.trim() || null,
      locality: dto.locality?.trim() || null,
      vehicleType: dto.vehicleType?.trim() || null,
      vehicleNumber: dto.vehicleNumber?.trim() || null,
      vehicleModel: dto.vehicleModel?.trim() || null,
    });

    logger.info(
      {
        driverId: driverEntity.id,
        driverCode: driverEntity.driverCode,
        phone: driverEntity.phone,
        status: driverEntity.status,
      },
      'Walk-in driver manually registered by administrator'
    );

    return {
      driver: driverEntity.toJSON(),
      temporaryPassword,
    };
  }

  // ==============================================================================
  // ADM-008: Driver KYC Document Inspection & Verification Desk
  // ==============================================================================

  /**
   * GET /api/v1/admin/drivers/:id/documents
   * Fetches KYC overview and compliance breakdown for a driver across the 6 mandatory slots.
   */
  public async getDriverDocuments(driverId: string): Promise<AdminDriverKYCOverviewDto> {
    // 1. Invariant 1: Driver Existence Check
    const driver = await this.repository.findById(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }

    // 2. Fetch existing document records
    const documents = await this.repository.findDocumentsByDriverId(driverId);

    // Map existing records by composite key: `${documentType}_${side}`
    const docMap = new Map<string, AdminDriverDocumentEntity>();
    for (const doc of documents) {
      docMap.set(`${doc.documentType}_${doc.side}`, doc);
    }

    // 3. Build slot view against REQUIRED_KYC_SLOTS
    let approvedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;
    let missingCount = 0;

    const slots: AdminDriverKYCSlotDto[] = REQUIRED_KYC_SLOTS.map((slot) => {
      const key = `${slot.documentType}_${slot.side}`;
      const doc = docMap.get(key);

      if (!doc || doc.status === DriverDocumentStatus.PENDING_UPLOAD) {
        missingCount++;
        return {
          documentType: slot.documentType,
          side: slot.side,
          status: 'NOT_UPLOADED',
          isApproved: false,
          document: doc ? doc.toJSON() : null,
        };
      }

      if (doc.status === DriverDocumentStatus.APPROVED) {
        approvedCount++;
      } else if (doc.status === DriverDocumentStatus.REJECTED) {
        rejectedCount++;
      } else if (
        doc.status === DriverDocumentStatus.PENDING_REVIEW ||
        doc.status === DriverDocumentStatus.UPLOADED ||
        doc.status === DriverDocumentStatus.RE_UPLOADED
      ) {
        pendingCount++;
      }

      return {
        documentType: slot.documentType,
        side: slot.side,
        status: doc.status,
        isApproved: doc.isApproved(),
        document: doc.toJSON(),
      };
    });

    const isFullyCompliant = approvedCount === REQUIRED_KYC_SLOTS.length;

    return {
      driver: {
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.fullName,
        phone: driver.phone,
        email: driver.email,
        status: driver.status,
      },
      slots,
      compliance: {
        totalRequired: REQUIRED_KYC_SLOTS.length,
        approvedCount,
        pendingCount,
        rejectedCount,
        missingCount,
        isFullyCompliant,
      },
    };
  }

  /**
   * PATCH /api/v1/admin/drivers/:id/documents/:docType
   * Reviews a driver KYC document slot and triggers atomic state machine promotion.
   */
  public async reviewDriverDocument(
    driverId: string,
    documentType: DriverDocumentType,
    dto: ReviewDriverDocumentDto
  ): Promise<ReviewDriverDocumentResult> {
    // 1. Invariant 1: Driver Existence
    const driver = await this.repository.findById(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }

    // 2. Invariant 4: Side Topology Verification
    let side = dto.side;
    if (documentType === DriverDocumentType.PCC || documentType === DriverDocumentType.PAN) {
      if (side && side !== DriverDocumentSide.SINGLE) {
        throw new BadRequestError(`Document type ${documentType} only supports side SINGLE`);
      }
      side = DriverDocumentSide.SINGLE;
    } else {
      if (!side) {
        throw new BadRequestError(`Document side (FRONT or BACK) is required for ${documentType}`);
      }
      if (side === DriverDocumentSide.SINGLE) {
        throw new BadRequestError(`Document type ${documentType} requires side FRONT or BACK`);
      }
    }

    // 3. Invariant 2: Slot Existence & Upload Verification
    const existingDoc = await this.repository.findDocumentBySlot(driverId, documentType, side);
    if (!existingDoc) {
      throw new NotFoundError('DriverDocument', `${driverId}/${documentType}/${side}`);
    }

    if (existingDoc.status === DriverDocumentStatus.PENDING_UPLOAD || !existingDoc.objectKey) {
      throw new BadRequestError(`Document ${documentType} (${side}) has not been uploaded yet.`);
    }

    // 4. Invariant 3: Rejection Reason Integrity
    const reviewedAt = new Date();
    const newStatus = dto.status;
    let rejectionReason: string | null = null;

    if (newStatus === DriverDocumentStatus.REJECTED) {
      if (!dto.rejectionReason || dto.rejectionReason.trim().length < 3) {
        throw new BadRequestError(
          'Rejection reason is mandatory when rejecting a document (minimum 3 characters)'
        );
      }
      rejectionReason = dto.rejectionReason.trim();
    }

    // 5. Invariant 5: Compliance Evaluation & Automatic Activation
    const allDocs = await this.repository.findDocumentsByDriverId(driverId);

    let willAllSlotsBeApproved = false;
    if (newStatus === DriverDocumentStatus.APPROVED) {
      const approvedSlotKeys = new Set<string>();
      for (const d of allDocs) {
        if (d.documentType === documentType && d.side === side) {
          // Current slot being approved
          approvedSlotKeys.add(`${documentType}_${side}`);
        } else if (d.status === DriverDocumentStatus.APPROVED) {
          approvedSlotKeys.add(`${d.documentType}_${d.side}`);
        }
      }
      approvedSlotKeys.add(`${documentType}_${side}`);

      willAllSlotsBeApproved = REQUIRED_KYC_SLOTS.every((slot) =>
        approvedSlotKeys.has(`${slot.documentType}_${slot.side}`)
      );
    }

    // Driver can be promoted only if currently PENDING_ONBOARDING or PENDING_REVIEW
    const shouldPromoteDriver =
      willAllSlotsBeApproved &&
      (driver.status === DriverStatus.PENDING_ONBOARDING ||
        driver.status === DriverStatus.PENDING_REVIEW);

    // 6. Atomic Persistence
    const { document: updatedDoc, updatedDriverStatus } =
      await this.repository.reviewDocumentWithPromotion(
        driverId,
        documentType,
        side,
        newStatus,
        rejectionReason,
        reviewedAt,
        shouldPromoteDriver
      );

    logger.info(
      {
        driverId,
        documentType,
        side,
        status: newStatus,
        driverPromoted: shouldPromoteDriver,
        newDriverStatus: updatedDriverStatus ?? driver.status,
      },
      'Driver KYC document reviewed by admin'
    );

    if (newStatus === DriverDocumentStatus.REJECTED) {
      void this.notificationService.sendToDriver({
        driverId,
        title: 'Document Needs Correction',
        body: `Your ${documentType} document was rejected: ${rejectionReason ?? 'Please check the app and re-upload.'}`,
        data: {
          type: 'DOCUMENT_REJECTED',
          documentType,
          side: side ?? 'SINGLE',
          reason: rejectionReason ?? '',
        },
      });
    }

    if (shouldPromoteDriver) {
      void this.notificationService.sendToDriver({
        driverId,
        title: 'Account Approved! 🎉',
        body: 'Congratulations! All your KYC documents have been verified. Your account is now active.',
        data: {
          type: 'ACCOUNT_ACTIVATED',
          status: 'ACTIVE',
        },
      });
    }

    return {
      document: updatedDoc.toJSON(),
      driverStatus: updatedDriverStatus ?? driver.status,
      isFullyCompliant: willAllSlotsBeApproved,
      allSlotsApproved: willAllSlotsBeApproved,
    };
  }


  // ==============================================================================
  // Driver Onboarding Desk: KYC Inspection & Batch Review Handlers
  // ==============================================================================

  public async getOnboardingDocuments(
    driverId: string
  ): Promise<DriverOnboardingDocumentsResponseDto> {
    const found = await this.repository.findDriverWithAllDocuments(driverId);
    if (!found) {
      throw new NotFoundError('Driver', driverId);
    }

    const { driver, documents } = found;

    const documentItems: DriverDocumentItemDto[] = await Promise.all(
      documents.map(async (doc) => {
        const viewUrl = await this.safeGetDownloadUrl(doc.objectKey);
        return {
          id: doc.id,
          documentType: doc.documentType,
          side: doc.side,
          status: doc.status,
          originalFileName: doc.originalFileName,
          contentType: doc.contentType,
          sizeBytes: doc.sizeBytes,
          submittedAt: doc.submittedAt,
          reviewedAt: doc.reviewedAt,
          rejectionReason: doc.rejectionReason,
          viewUrl,
        };
      })
    );

    const docMap = new Map<string, AdminDriverDocumentEntity>();
    for (const doc of documents) {
      docMap.set(doc.documentType + '_' + doc.side, doc);
    }

    let approvedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;
    let missingCount = 0;

    // Onboarding desk verifies 6 identity KYC slots + bank/passbook (7 total).
    // Activation still gates on the 6 KYC slots only.
    const slots: AdminDriverKYCSlotDto[] = [];

    for (const slot of ONBOARDING_DOCUMENT_SLOTS) {
      if (slot.documentType === 'PASSBOOK') {
        const passbookMeta = found.bankDocument;
        const bankVerification = found.bankAccount?.verificationStatus ?? null;

        if (!passbookMeta || passbookMeta.status === DriverDocumentStatus.PENDING_UPLOAD) {
          missingCount++;
          slots.push({
            documentType: 'PASSBOOK',
            side: DriverDocumentSide.SINGLE,
            status: 'NOT_UPLOADED',
            isApproved: false,
            document: null,
          });
          continue;
        }

        // Bank details are approved only when passbook + bank account verification agree.
        // (Approve/reject via submit or PATCH /bank keeps both tables in sync.)
        const isBankApproved =
          passbookMeta.status === DriverDocumentStatus.APPROVED &&
          bankVerification === 'APPROVED';
        const isBankRejected =
          passbookMeta.status === DriverDocumentStatus.REJECTED ||
          bankVerification === 'REJECTED';

        if (isBankApproved) {
          approvedCount++;
        } else if (isBankRejected) {
          rejectedCount++;
        } else {
          pendingCount++;
        }

        slots.push({
          documentType: 'PASSBOOK',
          side: DriverDocumentSide.SINGLE,
          status: isBankApproved
            ? DriverDocumentStatus.APPROVED
            : isBankRejected
              ? DriverDocumentStatus.REJECTED
              : passbookMeta.status,
          isApproved: isBankApproved,
          // Passbook payload lives on `bankDocument` / `bankAccount` (not nested here).
          document: null,
        });
        continue;
      }

      const key = slot.documentType + '_' + slot.side;
      const doc = docMap.get(key);

      if (!doc || doc.status === DriverDocumentStatus.PENDING_UPLOAD) {
        missingCount++;
        slots.push({
          documentType: slot.documentType,
          side: slot.side,
          status: 'NOT_UPLOADED',
          isApproved: false,
          document: doc ? doc.toJSON() : null,
        });
        continue;
      }

      if (doc.status === DriverDocumentStatus.APPROVED) {
        approvedCount++;
      } else if (doc.status === DriverDocumentStatus.REJECTED) {
        rejectedCount++;
      } else if (
        doc.status === DriverDocumentStatus.PENDING_REVIEW ||
        doc.status === DriverDocumentStatus.UPLOADED ||
        doc.status === DriverDocumentStatus.RE_UPLOADED
      ) {
        pendingCount++;
      }

      slots.push({
        documentType: slot.documentType,
        side: slot.side,
        status: doc.status,
        isApproved: doc.isApproved(),
        document: doc.toJSON(),
      });
    }

    const isFullyCompliant = approvedCount === ONBOARDING_DOCUMENT_SLOTS.length;
    const compliance: AdminDriverKYCComplianceDto = {
      totalRequired: ONBOARDING_DOCUMENT_SLOTS.length,
      approvedCount,
      pendingCount,
      rejectedCount,
      missingCount,
      isFullyCompliant,
    };

    const driverItem: AdminOnboardingDriverDto = {
      id: driver.id,
      driverCode: driver.driverCode,
      fullName: driver.fullName,
      phone: driver.phone,
      email: driver.email,
      status: driver.status,
      zone: driver.zone,
      pincode: driver.pincode,
      locality: driver.locality,
      profileImageUrl: driver.profileImageUrl,
      createdAt: driver.createdAt,
      updatedAt: driver.updatedAt,
      kycSummary: {
        totalRequired: compliance.totalRequired,
        approvedCount: compliance.approvedCount,
        pendingCount: compliance.pendingCount,
        rejectedCount: compliance.rejectedCount,
        isFullyCompliant: compliance.isFullyCompliant,
      },
    };

    let bankDocument: DriverOnboardingDocumentsResponseDto['bankDocument'] = null;
    if (found.bankDocument) {
      const { objectKey, ...metadata } = found.bankDocument;
      bankDocument = {
        ...metadata,
        viewUrl: metadata.status === DriverDocumentStatus.PENDING_UPLOAD
          ? null
          : await this.safeGetDownloadUrl(objectKey),
      };
    }

    return {
      driver: driverItem,
      bankAccount: found.bankAccount ?? null,
      bankDocument,
      documents: documentItems,
      slots,
      compliance,
    };
  }

  public async reviewBankDocument(driverId: string, dto: ReviewBankDocumentDto): Promise<DriverOnboardingBankDocumentDto> {
    await this.repository.reviewBankDocument(driverId, dto);
    const inspection = await this.getOnboardingDocuments(driverId);
    if (!inspection.bankDocument) throw new NotFoundError('Bank document', driverId);
    logger.info({ audit: true, event: 'DRIVER_BANK_DOCUMENT_REVIEW', driverId, status: dto.status }, 'Driver bank document reviewed');
    if (dto.status === 'REJECTED') {
      void this.notificationService.sendToDriver({
        driverId,
        title: 'Bank Document Rejected',
        body: `Your bank passbook/document was rejected: ${dto.rejectionReason ?? 'Please check feedback and re-upload.'}`,
        data: {
          type: 'BANK_DOCUMENT_REJECTED',
          reason: dto.rejectionReason ?? '',
        },
      });
    }
    return inspection.bankDocument;
  }

  public async batchReviewOnboardingDocuments(
    driverId: string,
    dto: BatchReviewOnboardingDocumentsDto
  ): Promise<BatchReviewOnboardingResponseDto> {
    const autoActivate = dto.autoActivate ?? true;
    const reviews = dto.reviews ?? [];

    for (const r of reviews) {
      if (r.documentType === DriverDocumentType.PCC || r.documentType === DriverDocumentType.PAN) {
        if (r.side && r.side !== DriverDocumentSide.SINGLE) {
          throw new BadRequestError('Document type ' + r.documentType + ' only supports side SINGLE');
        }
      } else {
        if (r.side === DriverDocumentSide.SINGLE) {
          throw new BadRequestError('Document type ' + r.documentType + ' requires side FRONT or BACK');
        }
      }
    }

    const result = await this.repository.batchReviewDocumentsWithAutoActivation(
      driverId,
      reviews,
      autoActivate
    );

    if (dto.bankDocument) {
      await this.repository.reviewBankDocument(driverId, {
        status: dto.bankDocument.status,
        rejectionReason: dto.bankDocument.rejectionReason ?? null,
      });
      logger.info(
        {
          audit: true,
          event: 'DRIVER_BANK_DOCUMENT_REVIEW',
          driverId,
          status: dto.bankDocument.status,
        },
        'Driver bank document reviewed during onboarding batch submit'
      );
    }

    const onboarding = await this.getOnboardingDocuments(driverId);

    const message = result.activated
      ? 'All KYC documents verified successfully. Driver activated!'
      : reviews.length === 0 && dto.bankDocument
        ? 'Bank document review completed.'
        : result.rejectedSlotsCount > 0
          ? 'Batch review completed with ' + result.rejectedSlotsCount + ' document(s) marked for correction.'
          : 'Batch review completed with ' + result.approvedSlotsCount + ' document(s) approved.';

    logger.info(
      {
        audit: true,
        event: 'DRIVER_ONBOARDING_BATCH_REVIEW',
        driverId,
        reviewsCount: reviews.length,
        bankDocumentReviewed: Boolean(dto.bankDocument),
        approvedSlotsCount: result.approvedSlotsCount,
        rejectedSlotsCount: result.rejectedSlotsCount,
        activated: result.activated,
        isFullyCompliant: result.isFullyCompliant,
      },
      message
    );

    if (result.activated) {
      void this.notificationService.sendToDriver({
        driverId,
        title: 'Account Approved! 🎉',
        body: 'Congratulations! All your KYC documents have been verified. Your account is now active.',
        data: {
          type: 'ACCOUNT_ACTIVATED',
          status: 'ACTIVE',
        },
      });
    } else if (result.rejectedSlotsCount > 0) {
      void this.notificationService.sendToDriver({
        driverId,
        title: 'Documents Need Correction',
        body: `${result.rejectedSlotsCount} document(s) were marked for correction. Please review and re-upload in the app.`,
        data: {
          type: 'DOCUMENTS_REJECTED',
          rejectedSlotsCount: String(result.rejectedSlotsCount),
        },
      });
    }

    return {
      driver: onboarding.driver,
      activated: result.activated,
      reviewsAppliedCount: result.reviewsAppliedCount,
      approvedSlotsCount: result.approvedSlotsCount,
      rejectedSlotsCount: result.rejectedSlotsCount,
      compliance: onboarding.compliance,
      bankAccount: onboarding.bankAccount,
      bankDocument: onboarding.bankDocument,
      message,
    };
  }

  // ==============================================================================
  // ADM-009: Driver Account Suspension & Status Transition Desk
  // ==============================================================================

  /**
   * PATCH /api/v1/admin/drivers/:id/status
   * Transitions a driver's lifecycle status with safety invariants and session revocation.
   */
  public async updateDriverStatus(
    driverId: string,
    dto: UpdateDriverStatusDto
  ): Promise<UpdateDriverStatusResult> {
    // 1. Invariant 1: Driver Existence Check (404)
    const driver = await this.repository.findById(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }

    // 2. Invariant 2: Idempotency Guard (400)
    if (driver.status === dto.status) {
      throw new BadRequestError(`Driver is already in ${dto.status} status.`);
    }

    // 3. Invariant 5: Regressive / Illegal Transition Invalidation (400)
    if (dto.status === DriverStatus.PENDING_ONBOARDING) {
      throw new BadRequestError('Transition to PENDING_ONBOARDING is not permitted.');
    }
    if (dto.status === DriverStatus.PENDING_REVIEW) {
      throw new BadRequestError(
        `Transition from ${driver.status} to PENDING_REVIEW is not permitted via status desk.`
      );
    }

    // 4. Invariant 3: Suspension Safety & Session Invalidation (400)
    if (dto.status === DriverStatus.SUSPENDED) {
      if (!dto.reason || dto.reason.trim().length < 10) {
        throw new BadRequestError(
          'Reason is mandatory and must be at least 10 characters when suspending a driver'
        );
      }

      const activeTripsCount = await this.repository.findActiveTripsCountByDriverId(driverId);
      if (activeTripsCount > 0) {
        throw new BadRequestError('Cannot suspend driver with active ongoing trip in progress');
      }
    }

    // 5. Invariant 4: Activation KYC Compliance (400)
    if (dto.status === DriverStatus.ACTIVE) {
      const documents = await this.repository.findDocumentsByDriverId(driverId);
      const approvedSlots = new Set<string>();
      for (const doc of documents) {
        if (doc.status === DriverDocumentStatus.APPROVED) {
          approvedSlots.add(`${doc.documentType}_${doc.side}`);
        }
      }

      const isFullyCompliant = REQUIRED_KYC_SLOTS.every((slot) =>
        approvedSlots.has(`${slot.documentType}_${slot.side}`)
      );

      if (!isFullyCompliant) {
        throw new BadRequestError(
          'Cannot activate driver: KYC compliance incomplete. All 6 mandatory document slots must be APPROVED.'
        );
      }
    }

    // 6. Relational ACID & Atomic Persistence
    const result = await this.repository.updateDriverStatusWithAudit({
      driverId,
      targetStatus: dto.status,
      reason: dto.reason?.trim() ?? null,
    });

    // 7. Structured Audit Logging
    logger.info(
      {
        audit: true,
        event: 'DRIVER_STATUS_TRANSITION',
        driverId,
        driverCode: driver.driverCode,
        previousStatus: driver.status,
        newStatus: dto.status,
        reason: dto.reason?.trim() ?? null,
        revokedSessionsCount: result.revokedSessionsCount,
      },
      'Driver account status transitioned by administrator'
    );

    if (dto.status === DriverStatus.ACTIVE) {
      void this.notificationService.sendToDriver({
        driverId,
        title: 'Account Activated! 🎉',
        body: 'Your driver account has been activated. You are now eligible to receive trip assignments.',
        data: {
          type: 'ACCOUNT_ACTIVATED',
          status: 'ACTIVE',
        },
      });
    } else if (dto.status === DriverStatus.SUSPENDED) {
      void this.notificationService.sendToDriver({
        driverId,
        title: 'Account Suspended',
        body: `Your driver account has been suspended: ${dto.reason ?? 'Please contact admin support.'}`,
        data: {
          type: 'ACCOUNT_SUSPENDED',
          status: 'SUSPENDED',
          reason: dto.reason ?? '',
        },
      });
    }

    return {
      driver: result.driver.toJSON(),
      previousStatus: result.previousStatus,
      newStatus: result.newStatus,
      revokedSessionsCount: result.revokedSessionsCount,
      reason: result.reason ?? null,
      updatedAt: result.updatedAt,
    };
  }

  // ==============================================================================
  // ADM-010: Driver Account Suspension with Trip Reassignment Alert
  // ==============================================================================

  /**
   * POST /api/v1/admin/drivers/:id/suspend
   * Suspends a driver with ongoing trip immunity, upcoming trip reassignment alerting, and session revocation.
   */
  public async suspendDriver(
    driverId: string,
    dto: SuspendDriverDto
  ): Promise<SuspendDriverResponseDto> {
    // 1. Invariant 1: Driver Existence Guard (404)
    const driver = await this.repository.findById(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }

    // 2. Invariant 2: Idempotency Guard (400)
    if (driver.status === DriverStatus.SUSPENDED) {
      throw new BadRequestError('Driver is already suspended.');
    }

    // 3. Invariant 3: Ongoing Trip Immunity Guard (400)
    const ongoingTripsCount = await this.repository.findOngoingTripsCountByDriverId(driverId);
    if (ongoingTripsCount > 0) {
      throw new BadRequestError('Cannot suspend driver with active ongoing trip in progress');
    }

    // 4 & 5. Atomic persistence: Query upcoming assigned trips, revoke refresh tokens, update status
    const result = await this.repository.suspendDriverWithTripImpact({
      driverId,
      reason: dto.reason,
    });

    const impactedTripsCount = result.impactedUpcomingTrips.length;
    const reassignmentRequired = impactedTripsCount > 0;

    // Structured Reassignment Alert Log
    if (reassignmentRequired) {
      logger.warn(
        {
          audit: true,
          event: 'TRIP_REASSIGNMENT_ALERT',
          severity: 'HIGH',
          driverId,
          driverCode: driver.driverCode,
          impactedTripsCount,
          tripCodes: result.impactedUpcomingTrips.map((t) => t.tripCode),
        },
        'Driver suspended with upcoming assigned trips. Reassignment required immediately.'
      );
    }

    logger.info(
      {
        audit: true,
        event: 'DRIVER_SUSPENDED',
        driverId,
        driverCode: driver.driverCode,
        previousStatus: result.previousStatus,
        newStatus: result.newStatus,
        reason: result.reason,
        revokedSessionsCount: result.revokedSessionsCount,
        impactedTripsCount,
      },
      'Driver account suspended by administrator'
    );

    void this.notificationService.sendToDriver({
      driverId,
      title: 'Account Suspended',
      body: `Your driver account has been suspended: ${dto.reason}. Contact support if you need assistance.`,
      data: {
        type: 'ACCOUNT_SUSPENDED',
        status: 'SUSPENDED',
        reason: dto.reason,
      },
    });

    return {
      driver: result.driver.toJSON(),
      previousStatus: result.previousStatus,
      newStatus: result.newStatus,
      reason: result.reason,
      revokedSessionsCount: result.revokedSessionsCount,
      impactedTripsCount,
      reassignmentRequired,
      impactedUpcomingTrips: result.impactedUpcomingTrips,
      suspendedAt: result.suspendedAt,
    };
  }

  // ==============================================================================
  // ADM-010: 1-Click Driver Activation
  // ==============================================================================

  /**
   * POST /api/v1/admin/drivers/:id/activate
   * 1-Click activation of compliant driver with complete KYC verification.
   */
  public async activateDriver(driverId: string): Promise<ActivateDriverResponseDto> {
    // 1. Invariant 1: Driver Existence Guard (404)
    const driver = await this.repository.findById(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }

    // 2. Invariant 2: Idempotency Guard (400)
    if (driver.status === DriverStatus.ACTIVE) {
      throw new BadRequestError('Driver is already active.');
    }

    // 3. Invariant 6: 1-Click Activation KYC Compliance Guard (400)
    const documents = await this.repository.findDocumentsByDriverId(driverId);
    const approvedSlots = new Set<string>();
    for (const doc of documents) {
      if (doc.status === DriverDocumentStatus.APPROVED) {
        approvedSlots.add(`${doc.documentType}_${doc.side}`);
      }
    }

    const isFullyCompliant = REQUIRED_KYC_SLOTS.every((slot) =>
      approvedSlots.has(`${slot.documentType}_${slot.side}`)
    );

    if (!isFullyCompliant) {
      throw new BadRequestError(
        'Cannot activate driver: KYC compliance incomplete. All 6 mandatory document slots must be APPROVED.'
      );
    }

    // 4. Persistence
    const result = await this.repository.activateDriver(driverId);

    logger.info(
      {
        audit: true,
        event: 'DRIVER_ACTIVATED',
        driverId,
        driverCode: driver.driverCode,
        previousStatus: result.previousStatus,
        newStatus: DriverStatus.ACTIVE,
      },
      'Driver account activated by administrator'
    );

    void this.notificationService.sendToDriver({
      driverId,
      title: 'Account Activated! 🎉',
      body: 'Your driver account is active. You can now go online to receive trips.',
      data: {
        type: 'ACCOUNT_ACTIVATED',
        status: 'ACTIVE',
      },
    });

    return {
      driver: result.driver.toJSON(),
      previousStatus: result.previousStatus,
      newStatus: DriverStatus.ACTIVE,
      activatedAt: result.activatedAt,
      kycSummary: {
        totalRequired: REQUIRED_KYC_SLOTS.length,
        approvedCount: approvedSlots.size,
        isFullyCompliant: true,
      },
    };
  }

  /**
   * POST /api/v1/admin/drivers/:id/reactivate
   * Restores a suspended, KYC-compliant driver to active status.
   */
  public async reactivateDriver(driverId: string): Promise<ActivateDriverResponseDto> {
    const driver = await this.repository.findById(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }

    if (driver.status !== DriverStatus.SUSPENDED) {
      throw new BadRequestError('Only suspended drivers can be reactivated.');
    }

    return this.activateDriver(driverId);
  }

  // ==============================================================================
  // ADM-010: Driver Profile & Fleet Audit Inspector
  // ==============================================================================

  /**
   * GET /api/v1/admin/drivers/:id
   * Inspects driver profile, KYC compliance, ongoing trip, and fleet dispatch readiness.
   */
   public async getDriverProfile(driverId: string): Promise<AdminDriverProfileDetailDto> {
    const driver = await this.repository.findById(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }

    const [kycOverview, ongoingTrip, upcomingAssignedTrips, totalCompletedTripsCount, availability] =
      await Promise.all([
        this.getDriverDocuments(driverId),
        this.repository.findOngoingTripByDriverId(driverId),
        this.repository.findUpcomingAssignedTripsByDriverId(driverId),
        this.repository.countCompletedTripsByDriverId(driverId),
        this.repository.getDriverAvailability(driverId).catch(() => ({
          driverId,
          unavailableDates: [],
          tripAssignedDates: [],
        })),
      ]);

    const isAvailableForDispatch =
      driver.status === DriverStatus.ACTIVE &&
      ongoingTrip === null;

    return {
      driver: {
        ...driver.toJSON(),
        unavailableDates: availability.unavailableDates,
        tripAssignedDates: availability.tripAssignedDates,
      },
      kyc: {
        summary: kycOverview.compliance,
        slots: kycOverview.slots,
      },
      ongoingTrip,
      upcomingAssignedTrips,
      fleetReadiness: {
        isAvailableForDispatch,
        activeOngoingTripsCount: ongoingTrip ? 1 : 0,
        upcomingAssignedTripsCount: upcomingAssignedTrips.length,
        totalCompletedTripsCount,
        kycCompliant: kycOverview.compliance.isFullyCompliant,
      },
      unavailableDates: availability.unavailableDates,
      tripAssignedDates: availability.tripAssignedDates,
    };
  }

  public async getDriverAvailability(driverId: string): Promise<AdminDriverAvailabilityDto> {
    return this.repository.getDriverAvailability(driverId);
  }

  // ==============================================================================
  // ADM-011: Driver Directory Search, Multi-Filter & Pagination Desk
  // ==============================================================================

  /**
   * GET /api/v1/admin/drivers
   * Retrieves paginated driver directory matching search, filter, and sort criteria.
   */
  public async getOnboardingDirectory(
    query: OnboardingDirectoryQueryDto
  ): Promise<DriverOnboardingDirectoryResponseDto> {
    const directory = await this.getDriversDirectory({
      page: query.page,
      limit: query.limit,
      status: query.status,
      search: query.search,
      zone: query.zone,
      // Never list ACTIVE / SUSPENDED on the onboarding desk.
      onboardingQueue: true,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    });
    const drivers = directory.drivers.map(
      ({
        vehicleType: _vehicleType,
        vehicleNumber: _vehicleNumber,
        vehicleModel: _vehicleModel,
        documents: _documents,
        fleetStats: _fleetStats,
        ...driver
      }) => driver
    );
    return {
      drivers,
      pagination: directory.pagination,
      summary: directory.summary,
    };
  }

  public async getDriversDirectory(
    query: DriverDirectoryQueryDto
  ): Promise<DriverDirectoryResponseDto> {
    const { drivers, total, summary } = await this.repository.findDriversDirectory(query);

    const totalPages = total === 0 ? 0 : Math.ceil(total / query.limit);
    const hasNextPage = query.page < totalPages;
    const hasPrevPage = query.page > 1 && totalPages > 0;

    logger.info(
      {
        page: query.page,
        limit: query.limit,
        totalDriversFound: total,
        returnedCount: drivers.length,
        statusFilter: query.status ?? 'ALL',
        hasSearch: Boolean(query.search),
      },
      'Admin driver directory query executed successfully'
    );

    return {
      drivers,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages,
        hasNextPage,
        hasPrevPage,
      },
      summary,
    };
  }

  // ==============================================================================
  // ADM-034 (US-077): Driver Wallet Settlement & Payout Dispersal Desk
  // ==============================================================================

  /**
   * POST /api/v1/admin/drivers/payouts/settle
   * Disperses and settles pending driver trip earnings into an immutable payout batch.
   * Enforces all 6 domain invariants: idempotency, driver existence, pending trip discovery,
   * penny conservation, atomic persistence, and DTO transformation.
   */
  public async settleDriverPayouts(
    adminId: string,
    dto: SettleDriverPayoutsDto
  ): Promise<DriverPayoutBatchResponseDto> {
    const trimmedKey = dto.idempotencyKey.trim();

    // 1. Invariant 1: Idempotency check
    const existingBatch = await this.repository.findPayoutBatchByIdempotencyKey(trimmedKey);
    if (existingBatch) {
      logger.info(
        {
          audit: true,
          event: 'DRIVER_PAYOUT_BATCH_IDEMPOTENT_HIT',
          batchId: existingBatch.id,
          batchNumber: existingBatch.batchNumber,
          idempotencyKey: trimmedKey,
          adminId,
        },
        'Idempotent driver payout batch settlement request served'
      );
      return this.mapBatchToResponseDto(existingBatch);
    }

    // 2. Invariant 2: Driver Existence Check
    if (dto.driverIds && dto.driverIds.length > 0) {
      const existingDriverIds = await this.repository.verifyDriversExist(dto.driverIds);
      const existingSet = new Set(existingDriverIds);
      const missingId = dto.driverIds.find((id) => !existingSet.has(id));
      if (missingId) {
        throw new NotFoundError('Driver', missingId);
      }
    }

    // 3. Invariant 3: Pending Credited Trips Discovery
    const pendingTrips = await this.repository.findPendingCreditedTrips(
      dto.driverIds && dto.driverIds.length > 0 ? dto.driverIds : undefined
    );

    if (pendingTrips.length === 0) {
      throw new BadRequestError('No pending driver earnings available for settlement');
    }

    // 4. Invariant 4: Penny Conservation
    const driverTripMap = new Map<
      string,
      {
        driverId: string;
        tripIds: string[];
        totalAmount: Prisma.Decimal;
      }
    >();

    for (const trip of pendingTrips) {
      const tripAmount = new Prisma.Decimal(trip.walletCreditAmount.toString());
      const entry = driverTripMap.get(trip.driverId) ?? {
        driverId: trip.driverId,
        tripIds: [],
        totalAmount: new Prisma.Decimal(0),
      };
      entry.tripIds.push(trip.id);
      entry.totalAmount = entry.totalAmount.plus(tripAmount);
      driverTripMap.set(trip.driverId, entry);
    }

    let batchTotal = new Prisma.Decimal(0);
    const items: Array<{
      driverId: string;
      amount: number;
      tripsCount: number;
    }> = [];

    for (const entry of driverTripMap.values()) {
      batchTotal = batchTotal.plus(entry.totalAmount);
      items.push({
        driverId: entry.driverId,
        amount: entry.totalAmount.toNumber(),
        tripsCount: entry.tripIds.length,
      });
    }

    const sumOfDriverAmounts = items.reduce(
      (sum, item) => sum.plus(item.amount.toString()), new Prisma.Decimal(0)
    );
    if (!sumOfDriverAmounts.equals(batchTotal)) {
      throw new BadRequestError('Driver totals do not sum to batch total');
    }
    const totalAmount = batchTotal.toNumber();
    const allTripIds = pendingTrips.map((t) => t.id);

    // 5. Invariant 5: Unique batch number & atomic persistence
    const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const batchNumber = `PO-${dateStr}-${randomSuffix}`;

    const createdBatch = await this.repository.createPayoutBatch({
      batchNumber,
      settledByAdminId: adminId,
      idempotencyKey: trimmedKey,
      notes: dto.notes?.trim() || null,
      totalAmount,
      tripsCount: allTripIds.length,
      driversCount: items.length,
      tripIds: allTripIds,
      items,
    });

    logger.info(
      {
        audit: true,
        event: 'DRIVER_PAYOUT_BATCH_SETTLED',
        batchId: createdBatch.id,
        batchNumber: createdBatch.batchNumber,
        adminId,
        totalAmount,
        tripsCount: allTripIds.length,
        driversCount: items.length,
        idempotencyKey: trimmedKey,
      },
      'Driver wallet payout batch settled successfully'
    );

    // 6. Invariant 6: DTO Transformation
    return this.mapBatchToResponseDto(createdBatch);
  }

  private mapBatchToResponseDto(
    batch: DriverPayoutBatchWithRelations
  ): DriverPayoutBatchResponseDto {
    return {
      id: batch.id,
      batchNumber: batch.batchNumber,
      settledByAdminId: batch.settledByAdminId,
      totalAmount: Number(batch.totalAmount),
      tripsCount: batch.tripsCount,
      driversCount: batch.driversCount,
      idempotencyKey: batch.idempotencyKey,
      notes: batch.notes,
      settledAt: batch.settledAt,
      createdAt: batch.createdAt,
      updatedAt: batch.updatedAt,
      items: (batch.items || []).map((item) => ({
        id: item.id,
        payoutBatchId: item.payoutBatchId,
        driverId: item.driverId,
        driverCode: item.driver?.driverCode,
        driverName: item.driver?.fullName,
        amount: Number(item.amount),
        tripsCount: item.tripsCount,
        createdAt: item.createdAt,
      })),
      trips: batch.trips?.map((t) => ({
        id: t.id,
        code: t.code,
        walletCreditAmount: Number(t.walletCreditAmount ?? 0),
        driverId: t.driverId,
      })),
    };
  }

  // ==============================================================================
  // Driver Bank Verification Desk (independent of DriverStatus / KYC activation)
  // ==============================================================================

  public async getDriverBankDetails(driverId: string): Promise<AdminDriverBankDetailsDto> {
    const driver = await this.repository.findById(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }

    const bank = await this.repository.findBankAccountByDriverId(driverId);
    if (!bank?.accountHolderName || !bank.accountNumber || !bank.ifscCode) {
      throw new NotFoundError('Bank details', driverId);
    }

    return this.toAdminBankDetailsDto(driver, bank);
  }

  public async reviewDriverBank(
    driverId: string,
    dto: ReviewDriverBankDto
  ): Promise<AdminDriverBankDetailsDto> {
    const driver = await this.repository.findById(driverId);
    if (!driver) {
      throw new NotFoundError('Driver', driverId);
    }

    const existing = await this.repository.findBankAccountByDriverId(driverId);
    if (!existing?.accountHolderName || !existing.accountNumber || !existing.ifscCode) {
      throw new NotFoundError('Bank details', driverId);
    }

    const reviewedAt = new Date();
    let persistence: {
      verificationStatus: ReviewDriverBankDto['status'];
      rejectedFields: AdminDriverBankRejectedField[];
      rejectionReason: string | null;
      fieldRejectionReasons: AdminDriverBankFieldRejectionReasons | null;
      reviewedAt: Date | null;
    };

    if (dto.status === 'APPROVED') {
      persistence = {
        verificationStatus: 'APPROVED',
        rejectedFields: [],
        rejectionReason: null,
        fieldRejectionReasons: null,
        reviewedAt,
      };
    } else if (dto.status === 'UNDER_REVIEW') {
      persistence = {
        verificationStatus: 'UNDER_REVIEW',
        rejectedFields: [],
        rejectionReason: null,
        fieldRejectionReasons: null,
        reviewedAt,
      };
    } else {
      const rejectedFields = [...(dto.rejectedFields ?? [])] as AdminDriverBankRejectedField[];
      const fieldRejectionReasons = this.buildFieldRejectionReasons(
        rejectedFields,
        dto.fieldRejectionReasons ?? null,
        dto.rejectionReason ?? null
      );
      const rejectionReason =
        dto.rejectionReason?.trim() ||
        rejectedFields.map((field) => `${field}: ${fieldRejectionReasons[field]}`).join('; ');

      persistence = {
        verificationStatus: 'REJECTED',
        rejectedFields,
        rejectionReason,
        fieldRejectionReasons,
        reviewedAt,
      };
    }

    const updated = await this.repository.updateBankVerification(driverId, persistence);

    // Keep passbook document status aligned with bank verification desk decisions.
    if (dto.status === 'APPROVED' || dto.status === 'REJECTED') {
      try {
        await this.repository.reviewBankDocument(
          driverId,
          {
            status:
              dto.status === 'APPROVED'
                ? DriverDocumentStatus.APPROVED
                : DriverDocumentStatus.REJECTED,
            rejectionReason:
              dto.status === 'REJECTED'
                ? dto.rejectionReason?.trim() ||
                  (dto.rejectedFields?.includes('PASSBOOK')
                    ? dto.fieldRejectionReasons?.PASSBOOK ??
                      'Passbook rejected during bank review'
                    : 'Bank details rejected')
                : null,
          },
          { syncBankAccount: false }
        );
      } catch (error) {
        // Passbook may be missing; bank account verification still stands.
        if (!(error instanceof NotFoundError)) {
          throw error;
        }
      }
    }

    logger.info(
      {
        audit: true,
        event: 'DRIVER_BANK_VERIFICATION_REVIEWED',
        driverId,
        driverCode: driver.driverCode,
        verificationStatus: updated.verificationStatus,
        rejectedFields: updated.rejectedFields,
      },
      'Driver bank details verification reviewed by administrator'
    );

    if (updated.verificationStatus === 'REJECTED') {
      void this.notificationService.sendToDriver({
        driverId,
        title: 'Bank Account Rejected',
        body: `Your bank account verification was rejected: ${updated.rejectionReason ?? 'Please update your bank details.'}`,
        data: {
          type: 'BANK_REJECTED',
          reason: updated.rejectionReason ?? '',
          rejectedFields: (updated.rejectedFields ?? []).join(','),
        },
      });
    }

    return this.toAdminBankDetailsDto(driver, updated);
  }

  private buildFieldRejectionReasons(
    rejectedFields: AdminDriverBankRejectedField[],
    fieldReasons: AdminDriverBankFieldRejectionReasons | null,
    overallReason: string | null
  ): AdminDriverBankFieldRejectionReasons {
    const overall = overallReason?.trim() || null;
    const result: AdminDriverBankFieldRejectionReasons = {};
    for (const field of rejectedFields) {
      const specific = fieldReasons?.[field]?.trim();
      result[field] = specific && specific.length >= 3 ? specific : (overall as string);
    }
    return result;
  }

  private async toAdminBankDetailsDto(
    driver: AdminDriverEntity,
    bank: AdminDriverBankAccountRecord
  ): Promise<AdminDriverBankDetailsDto> {
    const documents = await this.repository.findDocumentsByDriverId(driver.id);
    const passbook = documents.find(
      (document) =>
        String(document.documentType) === 'PASSBOOK' &&
        document.side === DriverDocumentSide.SINGLE &&
        document.status !== DriverDocumentStatus.PENDING_UPLOAD
    );
    const passbookImageUrl = passbook?.objectKey
      ? await this.safeGetDownloadUrl(passbook.objectKey)
      : null;

    const isRejected = bank.verificationStatus === 'REJECTED';
    return {
      driverId: driver.id,
      driverCode: driver.driverCode,
      fullName: driver.fullName,
      accountHolderName: bank.accountHolderName!,
      accountNumber: bank.accountNumber!,
      ifscCode: bank.ifscCode!,
      passbookImageUrl,
      passbookDocumentStatus: passbook?.status ?? null,
      verificationStatus: bank.verificationStatus,
      rejectedFields: isRejected ? bank.rejectedFields : [],
      rejectionReason: isRejected ? bank.rejectionReason : null,
      fieldRejectionReasons: isRejected ? bank.fieldRejectionReasons : null,
      reviewedAt: bank.reviewedAt ? bank.reviewedAt.toISOString() : null,
      updatedAt: bank.updatedAt.toISOString(),
    };
  }
}

