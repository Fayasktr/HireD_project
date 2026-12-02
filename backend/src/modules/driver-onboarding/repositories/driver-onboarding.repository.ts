import { PrismaClient } from '@prisma/client';
import {
  DRIVER_ADDRESS_SELECT,
  DriverAddressResponseDto,
  NormalizedDriverAddressInput,
  mapDriverAddressRecord,
  toDriverAddressPersistence,
} from '../../../shared/driver-address/index.js';
import {
  DriverDocumentRecord,
  DriverDocumentSide,
  DriverOnboardingRecord,
  DriverOperationalDetails,
  PatchDriverOperationalDetailsDto,
  StoredDriverDocumentType,
  UpdateDriverBankAccountDto,
  UpdateDriverLocationDto,
  UpdateDriverOperationalDetailsDto,
  UpdateDriverVehicleDto,
} from '../types/driver-onboarding.types.js';

export interface IDriverOnboardingRepository {
  findDriver(driverId: string): Promise<DriverOnboardingRecord | null>;
  findAddress(driverId: string): Promise<DriverAddressResponseDto | null>;
  upsertAddress(driverId: string, input: NormalizedDriverAddressInput): Promise<DriverAddressResponseDto>;
  getOperationalDetails(driverId: string): Promise<DriverOperationalDetails | null>;
  updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<DriverOnboardingRecord>;
  updateVehicle(driverId: string, dto: UpdateDriverVehicleDto): Promise<DriverOnboardingRecord>;
  updateOperationalDetails(driverId: string, dto: UpdateDriverOperationalDetailsDto): Promise<DriverOnboardingRecord>;
  patchOperationalDetails(driverId: string, dto: PatchDriverOperationalDetailsDto): Promise<DriverOnboardingRecord>;
  updateBankAccount(driverId: string, dto: UpdateDriverBankAccountDto): Promise<DriverOnboardingRecord>;
  findDocuments(driverId: string): Promise<DriverDocumentRecord[]>;
  findDocument(driverId: string, documentType: StoredDriverDocumentType, side: DriverDocumentSide): Promise<DriverDocumentRecord | null>;
  completeDocumentUpload(driverId: string, documentType: StoredDriverDocumentType, side: DriverDocumentSide, details: { objectKey: string; originalFileName: string; contentType: string; sizeBytes: number }): Promise<DriverDocumentRecord>;
  submitDocumentsForReview(driverId: string): Promise<void>;
  activateDriver(driverId: string): Promise<boolean>;
}

export class PrismaDriverOnboardingRepository implements IDriverOnboardingRepository {
  constructor(private readonly prisma: PrismaClient) {}
  // Kept independent of generated delegate typings so source can type-check before prisma generate.
  private get db(): any { return this.prisma as any; }

  async findDriver(driverId: string): Promise<DriverOnboardingRecord | null> {
    const record = await this.db.driver.findUnique({ where: { id: driverId }, select: this.driverSelect });
    return record ? this.mapDriver(record) : null;
  }

  async findAddress(driverId: string): Promise<DriverAddressResponseDto | null> {
    const record = await this.db.driverAddress.findUnique({
      where: { driverId },
      select: DRIVER_ADDRESS_SELECT,
    });
    return record ? mapDriverAddressRecord(record) : null;
  }

  async upsertAddress(driverId: string, input: NormalizedDriverAddressInput): Promise<DriverAddressResponseDto> {
    const persistence = toDriverAddressPersistence(input);
    const record = await this.db.driverAddress.upsert({
      where: { driverId },
      create: { driverId, ...persistence },
      update: persistence,
      select: DRIVER_ADDRESS_SELECT,
    });
    return mapDriverAddressRecord(record);
  }

