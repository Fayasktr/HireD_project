import { PrismaClient } from '@prisma/client';
import {
  CompletePassbookUploadDto,
  DriverDocumentSide,
  DriverDocumentType,
} from '../../../shared/driver-documents/index.js';
import {
  normalizeFieldRejectionReasons,
  normalizeRejectedFields,
} from '../../../shared/driver-bank/index.js';
import {
  DriverDetailsDocument,
  DriverDetailsRecord,
  UpdateDriverBankDetailsPersistence,
} from '../types/driver-details.types.js';

export interface IDriverDetailsRepository {
  findById(driverId: string): Promise<DriverDetailsRecord | null>;
  findDocuments(driverId: string): Promise<DriverDetailsDocument[]>;
  findDocument(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
  ): Promise<DriverDetailsDocument | null>;
  updateBankDetails(driverId: string, dto: UpdateDriverBankDetailsPersistence): Promise<void>;
  completeProfileImageUpload(driverId: string, objectKey: string, imageUrl: string): Promise<void>;
  completePassbookUpload(
    driverId: string,
    dto: CompletePassbookUploadDto,
    sizeBytes: number,
    verificationReset?: Pick<
      UpdateDriverBankDetailsPersistence,
      'verificationStatus' | 'rejectedFields' | 'rejectionReason' | 'fieldRejectionReasons'
    >,
  ): Promise<void>;
  completeDocumentUpload(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    details: {
      objectKey: string;
      originalFileName: string;
      contentType: string;
      sizeBytes: number;
    },
  ): Promise<DriverDetailsDocument>;
  updateOperationalDetails(
    driverId: string,
    data: {
      zone?: string;
      regionId?: string | null;
      vehicleTypes?: any[];
      fuelTypes?: any[];
      gearTypes?: any[];
    },
  ): Promise<void>;
}

export class PrismaDriverDetailsRepository implements IDriverDetailsRepository {
  constructor(private readonly prisma: PrismaClient) {}
  private get db(): any { return this.prisma as any; }

