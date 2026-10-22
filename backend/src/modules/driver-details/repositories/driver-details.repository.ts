import { PrismaClient } from '@prisma/client';
import { DriverDetailsDocument, DriverDetailsRecord, UpdateDriverBankDetailsDto } from '../types/driver-details.types.js';

export interface IDriverDetailsRepository {
  findById(driverId: string): Promise<DriverDetailsRecord | null>;
  findDocuments(driverId: string): Promise<DriverDetailsDocument[]>;
  updateBankDetails(driverId: string, dto: UpdateDriverBankDetailsDto): Promise<void>;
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
        vehicleType: true, vehicleNumber: true, vehicleModel: true,
        bankAccountHolderName: true, bankAccountNumber: true, bankIfscCode: true,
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
      data: { bankAccountHolderName: dto.accountHolderName, bankAccountNumber: dto.accountNumber, bankIfscCode: dto.ifscCode },
    });
  }
}
