import { BadRequestError, ConflictError, NotFoundError } from '../../../shared/errors/app.error.js';
import { randomUUID } from 'node:crypto';
import type { DriverDocumentStorage } from '../../../shared/storage/private-object-storage.js';
import {
  CompletePassbookUploadDto,
  DriverDocumentSide,
  DriverDocumentType,
  REQUIRED_DOCUMENTS,
  UploadUrlResult,
} from '../../../shared/driver-documents/index.js';
import {
  ACCOUNT_BANK_REJECTED_FIELDS,
  DriverBankFieldRejectionReasons,
  DriverBankRejectedField,
  DriverBankVerificationStatus,
} from '../../../shared/driver-bank/index.js';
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
  DriverOperationalDetails,
  PatchDriverOperationalDetailsDto,
  UpdateDriverLocationDto,
  UpdateDriverOperationalDetailsDto,
  UpdateDriverVehicleDto,
} from '../../driver-onboarding/types/driver-onboarding.types.js';
import { DriverProfileImageStorage } from './s3-profile-image-storage.service.js';

const ALLOWED_PROFILE_IMAGE_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PROFILE_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ALLOWED_DOCUMENT_CONTENT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
const UPDATABLE_DOCUMENT_STATUSES = new Set(['REJECTED', 'PENDING_UPLOAD']);

