import { DriverVerificationStage, Prisma, PrismaClient } from '@prisma/client';
import { resolveVerificationStage } from '../policies/admin-drivers.verification-stage.policy';
import {
  AdminDriverBankAccountRecord,
  BatchReviewOnboardingSlotDto,
  BatchReviewPersistenceResult,
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverOnboardingInspectionRecord,
  DriverStatus,
  REQUIRED_KYC_SLOTS,
  ReviewBankDocumentDto,
} from '../types/admin-drivers.types';
import { BadRequestError, ConflictError, NotFoundError } from '@shared/errors/app.error';
import { KYC_DOCUMENT_TYPES } from '../types/admin-drivers.constants.types';
import {
  normalizeFieldRejectionReasons,
  normalizeRejectedFields,
} from '@shared/driver-bank/index';
import {
  driverPreferredZonesInclude,
  driverUserInclude,
  mapDriverPreferredZones,
  mapToDriverDocumentEntity,
  mapToDriverEntity,
} from './admin-drivers.repository.mapper';

// onboarding inspection and batch document review repository helpers
export class AdminDriversOnboardingRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db(): any {
    return this.prisma as any;
  }

  public async findDriverWithAllDocuments(
    driverId: string
  ): Promise<DriverOnboardingInspectionRecord | null> {
    const record = await this.db.driver.findUnique({
      where: { id: driverId },
      include: {
        ...driverUserInclude,
        ...driverPreferredZonesInclude,
        bankAccount: {
          select: {
            accountHolderName: true,
            accountNumber: true,
            ifscCode: true,
            bankName: true,
            verificationStatus: true,
            rejectedFields: true,
            rejectionReason: true,
            fieldRejectionReasons: true,
            reviewedAt: true,
          },
        },
        documents: {
          orderBy: [{ documentType: 'asc' }, { side: 'asc' }],
        },
      },
    });

    if (!record) return null;

    const driver = mapToDriverEntity(record);
    const documents = (record.documents || [])
      .filter((doc: any) => (KYC_DOCUMENT_TYPES as readonly string[]).includes(doc.documentType))
      .map((doc: any) => mapToDriverDocumentEntity(doc));
    const passbook = record.documents?.find(
      (doc: any) => doc.documentType === 'PASSBOOK' && doc.side === 'SINGLE'
    );
    const bank = record.bankAccount;
    const isRejected = bank?.verificationStatus === 'REJECTED';

    return {
      driver,
      preferredZones: mapDriverPreferredZones(record),
      documents,
      bankAccount: bank
        ? {
            accountHolderName: bank.accountHolderName ?? null,
            accountNumber: bank.accountNumber ?? null,
            ifscCode: bank.ifscCode ?? null,
            bankName: bank.bankName ?? null,
            verificationStatus: bank.verificationStatus ?? null,
            rejectedFields: isRejected
              ? (normalizeRejectedFields(
                  bank.rejectedFields
                ) as AdminDriverBankAccountRecord['rejectedFields'])
              : [],
            rejectionReason: isRejected ? bank.rejectionReason ?? null : null,
            fieldRejectionReasons: isRejected
              ? (normalizeFieldRejectionReasons(
                  bank.fieldRejectionReasons
                ) as AdminDriverBankAccountRecord['fieldRejectionReasons'])
              : null,
            reviewedAt: bank.reviewedAt ? bank.reviewedAt.toISOString() : null,
          }
        : null,
      bankDocument: passbook
        ? {
            id: passbook.id,
            documentType: 'PASSBOOK',
            side: DriverDocumentSide.SINGLE,
            objectKey: passbook.objectKey,
            status: passbook.status,
            originalFileName: passbook.originalFileName,
            contentType: passbook.contentType,
            sizeBytes: passbook.sizeBytes,
            submittedAt: passbook.submittedAt,
            reviewedAt: passbook.reviewedAt,
            rejectionReason: passbook.rejectionReason,
          }
        : null,
    };
  }

  public async reviewBankDocument(
    driverId: string,
    dto: ReviewBankDocumentDto,
    options: { syncBankAccount?: boolean } = { syncBankAccount: true }
  ): Promise<void> {
    const syncBankAccount = options.syncBankAccount !== false;
    await this.prisma.$transaction(async (tx) => {
      const driver = await tx.driver.findUnique({ where: { id: driverId }, select: { id: true } });
      if (!driver) throw new NotFoundError('Driver', driverId);
      const document = await tx.driverDocument.findUnique({
        where: {
          driverId_documentType_side: { driverId, documentType: 'PASSBOOK', side: 'SINGLE' },
        },
      });
      if (!document) throw new NotFoundError('Bank document', driverId);
      if (!document.objectKey || document.status === 'PENDING_UPLOAD') {
        throw new BadRequestError('Bank document must be uploaded before review');
      }
      const reviewedAt = new Date();
      const updated = await tx.driverDocument.updateMany({
        where: { id: document.id, objectKey: document.objectKey, updatedAt: document.updatedAt },
        data: {
          status: dto.status,
          rejectionReason:
            dto.status === DriverDocumentStatus.REJECTED ? dto.rejectionReason!.trim() : null,
          reviewedAt,
        },
      });
      if (updated.count !== 1) {
        throw new ConflictError('Bank document changed during review. Refresh and try again.');
      }

      if (!syncBankAccount) return;

      const bank = await tx.driverBankAccount.findUnique({ where: { driverId } });
      if (bank) {
        await tx.driverBankAccount.update({
          where: { driverId },
          data: {
            verificationStatus:
              dto.status === DriverDocumentStatus.APPROVED ? 'APPROVED' : 'REJECTED',
            rejectedFields: dto.status === DriverDocumentStatus.REJECTED ? ['PASSBOOK'] : [],
            rejectionReason:
              dto.status === DriverDocumentStatus.REJECTED ? dto.rejectionReason!.trim() : null,
            fieldRejectionReasons:
              dto.status === DriverDocumentStatus.REJECTED
                ? { PASSBOOK: dto.rejectionReason!.trim() }
                : Prisma.DbNull,
            reviewedAt,
          },
        });
      }
    });
  }

  public async batchReviewDocumentsWithAutoActivation(
    driverId: string,
    reviews: BatchReviewOnboardingSlotDto[],
    autoActivate: boolean
  ): Promise<BatchReviewPersistenceResult> {
    return await this.prisma.$transaction(async (tx: any) => {
      const driverRecord = await tx.driver.findUnique({
        where: { id: driverId },
        include: { documents: true },
      });

      if (!driverRecord) {
        throw new NotFoundError('Driver', driverId);
      }

      for (const r of reviews) {
        const existingDoc = driverRecord.documents?.find(
          (d: any) => d.documentType === r.documentType && d.side === r.side
        );
        if (
          !existingDoc ||
          !existingDoc.objectKey ||
          existingDoc.status === DriverDocumentStatus.PENDING_UPLOAD
        ) {
          throw new BadRequestError(
            'Cannot ' +
              (r.status === DriverDocumentStatus.APPROVED ? 'approve' : 'review') +
              ' document ' +
              r.documentType +
              ' (' +
              r.side +
              ') because it has not been uploaded yet.'
          );
        }
      }

      const now = new Date();
      let reviewsAppliedCount = 0;

      for (const r of reviews) {
        await tx.driverDocument.update({
          where: {
            driverId_documentType_side: {
              driverId,
              documentType: r.documentType,
              side: r.side,
            },
          },
          data: {
            status: r.status,
            rejectionReason:
              r.status === DriverDocumentStatus.REJECTED ? (r.rejectionReason ?? null) : null,
            reviewedAt: now,
          },
        });
        reviewsAppliedCount++;
      }

      const refreshedDocs = await tx.driverDocument.findMany({
        where: { driverId },
        orderBy: [{ documentType: 'asc' }, { side: 'asc' }],
      });

      const approvedSlotKeys = new Set<string>();
      let rejectedSlotsCount = 0;

      for (const doc of refreshedDocs) {
        if (doc.status === DriverDocumentStatus.APPROVED) {
          approvedSlotKeys.add(doc.documentType + '_' + doc.side);
        } else if (doc.status === DriverDocumentStatus.REJECTED) {
          rejectedSlotsCount++;
        }
      }

      const approvedSlotsCount = approvedSlotKeys.size;
      const isFullyCompliant = REQUIRED_KYC_SLOTS.every((slot) =>
        approvedSlotKeys.has(slot.documentType + '_' + slot.side)
      );

      let activated = false;
      let updatedDriverRecord = driverRecord;
      const shouldActivate =
        autoActivate &&
        isFullyCompliant &&
        (driverRecord.status === DriverStatus.PENDING_ONBOARDING ||
          driverRecord.status === DriverStatus.PENDING_REVIEW);

      const nextStage = resolveVerificationStage({
        current: (driverRecord.verificationStage ?? DriverVerificationStage.SUBMITTED) as DriverVerificationStage,
        isFullyCompliant,
        hasRejection: rejectedSlotsCount > 0,
        activated: shouldActivate,
      });

      if (shouldActivate) {
        updatedDriverRecord = await tx.driver.update({
          where: { id: driverId },
          data: { status: DriverStatus.ACTIVE, verificationStage: nextStage },
        });
        activated = true;
      } else if (
        driverRecord.status === DriverStatus.PENDING_ONBOARDING &&
        (approvedSlotsCount > 0 || rejectedSlotsCount > 0)
      ) {
        updatedDriverRecord = await tx.driver.update({
          where: { id: driverId },
          data: { status: DriverStatus.PENDING_REVIEW, verificationStage: nextStage },
        });
      } else if (nextStage !== driverRecord.verificationStage) {
        updatedDriverRecord = await tx.driver.update({
          where: { id: driverId },
          data: { verificationStage: nextStage },
        });
      }

      return {
        driver: mapToDriverEntity(updatedDriverRecord),
        documents: refreshedDocs.map((doc: any) => mapToDriverDocumentEntity(doc)),
        activated,
        reviewsAppliedCount,
        approvedSlotsCount,
        rejectedSlotsCount,
        isFullyCompliant,
      };
    });
  }
}