  async findById(driverId: string): Promise<DriverDetailsRecord | null> {
    const record = await this.db.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        driverCode: true,
        status: true,
        zone: true,
        regionId: true,
        vehicleTypes: true,
        fuelTypes: true,
        gearTypes: true,
        profileImageObjectKey: true,
        profileImageUrl: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: {
            fullName: true,
            email: true,
            emailVerifiedAt: true,
            phone: true,
          },
        },
        bankAccount: {
          select: {
            accountHolderName: true,
            accountNumber: true,
            ifscCode: true,
            verificationStatus: true,
            rejectedFields: true,
            rejectionReason: true,
            fieldRejectionReasons: true,
          },
        },
      },
    });
    return record ? this.mapDriver(record) : null;
  }

  private readonly documentSelect = {
    documentType: true,
    side: true,
    status: true,
    objectKey: true,
    originalFileName: true,
    contentType: true,
    sizeBytes: true,
    submittedAt: true,
    reviewedAt: true,
    rejectionReason: true,
  } as const;

  async findDocuments(driverId: string): Promise<DriverDetailsDocument[]> {
    return this.db.driverDocument.findMany({
      where: { driverId },
      orderBy: [{ documentType: 'asc' }, { side: 'asc' }],
      select: this.documentSelect,
    });
  }

  async findDocument(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
  ): Promise<DriverDetailsDocument | null> {
    return this.db.driverDocument.findUnique({
      where: { driverId_documentType_side: { driverId, documentType, side } },
      select: this.documentSelect,
    });
  }

  async updateBankDetails(driverId: string, dto: UpdateDriverBankDetailsPersistence): Promise<void> {
    const verificationCreate = {
      verificationStatus: dto.verificationStatus ?? 'PENDING_REVIEW',
      rejectedFields: dto.rejectedFields ?? [],
      rejectionReason: dto.rejectionReason ?? null,
      fieldRejectionReasons: dto.fieldRejectionReasons ?? null,
    };
    const verificationUpdate =
      dto.verificationStatus !== undefined
        ? {
            verificationStatus: dto.verificationStatus,
            rejectedFields: dto.rejectedFields ?? [],
            rejectionReason: dto.rejectionReason ?? null,
            fieldRejectionReasons: dto.fieldRejectionReasons ?? null,
          }
        : {};

    await this.db.driverBankAccount.upsert({
      where: { driverId },
      create: {
        driverId,
        accountHolderName: dto.accountHolderName,
        accountNumber: dto.accountNumber,
        ifscCode: dto.ifscCode,
        ...verificationCreate,
      },
      update: {
        accountHolderName: dto.accountHolderName,
        accountNumber: dto.accountNumber,
        ifscCode: dto.ifscCode,
        ...verificationUpdate,
      },
    });
  }

  async completeProfileImageUpload(driverId: string, objectKey: string, imageUrl: string): Promise<void> {
    await this.db.driver.update({ where: { id: driverId }, data: { profileImageObjectKey: objectKey, profileImageUrl: imageUrl } });
  }

  async completePassbookUpload(
    driverId: string,
    dto: CompletePassbookUploadDto,
    sizeBytes: number,
    verificationReset?: Pick<
      UpdateDriverBankDetailsPersistence,
      'verificationStatus' | 'rejectedFields' | 'rejectionReason' | 'fieldRejectionReasons'
    >,
  ): Promise<void> {
    await this.db.$transaction(async (tx: any) => {
      await tx.driverDocument.upsert({
        where: { driverId_documentType_side: { driverId, documentType: 'PASSBOOK', side: 'SINGLE' } },
        create: {
          driverId,
          documentType: 'PASSBOOK',
          side: 'SINGLE',
          objectKey: dto.objectKey,
          originalFileName: dto.originalFileName,
          contentType: dto.contentType,
          sizeBytes,
          status: 'UPLOADED',
        },
        update: {
          objectKey: dto.objectKey,
          originalFileName: dto.originalFileName,
          contentType: dto.contentType,
          sizeBytes,
          status: 'RE_UPLOADED',
          submittedAt: null,
          reviewedAt: null,
          rejectionReason: null,
        },
      });
      if (verificationReset) {
        await tx.driverBankAccount.update({
          where: { driverId },
          data: {
            verificationStatus: verificationReset.verificationStatus,
            rejectedFields: verificationReset.rejectedFields ?? [],
            rejectionReason: verificationReset.rejectionReason ?? null,
            fieldRejectionReasons: verificationReset.fieldRejectionReasons ?? null,
          },
        });
      }
    });
  }

  async completeDocumentUpload(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    details: {
      objectKey: string;
      originalFileName: string;
      contentType: string;
      sizeBytes: number;
    },
  ): Promise<DriverDetailsDocument> {
    const submittedAt = new Date();
    return this.db.driverDocument.upsert({
      where: { driverId_documentType_side: { driverId, documentType, side } },
      create: {
        driverId,
        documentType,
        side,
        ...details,
        status: 'PENDING_REVIEW',
        submittedAt,
      },
      update: {
        ...details,
        status: 'RE_UPLOADED',
        submittedAt,
        reviewedAt: null,
        rejectionReason: null,
      },
      select: this.documentSelect,
    });
  }

  async updateOperationalDetails(
    driverId: string,
    data: {
      zone?: string;
      regionId?: string | null;
      vehicleTypes?: any[];
      fuelTypes?: any[];
      gearTypes?: any[];
    },
  ): Promise<void> {
    await this.db.driver.update({
      where: { id: driverId },
      data,
    });
  }

  private mapDriver(record: any): DriverDetailsRecord {
    const rawEmail: string | null = record.user?.email ?? null;
    const email =
      rawEmail && rawEmail.endsWith('@noemail.hired.internal') ? null : rawEmail;

    return {
      id: record.id,
      driverCode: record.driverCode,
      fullName: record.user?.fullName ?? '',
      email,
      emailVerified: Boolean(record.user?.emailVerifiedAt),
      phone: record.user?.phone ?? '',
      status: record.status,
      zone: record.zone,
      regionId: record.regionId ?? null,
      vehicleTypes: record.vehicleTypes ?? [],
      fuelTypes: record.fuelTypes ?? [],
      gearTypes: record.gearTypes ?? [],
      bankAccountHolderName: record.bankAccount?.accountHolderName ?? null,
      bankAccountNumber: record.bankAccount?.accountNumber ?? null,
      bankIfscCode: record.bankAccount?.ifscCode ?? null,
      bankVerificationStatus: record.bankAccount?.verificationStatus ?? null,
      bankRejectedFields: normalizeRejectedFields(record.bankAccount?.rejectedFields),
      bankRejectionReason: record.bankAccount?.rejectionReason ?? null,
      bankFieldRejectionReasons: normalizeFieldRejectionReasons(record.bankAccount?.fieldRejectionReasons),
      profileImageObjectKey: record.profileImageObjectKey,
      profileImageUrl: record.profileImageUrl,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
