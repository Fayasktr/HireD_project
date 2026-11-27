import { randomUUID } from 'node:crypto';
import { BadRequestError, ConflictError, NotFoundError } from '@shared/errors/app.error.js';
import {
  DriverBankFieldRejectionReasons,
  DriverBankRejectedField,
  DriverBankVerificationStatus,
} from '@shared/driver-bank/index.js';
import {
  CompletePassbookUploadDto,
  DriverDocumentSide,
  DriverDocumentType,
  REQUIRED_DOCUMENTS,
  UploadUrlResult,
} from '@shared/driver-documents/index.js';
import type { DriverDocumentStorage } from '@shared/storage/private-object-storage.js';
import {
  DriverAddressResponseDto,
  UpsertDriverAddressDto,
  normalizeDriverAddressInput,
} from '../../../shared/driver-address/index.js';
import {
  DriverOperationalDetails,
  PatchDriverOperationalDetailsDto,
  UpdateDriverLocationDto,
  UpdateDriverOperationalDetailsDto,
  UpdateDriverVehicleDto,
} from '@modules/driver-onboarding/types/driver-onboarding.types.js';
import type { IRegionRepository } from '../../regions/types/region.types.js';
import { IDriverDetailsRepository } from '../repositories/driver-details.repository.js';
import {
  CompleteDocumentUploadDto,
  CompleteDocumentUploadResult,
  CompleteProfilePictureUploadDto,
  DriverBankDetails,
  DriverDetailsDocument,
  DriverDetailsRecord,
  DriverDocumentDetails,
  DriverPersonalInfo,
  DriverVehicleInfo,
  ProfilePictureUploadUrl,
  RequestDocumentUploadDto,
  RequestProfilePictureUploadDto,
  UpdateDriverBankDetailsDto,
  UpdateDriverBankDetailsPersistence,
} from '../types/driver-details.types.js';
import {
  assertValidDocumentContentType,
  assertValidDocumentSize,
  buildRejectedBankAccountUpdate,
  clearResolvedBankRejection,
  mapToDriverDocumentDetails,
  resolveDriverDocumentSide,
  UPDATABLE_DOCUMENT_STATUSES,
  verifyDocumentUploadMetadata,
  verifyPassbookUploadMetadata,
  verifyProfileImageUploadMetadata,
} from './driver-details.helper.js';
import { DriverProfileImageStorage } from './s3-profile-image-storage.service.js';

export interface IDriverDetailsService {
  getAddress(driverId: string): Promise<DriverAddressResponseDto>;
  updateAddress(driverId: string, dto: UpsertDriverAddressDto): Promise<DriverAddressResponseDto>;
  getPersonalInfo(driverId: string): Promise<DriverPersonalInfo>;
  getVehicleInfo(driverId: string): Promise<DriverVehicleInfo>;
  getOperationalDetails(driverId: string): Promise<DriverOperationalDetails>;
  updateOperationalDetails(driverId: string, dto: UpdateDriverOperationalDetailsDto): Promise<void>;
  patchOperationalDetails(driverId: string, dto: PatchDriverOperationalDetailsDto): Promise<void>;
  getLocation(driverId: string): Promise<{ zone: string | null; regionId: string | null; regionIds: string[] }>;
  updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<void>;
  patchLocation(driverId: string, dto: Partial<UpdateDriverLocationDto>): Promise<void>;
  updateVehicleCapabilities(driverId: string, dto: UpdateDriverVehicleDto): Promise<void>;
  getBankDetails(driverId: string): Promise<DriverBankDetails>;
  updateBankDetails(driverId: string, dto: UpdateDriverBankDetailsDto): Promise<void>;
  requestProfilePictureUpload(driverId: string, dto: RequestProfilePictureUploadDto): Promise<ProfilePictureUploadUrl>;
  completeProfilePictureUpload(driverId: string, dto: CompleteProfilePictureUploadDto): Promise<{ profileImageUrl: string }>;
  requestPassbookUploadUrl(driverId: string, contentType: 'image/jpeg' | 'image/png'): Promise<UploadUrlResult>;
  completePassbookUpload(driverId: string, dto: CompletePassbookUploadDto): Promise<void>;
  getDocuments(driverId: string, documentType?: DriverDocumentType): Promise<DriverDocumentDetails[]>;
  requestDocumentUploadUrl(driverId: string, dto: RequestDocumentUploadDto): Promise<UploadUrlResult>;
  completeDocumentUpload(driverId: string, dto: CompleteDocumentUploadDto): Promise<CompleteDocumentUploadResult>;
}

export class DriverDetailsService implements IDriverDetailsService {
  constructor(
    private readonly repository: IDriverDetailsRepository,
    private readonly storage: DriverDocumentStorage,
    private readonly profileImageStorage: DriverProfileImageStorage,
    private readonly regions?: IRegionRepository,
  ) {}