export interface IDriverDetailsService {
  getPersonalInfo(driverId: string): Promise<DriverPersonalInfo>;
  getVehicleInfo(driverId: string): Promise<DriverVehicleInfo>;
  getOperationalDetails(driverId: string): Promise<DriverOperationalDetails>;
  updateOperationalDetails(driverId: string, dto: UpdateDriverOperationalDetailsDto): Promise<void>;
  patchOperationalDetails(driverId: string, dto: PatchDriverOperationalDetailsDto): Promise<void>;
  getLocation(driverId: string): Promise<{ zone: string | null }>;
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
  ) {}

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
      profileImageUrl: driver.profileImageUrl,
      createdAt: driver.createdAt,
      updatedAt: driver.updatedAt,
    };
  }

  async getVehicleInfo(driverId: string): Promise<DriverVehicleInfo> {
    const driver = await this.requireDriver(driverId);
    return {
      location: { zone: driver.zone },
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
    const data: any = {};
    if (dto.zone !== undefined) data.zone = dto.zone;
    if (dto.vehicleTypes !== undefined) data.vehicleTypes = dto.vehicleTypes;
    if (dto.fuelTypes !== undefined) data.fuelTypes = dto.fuelTypes;
    if (dto.gearTypes !== undefined) data.gearTypes = dto.gearTypes;
    await this.repository.updateOperationalDetails(driverId, data);
  }

  async getLocation(driverId: string): Promise<{ zone: string | null }> {
    const driver = await this.requireDriver(driverId);
    return {
      zone: driver.zone,
    };
  }

  async updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (driver.status === 'SUSPENDED') {
      throw new ConflictError('Suspended drivers cannot update service location');
    }
    await this.repository.updateOperationalDetails(driverId, {
      zone: dto.zone,
    });
  }

  async patchLocation(driverId: string, dto: Partial<UpdateDriverLocationDto>): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (driver.status === 'SUSPENDED') {
      throw new ConflictError('Suspended drivers cannot update service location');
    }
    const data: any = {};
    if (dto.zone !== undefined) data.zone = dto.zone;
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
    const passbook = (await this.repository.findDocuments(driverId)).find((document) =>
      document.documentType === 'PASSBOOK' && document.side === 'SINGLE' && document.status !== 'PENDING_UPLOAD',
    );
    const view = passbook ? await this.storage.createDownloadUrl(passbook.objectKey) : null;
    const verificationStatus = driver.bankVerificationStatus ?? 'PENDING_REVIEW';
    const rejectedFields = verificationStatus === 'REJECTED' ? driver.bankRejectedFields : [];
    return {
      accountHolderName: driver.bankAccountHolderName,
      accountNumberMasked: `${'X'.repeat(Math.max(0, driver.bankAccountNumber.length - 4))}${driver.bankAccountNumber.slice(-4)}`,
      ifscCode: driver.bankIfscCode,
      passbookImageUrl: view?.viewUrl ?? null,
      verificationStatus,
      rejectedFields,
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
    if (!driver.bankAccountHolderName || !driver.bankAccountNumber || !driver.bankIfscCode) {
      throw new NotFoundError('Bank details', driverId);
    }
    if (driver.bankVerificationStatus === 'REJECTED' && !driver.bankRejectedFields.includes('PASSBOOK')) {
      throw new ConflictError('Passbook can only be replaced when it was rejected');
    }
    if (!new RegExp(`^drivers/${driverId}/passbook/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(jpg|png)$`, 'i').test(dto.objectKey)) {
      throw new BadRequestError('Passbook object key does not belong to this driver');
    }
    const metadata = await this.storage.getObjectMetadata(dto.objectKey);
    if (metadata.contentType !== dto.contentType) throw new BadRequestError('Uploaded file content type does not match the requested type');
    if (metadata.sizeBytes === undefined) throw new BadRequestError('Uploaded file size could not be verified');
    if (metadata.sizeBytes > 10 * 1024 * 1024) throw new BadRequestError('Passbook image must be no larger than 10 MB');

    let verificationReset: Pick<
      UpdateDriverBankDetailsPersistence,
      'verificationStatus' | 'rejectedFields' | 'rejectionReason' | 'fieldRejectionReasons'
    > | undefined;
    if (driver.bankVerificationStatus === 'REJECTED') {
      verificationReset = this.clearResolvedRejection(driver.bankRejectedFields, driver.bankFieldRejectionReasons, ['PASSBOOK']);
    }

    await this.repository.completePassbookUpload(driverId, dto, metadata.sizeBytes, verificationReset);
  }

  async requestProfilePictureUpload(driverId: string, dto: RequestProfilePictureUploadDto): Promise<ProfilePictureUploadUrl> {
    const objectKey = `driver-profile-images/${driverId}/${randomUUID()}`;
    const upload = await this.profileImageStorage.createUploadUrl(objectKey, dto.contentType);
    return { objectKey, ...upload };
  }

  async completeProfilePictureUpload(driverId: string, dto: CompleteProfilePictureUploadDto): Promise<{ profileImageUrl: string }> {
    await this.requireDriver(driverId);
    if (!new RegExp(`^driver-profile-images/${driverId}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`, 'i').test(dto.objectKey)) {
      throw new BadRequestError('Profile picture object key does not belong to this driver');
    }
    const metadata = await this.profileImageStorage.getObjectMetadata(dto.objectKey);
    if (!metadata.contentType || !ALLOWED_PROFILE_IMAGE_CONTENT_TYPES.has(metadata.contentType.toLowerCase())) {
      throw new BadRequestError('Profile picture must be a JPEG, PNG, or WebP image');
    }
    if (!metadata.sizeBytes || metadata.sizeBytes > MAX_PROFILE_IMAGE_SIZE_BYTES) {
      throw new BadRequestError('Profile picture must be no larger than 5 MB');
    }
    const profileImageUrl = this.profileImageStorage.getPublicUrl(dto.objectKey);
    await this.repository.completeProfileImageUpload(driverId, dto.objectKey, profileImageUrl);
    return { profileImageUrl };
  }

  async getDocuments(driverId: string, documentType?: DriverDocumentType): Promise<DriverDocumentDetails[]> {
    await this.requireDriver(driverId);
    const documents = await this.repository.findDocuments(driverId);
    const required = documentType ? REQUIRED_DOCUMENTS.filter((item) => item.documentType === documentType) : REQUIRED_DOCUMENTS;
    return Promise.all(required.map(async ({ documentType: type, side }) => {
      const document = documents.find((item) => item.documentType === type && item.side === side);
      return this.toDocumentDetails(type, side, document);
    }));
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
    const prefix = `driver-documents/${driverId}/${dto.documentType}/${side}/`;
    if (
      !dto.objectKey.startsWith(prefix)
      || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(dto.objectKey.slice(prefix.length))
    ) {
      throw new BadRequestError('Document object key does not belong to this driver and document slot');
    }
    const metadata = await this.storage.getObjectMetadata(dto.objectKey);
    if (metadata.contentType !== dto.contentType) {
      throw new BadRequestError('Uploaded file content type does not match the requested type');
    }
    if (metadata.sizeBytes === undefined) {
      throw new BadRequestError('Uploaded file size could not be verified');
    }
    this.validateDocumentSize(metadata.sizeBytes);
    if (metadata.sizeBytes !== dto.sizeBytes) {
      throw new BadRequestError('Uploaded file size does not match the submitted metadata');
    }
    await this.repository.completeDocumentUpload(driverId, dto.documentType, side, {
      objectKey: dto.objectKey,
      originalFileName: dto.originalFileName,
      contentType: dto.contentType,
      sizeBytes: dto.sizeBytes,
    });
    return {
      documentType: dto.documentType,
      side,
      status: 'PENDING_REVIEW',
    };
  }

  private async requireDriver(driverId: string) {
    const driver = await this.repository.findById(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    return driver;
  }

  private buildRejectedAccountUpdate(
    driver: DriverDetailsRecord,
    dto: UpdateDriverBankDetailsDto,
  ): Pick<
    UpdateDriverBankDetailsPersistence,
    'accountHolderName' | 'accountNumber' | 'ifscCode' | 'verificationStatus' | 'rejectedFields' | 'rejectionReason' | 'fieldRejectionReasons'
  > {
    const rejected = new Set(driver.bankRejectedFields);
    const currentByField: Record<(typeof ACCOUNT_BANK_REJECTED_FIELDS)[number], string> = {
      ACCOUNT_HOLDER_NAME: driver.bankAccountHolderName!,
      ACCOUNT_NUMBER: driver.bankAccountNumber!,
      IFSC_CODE: driver.bankIfscCode!,
    };
    const nextByField: Record<(typeof ACCOUNT_BANK_REJECTED_FIELDS)[number], string> = {
      ACCOUNT_HOLDER_NAME: dto.accountHolderName,
      ACCOUNT_NUMBER: dto.accountNumber,
      IFSC_CODE: dto.ifscCode,
    };

    for (const field of ACCOUNT_BANK_REJECTED_FIELDS) {
      const changed = nextByField[field] !== currentByField[field];
      if (changed && !rejected.has(field)) {
        throw new ConflictError(`Only rejected bank fields can be updated while verification is REJECTED (${field})`);
      }
    }

    const accountRejected = ACCOUNT_BANK_REJECTED_FIELDS.filter((field) => rejected.has(field));
    if (accountRejected.length === 0) {
      throw new ConflictError('No rejected account fields available to update; replace the passbook if it was rejected');
    }

    for (const field of accountRejected) {
      if (nextByField[field] === currentByField[field]) {
        throw new BadRequestError(`Rejected field ${field} must be updated before resubmitting`);
      }
    }

    const resolved = this.clearResolvedRejection(
      driver.bankRejectedFields,
      driver.bankFieldRejectionReasons,
      accountRejected,
    );

    return {
      accountHolderName: dto.accountHolderName,
      accountNumber: dto.accountNumber,
      ifscCode: dto.ifscCode,
      ...resolved,
    };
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
    const resolved = new Set(resolvedFields);
    const remaining = rejectedFields.filter((field) => !resolved.has(field));
    let remainingReasons: DriverBankFieldRejectionReasons | null = null;
    if (fieldRejectionReasons) {
      const next: DriverBankFieldRejectionReasons = {};
      for (const [field, reason] of Object.entries(fieldRejectionReasons) as Array<
        [DriverBankRejectedField, string]
      >) {
        if (!resolved.has(field)) next[field] = reason;
      }
      remainingReasons = Object.keys(next).length > 0 ? next : null;
    }

    if (remaining.length === 0) {
      return {
        verificationStatus: 'PENDING_REVIEW',
        rejectedFields: [],
        rejectionReason: null,
        fieldRejectionReasons: null,
      };
    }

    return {
      verificationStatus: 'REJECTED',
      rejectedFields: remaining,
      rejectionReason: remaining.map((field) => remainingReasons?.[field] ?? field).join('; '),
      fieldRejectionReasons: remainingReasons,
    };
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
    if (!existing) return;
    if (!UPDATABLE_DOCUMENT_STATUSES.has(existing.status)) {
      throw new ConflictError('Only missing or rejected documents can be updated');
    }
  }

  private resolveDocumentSide(
    documentType: DriverDocumentType,
    side: DriverDocumentSide | undefined,
  ): DriverDocumentSide {
    const requiresBothSides = documentType === 'AADHAAR' || documentType === 'DRIVING_LICENCE';
    if (requiresBothSides && side !== 'FRONT' && side !== 'BACK') {
      throw new BadRequestError(
        `${documentType === 'AADHAAR' ? 'Aadhaar' : 'Driving licence'} requires a FRONT and BACK upload`,
      );
    }
    if (!requiresBothSides && side !== undefined && side !== 'SINGLE') {
      throw new BadRequestError(`${documentType} only accepts one upload`);
    }
    return requiresBothSides ? side! : 'SINGLE';
  }

  private validateDocumentContentType(contentType: string): void {
    if (!ALLOWED_DOCUMENT_CONTENT_TYPES.has(contentType)) {
      throw new BadRequestError('Only PDF, JPEG, and PNG documents are allowed');
    }
  }

  private validateDocumentSize(sizeBytes: number): void {
    if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
      throw new BadRequestError('Document must be between 1 byte and 10 MiB');
    }
  }

  private async toDocumentDetails(documentType: DriverDocumentType, side: DriverDocumentDetails['side'], document?: DriverDetailsDocument): Promise<DriverDocumentDetails> {
    if (!document) return { documentType, side, status: 'MISSING', originalFileName: null, contentType: null, sizeBytes: null, submittedAt: null, reviewedAt: null, rejectionReason: null, viewUrl: null, viewUrlExpiresAt: null };
    const view = await this.storage.createDownloadUrl(document.objectKey);
    return {
      documentType, side, status: document.status, originalFileName: document.originalFileName,
      contentType: document.contentType, sizeBytes: document.sizeBytes, submittedAt: document.submittedAt,
      reviewedAt: document.reviewedAt, rejectionReason: document.rejectionReason,
      viewUrl: view?.viewUrl ?? null, viewUrlExpiresAt: view?.expiresAt ?? null,
    };
  }
}
