import { PrismaClient } from '@prisma/client';
import {
  DriverDocumentRecord,
  DriverDocumentSide,
  DriverOnboardingRecord,
  StoredDriverDocumentType,
  UpdateDriverBankAccountDto,
  UpdateDriverLocationDto,
  UpdateDriverVehicleDto,
} from '../types/driver-onboarding.types.js';

export interface IDriverOnboardingRepository {
  findDriver(driverId: string): Promise<DriverOnboardingRecord | null>;
  updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<DriverOnboardingRecord>;
  updateVehicle(driverId: string, dto: UpdateDriverVehicleDto): Promise<DriverOnboardingRecord>;
  updateBankAccount(driverId: string, dto: UpdateDriverBankAccountDto): Promise<DriverOnboardingRecord>;
  findDocuments(driverId: string): Promise<DriverDocumentRecord[]>;
  findDocument(driverId: string, documentType: StoredDriverDocumentType, side: DriverDocumentSide): Promise<DriverDocumentRecord | null>;
  startDocumentUpload(driverId: string, documentType: StoredDriverDocumentType, side: DriverDocumentSide, objectKey: string): Promise<DriverDocumentRecord>;
  completeDocumentUpload(driverId: string, documentType: StoredDriverDocumentType, side: DriverDocumentSide, details: { objectKey: string; originalFileName: string; contentType: string; sizeBytes: number }): Promise<DriverDocumentRecord>;
  submitDocumentsForReview(driverId: string): Promise<void>;
  activateDriver(driverId: string): Promise<boolean>;
}

export class PrismaDriverOnboardingRepository implements IDriverOnboardingRepository {
  constructor(private readonly prisma: PrismaClient) {}
  // Kept independent of generated delegate typings so source can type-check before prisma generate.
  private get db(): any { return this.prisma as any; }

  async findDriver(driverId: string): Promise<DriverOnboardingRecord | null> {
    return this.db.driver.findUnique({ where: { id: driverId }, select: this.driverSelect });
  }

  async updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<DriverOnboardingRecord> {
    return this.db.driver.update({ where: { id: driverId }, data: dto, select: this.driverSelect });
  }

  async updateVehicle(driverId: string, dto: UpdateDriverVehicleDto): Promise<DriverOnboardingRecord> {
    return this.db.driver.update({ where: { id: driverId }, data: dto, select: this.driverSelect });
  }

  async updateBankAccount(driverId: string, dto: UpdateDriverBankAccountDto): Promise<DriverOnboardingRecord> {
    const { accountHolderName, accountNumber, ifscCode } = dto;
    return this.db.driver.update({
      where: { id: driverId },
      data: {
        bankAccountHolderName: accountHolderName,
        bankAccountNumber: accountNumber,
        bankIfscCode: ifscCode,
      },
      select: this.driverSelect,
    });
  }

  async findDocuments(driverId: string): Promise<DriverDocumentRecord[]> {
    return this.db.driverDocument.findMany({ where: { driverId }, orderBy: { documentType: 'asc' } });
  }

  async findDocument(driverId: string, documentType: StoredDriverDocumentType, side: DriverDocumentSide): Promise<DriverDocumentRecord | null> {
    return this.db.driverDocument.findUnique({ where: { driverId_documentType_side: { driverId, documentType, side } } });
  }

  async startDocumentUpload(driverId: string, documentType: StoredDriverDocumentType, side: DriverDocumentSide, objectKey: string): Promise<DriverDocumentRecord> {
    return this.db.driverDocument.upsert({
      where: { driverId_documentType_side: { driverId, documentType, side } },
      create: { driverId, documentType, side, objectKey, status: 'PENDING_UPLOAD' },
      update: { objectKey, originalFileName: null, contentType: null, sizeBytes: null, status: 'PENDING_UPLOAD', submittedAt: null, reviewedAt: null, rejectionReason: null },
    });
  }

  async completeDocumentUpload(driverId: string, documentType: StoredDriverDocumentType, side: DriverDocumentSide, details: { objectKey: string; originalFileName: string; contentType: string; sizeBytes: number }): Promise<DriverDocumentRecord> {
    return this.db.driverDocument.update({
      where: { driverId_documentType_side: { driverId, documentType, side } },
      data: { ...details, status: 'UPLOADED' },
    });
  }

  async submitDocumentsForReview(driverId: string): Promise<void> {
    await this.db.$transaction(async (tx: any) => {
      await tx.driver.update({ where: { id: driverId }, data: { status: 'PENDING_REVIEW' } });
      await tx.driverDocument.updateMany({ where: { driverId, status: 'UPLOADED' }, data: { status: 'PENDING_REVIEW', submittedAt: new Date() } });
    });
  }

  async activateDriver(driverId: string): Promise<boolean> {
    const result = await this.db.driver.updateMany({
      where: { id: driverId, status: 'PENDING_REVIEW' },
      data: { status: 'ACTIVE' },
    });
    return result.count === 1;
  }

  private get driverSelect() {
    return {
      id: true,
      fullName: true,
      status: true,
      district: true,
      pincode: true,
      locality: true,
      vehicleTypes: true,
      fuelTypes: true,
      gearTypes: true,
      bankAccountHolderName: true,
      bankAccountNumber: true,
      bankIfscCode: true,
    };
  }
}