  async getAddress(driverId: string): Promise<DriverAddressResponseDto> {
    const driver = await this.requireDriver(driverId);
    if (driver.status !== 'ACTIVE') {
      throw new ConflictError('Driver account is not active.');
    }
    const address = await this.repository.findAddress(driverId);
    if (!address) {
      throw new NotFoundError('Residential address not found for this driver.');
    }
    return address;
  }

  async updateAddress(driverId: string, dto: UpsertDriverAddressDto): Promise<DriverAddressResponseDto> {
    const driver = await this.requireDriver(driverId);
    if (driver.status === 'SUSPENDED') {
      throw new ConflictError('Suspended drivers cannot update residential address.');
    }
    if (driver.status !== 'ACTIVE') {
      throw new ConflictError('Driver account is not active.');
    }
    return this.repository.upsertAddress(driverId, normalizeDriverAddressInput(dto));
  }

  async getPersonalInfo(driverId: string): Promise<DriverPersonalInfo> {
    const driver = await this.requireDriver(driverId);
    return {
      id: driver.id,
      driverCode: driver.driverCode,
      fullName: driver.fullName,
      email: driver.email,
      emailVerified: driver.emailVerified,
      phone: driver.phone,
      status: driver.status,
      driverType: driver.driverType,
      profileImageUrl: driver.profileImageUrl,
      createdAt: driver.createdAt,
      updatedAt: driver.updatedAt,
    };
  }

  async getVehicleInfo(driverId: string): Promise<DriverVehicleInfo> {
    const driver = await this.requireDriver(driverId);
    return {
      location: {
        zone: driver.zone,
        regionId: driver.regionId,
        regionIds: driver.regionIds,
      },
      vehicle: {
        vehicleTypes: driver.vehicleTypes,
        fuelTypes: driver.fuelTypes,
        gearTypes: driver.gearTypes,
      },
    };
  }

  async getOperationalDetails(driverId: string): Promise<DriverOperationalDetails> {
    const driver = await this.requireDriver(driverId);
    return {
      zone: driver.zone,
      vehicleTypes: driver.vehicleTypes,
      fuelTypes: driver.fuelTypes,
      gearTypes: driver.gearTypes,
    };
  }

