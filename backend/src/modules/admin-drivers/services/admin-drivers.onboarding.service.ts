import {
  AdminDriverDocumentEntity,
  AdminDriverKYCComplianceDto,
  AdminDriverKYCSlotDto,
  AdminOnboardingDriverDto,
  BatchReviewOnboardingDocumentsDto,
  BatchReviewOnboardingResponseDto,
  DriverDocumentItemDto,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverOnboardingBankDocumentDto,
  DriverOnboardingDocumentsResponseDto,
  IAdminDriversRepository,
  ONBOARDING_DOCUMENT_SLOTS,
  ReviewBankDocumentDto,
} from '../types/admin-drivers.types.js';
import { BadRequestError, NotFoundError } from '@/shared/errors/app.error.js';
import { logger } from '@/shared/utils/logger.util.js';
import { INotificationService } from '@/modules/notifications/index.js';

export interface OnboardingServiceHost {
  readonly repository: IAdminDriversRepository;
  readonly notificationService: INotificationService;
  safeGetDownloadUrl(objectKey: string | null): Promise<string | null>;
  getOnboardingDocuments(driverId: string): Promise<DriverOnboardingDocumentsResponseDto>;
}

// fetch onboarding documents with presigned view URLs and slot compliance
export async function fetchOnboardingDocuments(
  host: OnboardingServiceHost,
  driverId: string
): Promise<DriverOnboardingDocumentsResponseDto> {
  const found = await host.repository.findDriverWithAllDocuments(driverId);
  if (!found) {
    throw new NotFoundError('Driver', driverId);
  }

  const { driver, documents } = found;

  const documentItems: DriverDocumentItemDto[] = await Promise.all(
    documents.map(async (doc) => {
      const viewUrl = await host.safeGetDownloadUrl(doc.objectKey);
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

      const isBankApproved =
        passbookMeta.status === DriverDocumentStatus.APPROVED && bankVerification === 'APPROVED';
      const isBankRejected =
        passbookMeta.status === DriverDocumentStatus.REJECTED || bankVerification === 'REJECTED';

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
    regionId: driver.regionId,
    preferredZones: found.preferredZones ?? [],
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
      viewUrl:
        metadata.status === DriverDocumentStatus.PENDING_UPLOAD
          ? null
          : await host.safeGetDownloadUrl(objectKey),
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

// review bank passbook document
export async function executeBankDocumentReview(
  host: OnboardingServiceHost,
  driverId: string,
  dto: ReviewBankDocumentDto
): Promise<DriverOnboardingBankDocumentDto> {
  await host.repository.reviewBankDocument(driverId, dto);
  const inspection = await host.getOnboardingDocuments(driverId);
  if (!inspection.bankDocument) throw new NotFoundError('Bank document', driverId);
  logger.info(
    { audit: true, event: 'DRIVER_BANK_DOCUMENT_REVIEW', driverId, status: dto.status },
    'Driver bank document reviewed'
  );
  if (dto.status === 'REJECTED') {
    void host.notificationService.sendToDriver({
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

// batch review onboarding documents and optional passbook with auto-activation
export async function executeBatchOnboardingReview(
  host: OnboardingServiceHost,
  driverId: string,
  dto: BatchReviewOnboardingDocumentsDto
): Promise<BatchReviewOnboardingResponseDto> {
  const autoActivate = dto.autoActivate ?? true;
  const reviews = dto.reviews ?? [];

  for (const r of reviews) {
    if (r.documentType === DriverDocumentType.PCC || r.documentType === DriverDocumentType.PAN) {
      if (r.side && r.side !== DriverDocumentSide.SINGLE) {
        throw new BadRequestError(
          'Document type ' + r.documentType + ' only supports side SINGLE'
        );
      }
    } else if (r.side === DriverDocumentSide.SINGLE) {
      throw new BadRequestError(
        'Document type ' + r.documentType + ' requires side FRONT or BACK'
      );
    }
  }

  const result = await host.repository.batchReviewDocumentsWithAutoActivation(
    driverId,
    reviews,
    autoActivate
  );

  if (dto.bankDocument) {
    await host.repository.reviewBankDocument(driverId, {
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

  const onboarding = await host.getOnboardingDocuments(driverId);

  const message = result.activated
    ? 'All KYC documents verified successfully. Driver activated!'
    : reviews.length === 0 && dto.bankDocument
      ? 'Bank document review completed.'
      : result.rejectedSlotsCount > 0
        ? 'Batch review completed with ' +
          result.rejectedSlotsCount +
          ' document(s) marked for correction.'
        : 'Batch review completed with ' +
          result.approvedSlotsCount +
          ' document(s) approved.';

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
    void host.notificationService.sendToDriver({
      driverId,
      title: 'Account Approved! 🎉',
      body: 'Congratulations! All your KYC documents have been verified. Your account is now active.',
      data: {
        type: 'ACCOUNT_ACTIVATED',
        status: 'ACTIVE',
      },
    });
  } else if (result.rejectedSlotsCount > 0) {
    void host.notificationService.sendToDriver({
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