  async getOperationalDetails(driverId: string): Promise<DriverOperationalDetails | null> {
    const record = await this.db.driver.findUnique({
      where: { id: driverId },
      select: {
        zone: true,
        vehicleTypes: true,
        fuelTypes: true,
        gearTypes: true,
      },
    });
    if (!record) return null;
    return {
      zone: record.zone,
      vehicleTypes: record.vehicleTypes ?? [],
      fuelTypes: record.fuelTypes ?? [],
      gearTypes: record.gearTypes ?? [],
    };
  }

  async updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<DriverOnboardingRecord> {
    const data: any = {};
    if (dto.zone !== undefined) data.zone = dto.zone;
    if (dto.regionId !== undefined) data.regionId = dto.regionId;
    if (dto.vehicleTypes) data.vehicleTypes = dto.vehicleTypes;
    if (dto.fuelTypes) data.fuelTypes = dto.fuelTypes;
    if (dto.gearTypes) data.gearTypes = dto.gearTypes;

    const record = await this.db.$transaction(async (tx: any) => {
      const updated = await tx.driver.update({
        where: { id: driverId },
        data,
        select: this.driverSelect,
      });
      if (dto.regionIds !== undefined) {
        await this.replaceDriverRegions(tx, driverId, dto.regionIds);
      } else if (dto.regionId !== undefined) {
        await this.replaceDriverRegions(tx, driverId, [dto.regionId]);
      }
      return updated;
    });
    return this.mapDriver(record);
  }

  private async replaceDriverRegions(
    tx: any,
    driverId: string,
    regionIds: string[],
  ): Promise<void> {
    const uniqueIds = [...new Set(regionIds)];
    await tx.driverRegion.deleteMany({
      where: {
        driverId,
        ...(uniqueIds.length > 0 ? { regionId: { notIn: uniqueIds } } : {}),
      },
    });
    if (uniqueIds.length === 0) return;
    await tx.driverRegion.createMany({
      data: uniqueIds.map((regionId) => ({ driverId, regionId })),
      skipDuplicates: true,
    });
  }

  async updateVehicle(driverId: string, dto: UpdateDriverVehicleDto): Promise<DriverOnboardingRecord> {
    const data: any = {
      vehicleTypes: dto.vehicleTypes,
      fuelTypes: dto.fuelTypes,
      gearTypes: dto.gearTypes,
    };
    if (dto.zone !== undefined) data.zone = dto.zone;

    const record = await this.db.driver.update({ where: { id: driverId }, data, select: this.driverSelect });
    return this.mapDriver(record);
  }

  async updateOperationalDetails(driverId: string, dto: UpdateDriverOperationalDetailsDto): Promise<DriverOnboardingRecord> {
    const record = await this.db.driver.update({
      where: { id: driverId },
      data: {
        zone: dto.zone,
        vehicleTypes: dto.vehicleTypes,
        fuelTypes: dto.fuelTypes,
        gearTypes: dto.gearTypes,
      },
      select: this.driverSelect,
    });
    return this.mapDriver(record);
  }

  async patchOperationalDetails(driverId: string, dto: PatchDriverOperationalDetailsDto): Promise<DriverOnboardingRecord> {
    const data: any = {};
    if (dto.zone !== undefined) data.zone = dto.zone;
    if (dto.vehicleTypes !== undefined) data.vehicleTypes = dto.vehicleTypes;
    if (dto.fuelTypes !== undefined) data.fuelTypes = dto.fuelTypes;
    if (dto.gearTypes !== undefined) data.gearTypes = dto.gearTypes;

    const record = await this.db.driver.update({
      where: { id: driverId },
      data,
      select: this.driverSelect,
    });
    return this.mapDriver(record);
  }