  async updateOperationalDetails(driverId: string, dto: UpdateDriverOperationalDetailsDto): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (driver.status === 'SUSPENDED') {
      throw new ConflictError('Suspended drivers cannot update profile operational details');
    }
    await this.repository.updateOperationalDetails(driverId, {
      zone: dto.zone,
      vehicleTypes: dto.vehicleTypes,
      fuelTypes: dto.fuelTypes,
      gearTypes: dto.gearTypes,
    });
  }

  async patchOperationalDetails(driverId: string, dto: PatchDriverOperationalDetailsDto): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (driver.status === 'SUSPENDED') {
      throw new ConflictError('Suspended drivers cannot update profile operational details');
    }
    const data: Record<string, unknown> = {};
    if (dto.zone !== undefined) data.zone = dto.zone;
    if (dto.vehicleTypes !== undefined) data.vehicleTypes = dto.vehicleTypes;
    if (dto.fuelTypes !== undefined) data.fuelTypes = dto.fuelTypes;
    if (dto.gearTypes !== undefined) data.gearTypes = dto.gearTypes;
    await this.repository.updateOperationalDetails(driverId, data as any);
  }

  async getLocation(driverId: string): Promise<{ zone: string | null; regionId: string | null; regionIds: string[] }> {
    const driver = await this.requireDriver(driverId);
    return {
      zone: driver.zone,
      regionId: driver.regionId,
      regionIds: driver.regionIds,
    };
  }

  async updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (driver.status === 'SUSPENDED') {
      throw new ConflictError('Suspended drivers cannot update service location');
    }
    const resolved = await this.resolveLocationDto(dto);
    await this.repository.updateOperationalDetails(driverId, {
      zone: resolved.zone,
      ...(resolved.regionId !== undefined ? { regionId: resolved.regionId } : {}),
      ...(resolved.regionIds !== undefined ? { regionIds: resolved.regionIds } : {}),
    });
  }

  async patchLocation(driverId: string, dto: Partial<UpdateDriverLocationDto>): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (driver.status === 'SUSPENDED') {
      throw new ConflictError('Suspended drivers cannot update service location');
    }
    const resolved = await this.resolveLocationDto(dto);
    const data: { zone?: string; regionId?: string | null; regionIds?: string[] } = {};
    if (resolved.zone !== undefined) data.zone = resolved.zone;
    if (resolved.regionId !== undefined) data.regionId = resolved.regionId;
    if (resolved.regionIds !== undefined) data.regionIds = resolved.regionIds;
    await this.repository.updateOperationalDetails(driverId, data);
  }

  async updateVehicleCapabilities(driverId: string, dto: UpdateDriverVehicleDto): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (driver.status === 'SUSPENDED') {
      throw new ConflictError('Suspended drivers cannot update vehicle capabilities');
    }
    await this.repository.updateOperationalDetails(driverId, {
      vehicleTypes: dto.vehicleTypes,
      fuelTypes: dto.fuelTypes,
      gearTypes: dto.gearTypes,
    });
  }

  async getBankDetails(driverId: string): Promise<DriverBankDetails> {
    const driver = await this.requireDriver(driverId);
    if (!driver.bankAccountHolderName || !driver.bankAccountNumber || !driver.bankIfscCode) {
      throw new NotFoundError('Bank details', driverId);
    }
    const passbook = (await this.repository.findDocuments(driverId)).find(
      (document) => document.documentType === 'PASSBOOK' && document.side === 'SINGLE' && document.status !== 'PENDING_UPLOAD',
    );
    const view = passbook ? await this.storage.createDownloadUrl(passbook.objectKey) : null;
    const verificationStatus = driver.bankVerificationStatus ?? 'PENDING_REVIEW';
    return {
      accountHolderName: driver.bankAccountHolderName,
      accountNumberMasked: `${'X'.repeat(Math.max(0, driver.bankAccountNumber.length - 4))}${driver.bankAccountNumber.slice(-4)}`,
      ifscCode: driver.bankIfscCode,
      passbookImageUrl: view?.viewUrl ?? null,
      verificationStatus,
      rejectedFields: verificationStatus === 'REJECTED' ? driver.bankRejectedFields : [],
      rejectionReason: verificationStatus === 'REJECTED' ? driver.bankRejectionReason : null,
      fieldRejectionReasons: verificationStatus === 'REJECTED' ? driver.bankFieldRejectionReasons : null,
    };
  }

  async updateBankDetails(driverId: string, dto: UpdateDriverBankDetailsDto): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (!driver.bankAccountHolderName || !driver.bankAccountNumber || !driver.bankIfscCode) {
      throw new NotFoundError('Bank details', driverId);
    }

    const persistence: UpdateDriverBankDetailsPersistence = { ...dto };
    if (driver.bankVerificationStatus === 'REJECTED') {
      Object.assign(persistence, this.buildRejectedAccountUpdate(driver, dto));
    }

    await this.repository.updateBankDetails(driverId, persistence);
  }

  async requestPassbookUploadUrl(driverId: string, contentType: 'image/jpeg' | 'image/png'): Promise<UploadUrlResult> {
    const extension = contentType === 'image/png' ? 'png' : 'jpg';
    const objectKey = `drivers/${driverId}/passbook/${randomUUID()}.${extension}`;
    const upload = await this.storage.createUploadUrl(objectKey, contentType);
    return { objectKey, ...upload };
  }

  async completePassbookUpload(driverId: string, dto: CompletePassbookUploadDto): Promise<void> {
    const driver = await this.requireDriver(driverId);
    const sizeBytes = await verifyPassbookUploadMetadata(driverId, driver, dto, this.storage);
    const verificationReset = driver.bankVerificationStatus === 'REJECTED'
      ? this.clearResolvedRejection(driver.bankRejectedFields, driver.bankFieldRejectionReasons, ['PASSBOOK'])
      : undefined;

    await this.repository.completePassbookUpload(driverId, dto, sizeBytes, verificationReset);
  }

  async requestProfilePictureUpload(driverId: string, dto: RequestProfilePictureUploadDto): Promise<ProfilePictureUploadUrl> {
    const objectKey = `driver-profile-images/${driverId}/${randomUUID()}`;
    const upload = await this.profileImageStorage.createUploadUrl(objectKey, dto.contentType);
    return { objectKey, ...upload };
  }

  async completeProfilePictureUpload(driverId: string, dto: CompleteProfilePictureUploadDto): Promise<{ profileImageUrl: string }> {
    await this.requireDriver(driverId);
    const profileImageUrl = await verifyProfileImageUploadMetadata(driverId, dto, this.profileImageStorage);
    await this.repository.completeProfileImageUpload(driverId, dto.objectKey, profileImageUrl);
    return { profileImageUrl };
  }

  async getDocuments(driverId: string, documentType?: DriverDocumentType): Promise<DriverDocumentDetails[]> {
    await this.requireDriver(driverId);
    const documents = await this.repository.findDocuments(driverId);
    const required = documentType ? REQUIRED_DOCUMENTS.filter((item) => item.documentType === documentType) : REQUIRED_DOCUMENTS;
    return Promise.all(
      required.map(async ({ documentType: type, side }) => {
        const document = documents.find((item) => item.documentType === type && item.side === side);
        return this.toDocumentDetails(type, side, document);
      }),
    );
  }

  async requestDocumentUploadUrl(driverId: string, dto: RequestDocumentUploadDto): Promise<UploadUrlResult> {
    await this.ensureDocumentCanBeUpdated(driverId, dto.documentType, dto.side);
    this.validateDocumentContentType(dto.contentType);
    const side = this.resolveDocumentSide(dto.documentType, dto.side);
    const objectKey = `driver-documents/${driverId}/${dto.documentType}/${side}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    return { objectKey, ...upload };
  }

  async completeDocumentUpload(driverId: string, dto: CompleteDocumentUploadDto): Promise<CompleteDocumentUploadResult> {
    await this.ensureDocumentCanBeUpdated(driverId, dto.documentType, dto.side);
    this.validateDocumentContentType(dto.contentType);
    this.validateDocumentSize(dto.sizeBytes);
    const side = this.resolveDocumentSide(dto.documentType, dto.side);
    await verifyDocumentUploadMetadata(driverId, side, dto, this.storage, (size) => this.validateDocumentSize(size));

    await this.repository.completeDocumentUpload(driverId, dto.documentType, side, {
      objectKey: dto.objectKey,
      originalFileName: dto.originalFileName,
      contentType: dto.contentType,
      sizeBytes: dto.sizeBytes,
    });
    return { documentType: dto.documentType, side, status: 'PENDING_REVIEW' };
  }

  private async requireDriver(driverId: string) {
    const driver = await this.repository.findById(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    return driver;
  }

  private async resolveLocationDto(
    dto: Partial<UpdateDriverLocationDto>,
  ): Promise<Partial<UpdateDriverLocationDto>> {
    const regionIds = this.normalizeRegionIds(dto);
    if (regionIds.length === 0) return dto;
    if (!this.regions) {
      throw new BadRequestError('Region selection is not available');
    }

    const resolved = [];
    for (const id of regionIds) {
      const region = await this.regions.findById(id);
      if (!region || !region.isActive) {
        throw new BadRequestError('Selected region is invalid or inactive');
      }
      resolved.push(region);
    }

    const primary = resolved[0];
    return {
      ...dto,
      regionId: primary.id,
      regionIds: resolved.map((region) => region.id),
      zone: primary.name,
    };
  }

  private normalizeRegionIds(
    dto: Pick<UpdateDriverLocationDto, 'regionId' | 'regionIds'>,
  ): string[] {
    if (dto.regionIds && dto.regionIds.length > 0) {
      return [...new Set(dto.regionIds)];
    }
    if (dto.regionId) return [dto.regionId];
    return [];
  }

  private buildRejectedAccountUpdate(driver: DriverDetailsRecord, dto: UpdateDriverBankDetailsDto) {
    return buildRejectedBankAccountUpdate(driver, dto);
  }

  private clearResolvedRejection(
    rejectedFields: DriverBankRejectedField[],
    fieldRejectionReasons: DriverBankFieldRejectionReasons | null,
    resolvedFields: readonly DriverBankRejectedField[],
  ): {
    verificationStatus: DriverBankVerificationStatus;
    rejectedFields: DriverBankRejectedField[];
    rejectionReason: string | null;
    fieldRejectionReasons: DriverBankFieldRejectionReasons | null;
  } {
    return clearResolvedBankRejection(rejectedFields, fieldRejectionReasons, resolvedFields);
  }

  private async ensureDocumentCanBeUpdated(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide | undefined,
  ): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (driver.status === 'SUSPENDED') {
      throw new ConflictError('Documents cannot be updated while the account is suspended');
    }
    const resolvedSide = this.resolveDocumentSide(documentType, side);
    const existing = await this.repository.findDocument(driverId, documentType, resolvedSide);
    if (existing && !UPDATABLE_DOCUMENT_STATUSES.has(existing.status)) {
      throw new ConflictError('Only missing or rejected documents can be updated');
    }
  }

  private resolveDocumentSide(documentType: DriverDocumentType, side: DriverDocumentSide | undefined): DriverDocumentSide {
    return resolveDriverDocumentSide(documentType, side);
  }

  private validateDocumentContentType(contentType: string): void {
    assertValidDocumentContentType(contentType);
  }

  private validateDocumentSize(sizeBytes: number): void {
    assertValidDocumentSize(sizeBytes);
  }

  private async toDocumentDetails(
    documentType: DriverDocumentType,
    side: DriverDocumentDetails['side'],
    document?: DriverDetailsDocument,
  ): Promise<DriverDocumentDetails> {
    return mapToDriverDocumentDetails(this.storage, documentType, side, document);
  }
}
