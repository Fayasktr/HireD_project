import { PrismaClient } from '@prisma/client';
import { CompletePassbookUploadDto } from '../../../shared/driver-documents/index.js';
import { DriverDetailsDocument, DriverDetailsRecord, UpdateDriverBankDetailsDto } from '../types/driver-details.types.js';

export interface IDriverDetailsRepository {
  findById(driverId: string): Promise<DriverDetailsRecord | null>;
  findDocuments(driverId: string): Promise<DriverDetailsDocument[]>;
  updateBankDetails(driverId: string, dto: UpdateDriverBankDetailsDto): Promise<void>;
  setPendingProfileImageObjectKey(driverId: string, objectKey: string): Promise<void>;
  completeProfileImageUpload(driverId: string, objectKey: string, imageUrl: string): Promise<void>;
  startPassbookUpload(driverId: string, objectKey: string): Promise<void>;
  completePassbookUpload(driverId: string, dto: CompletePassbookUploadDto, sizeBytes: number): Promise<void>;
}

export class PrismaDriverDetailsRepository implements IDriverDetailsRepository {
  constructor(private readonly prisma: PrismaClient) {}
  private get db(): any { return this.prisma as any; }

  async findById(driverId: string): Promise<DriverDetailsRecord | null> {
    return this.db.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true, driverCode: true, fullName: true, email: true, phone: true, status: true,
        district: true, pincode: true, locality: true,
        vehicleTypes: true, fuelTypes: true, gearTypes: true,
        bankAccountHolderName: true, bankAccountNumber: true, bankIfscCode: true,
        profileImageObjectKey: true, profileImageUrl: true, pendingProfileImageObjectKey: true,
        createdAt: true, updatedAt: true,
      },
    });
  }

  async findDocuments(driverId: string): Promise<DriverDetailsDocument[]> {
    return this.db.driverDocument.findMany({
      where: { driverId },
      orderBy: [{ documentType: 'asc' }, { side: 'asc' }],
      select: {
        documentType: true, side: true, status: true, objectKey: true,
        originalFileName: true, contentType: true, sizeBytes: true,
        submittedAt: true, reviewedAt: true, rejectionReason: true,
      },
    });
  }

  async updateBankDetails(driverId: string, dto: UpdateDriverBankDetailsDto): Promise<void> {
    await this.db.driver.update({
      where: { id: driverId },
      data: {
        bankAccountHolderName: dto.accountHolderName,
        bankAccountNumber: dto.accountNumber,
        bankIfscCode: dto.ifscCode,
      },
    });
  }

  async setPendingProfileImageObjectKey(driverId: string, objectKey: string): Promise<void> {
    await this.db.driver.update({ where: { id: driverId }, data: { pendingProfileImageObjectKey: objectKey } });
  }

  async completeProfileImageUpload(driverId: string, objectKey: string, imageUrl: string): Promise<void> {
    const result = await this.db.driver.updateMany({
      where: { id: driverId, pendingProfileImageObjectKey: objectKey },
      data: { profileImageObjectKey: objectKey, profileImageUrl: imageUrl, pendingProfileImageObjectKey: null },
    });
    if (result.count !== 1) throw new Error('Profile picture upload is no longer pending');
  }

  async startPassbookUpload(driverId: string, objectKey: string): Promise<void> {
    await this.db.driverDocument.upsert({
      where: { driverId_documentType_side: { driverId, documentType: 'PASSBOOK', side: 'SINGLE' } },
      create: { driverId, documentType: 'PASSBOOK', side: 'SINGLE', objectKey, status: 'PENDING_UPLOAD' },
      update: { objectKey, originalFileName: null, contentType: null, sizeBytes: null, status: 'PENDING_UPLOAD', submittedAt: null, reviewedAt: null, rejectionReason: null },
    });
  }

  async completePassbookUpload(driverId: string, dto: CompletePassbookUploadDto, sizeBytes: number): Promise<void> {
    const result = await this.db.driverDocument.updateMany({
      where: { driverId, documentType: 'PASSBOOK', side: 'SINGLE', status: 'PENDING_UPLOAD', objectKey: dto.objectKey },
      data: { originalFileName: dto.originalFileName, contentType: dto.contentType, sizeBytes, status: 'UPLOADED' },
    });
    if (result.count !== 1) throw new Error('Passbook upload is no longer pending');
  }
}