  async updateBankAccount(driverId: string, dto: UpdateDriverBankAccountDto): Promise<DriverOnboardingRecord> {
    const { accountHolderName, accountNumber, ifscCode } = dto;
    // First save (and onboarding re-saves) always queue bank details for admin review.
    // Bank verificationStatus is independent of DriverStatus / KYC activation.
    await this.db.driverBankAccount.upsert({
      where: { driverId },
      create: {
        driverId,
        accountHolderName,
        accountNumber,
        ifscCode,
        verificationStatus: 'PENDING_REVIEW',
        rejectedFields: [],
        rejectionReason: null,
        fieldRejectionReasons: null,
        reviewedAt: null,
      },
      update: {
        accountHolderName,
        accountNumber,
        ifscCode,
        verificationStatus: 'PENDING_REVIEW',
        rejectedFields: [],
        rejectionReason: null,
        fieldRejectionReasons: null,
        reviewedAt: null,
      },
    });
    const record = await this.db.driver.findUnique({ where: { id: driverId }, select: this.driverSelect });
    return this.mapDriver(record);
  }

  async findDocuments(driverId: string): Promise<DriverDocumentRecord[]> {
    return this.db.driverDocument.findMany({ where: { driverId }, orderBy: { documentType: 'asc' } });
  }

  async findDocument(driverId: string, documentType: StoredDriverDocumentType, side: DriverDocumentSide): Promise<DriverDocumentRecord | null> {
    return this.db.driverDocument.findUnique({ where: { driverId_documentType_side: { driverId, documentType, side } } });
  }

  async completeDocumentUpload(driverId: string, documentType: StoredDriverDocumentType, side: DriverDocumentSide, details: { objectKey: string; originalFileName: string; contentType: string; sizeBytes: number }): Promise<DriverDocumentRecord> {
    return this.db.driverDocument.upsert({
      where: { driverId_documentType_side: { driverId, documentType, side } },
      create: { driverId, documentType, side, ...details, status: 'UPLOADED' },
      update: {
        ...details,
        status: 'RE_UPLOADED',
        submittedAt: null,
        reviewedAt: null,
        rejectionReason: null,
      },
    });
  }

  async submitDocumentsForReview(driverId: string): Promise<void> {
    await this.db.$transaction(async (tx: any) => {
      await tx.driver.update({ where: { id: driverId }, data: { status: 'PENDING_REVIEW' } });
      await tx.driverDocument.updateMany({
        where: { driverId, status: { in: ['UPLOADED', 'RE_UPLOADED'] } },
        data: { status: 'PENDING_REVIEW', submittedAt: new Date() },
      });
    });
  }

  async activateDriver(driverId: string): Promise<boolean> {
    const result = await this.db.driver.updateMany({
      where: { id: driverId, status: 'PENDING_REVIEW' },
      data: { status: 'ACTIVE' },
    });
    return result.count === 1;
  }

  private mapDriver(record: any): DriverOnboardingRecord {
    const assignedRegionIds = Array.isArray(record.assignedRegions)
      ? record.assignedRegions.map((item: { regionId: string }) => item.regionId)
      : [];
    const regionIds = [...new Set([...(record.regionId ? [record.regionId] : []), ...assignedRegionIds])];

    return {
      id: record.id,
      fullName: record.user?.fullName ?? '',
      status: record.status,
      zone: record.zone,
      regionId: record.regionId ?? null,
      regionIds,
      vehicleTypes: record.vehicleTypes ?? [],
      fuelTypes: record.fuelTypes ?? [],
      gearTypes: record.gearTypes ?? [],
      bankAccountHolderName: record.bankAccount?.accountHolderName ?? null,
      bankAccountNumber: record.bankAccount?.accountNumber ?? null,
      bankIfscCode: record.bankAccount?.ifscCode ?? null,
      addressCompleted: Boolean(record.address),
    };
  }

  private get driverSelect() {
    return {
      id: true,
      status: true,
      zone: true,
      regionId: true,
      assignedRegions: {
        select: {
          regionId: true,
        },
      },
      vehicleTypes: true,
      fuelTypes: true,
      gearTypes: true,
      user: {
        select: {
          fullName: true,
        },
      },
      bankAccount: {
        select: {
          accountHolderName: true,
          accountNumber: true,
          ifscCode: true,
        },
      },
      address: {
        select: {
          driverId: true,
        },
      },
    };
  }
}
