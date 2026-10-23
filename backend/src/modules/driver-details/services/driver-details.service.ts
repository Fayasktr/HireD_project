import { BadRequestError, ConflictError, NotFoundError } from '../../../shared/errors/app.error.js';
import { randomUUID } from 'node:crypto';
import { DriverDocumentStorage } from '../../driver-onboarding/services/s3-document-storage.service.js';
import { DriverDocumentType, REQUIRED_DOCUMENTS } from '../../driver-onboarding/types/driver-onboarding.types.js';
import { IDriverDetailsRepository } from '../repositories/driver-details.repository.js';
import { CompleteProfilePictureUploadDto, DriverBankDetails, DriverDetailsDocument, DriverDocumentDetails, DriverPersonalInfo, DriverVehicleInfo, ProfilePictureUploadUrl, RequestProfilePictureUploadDto, UpdateDriverBankDetailsDto } from '../types/driver-details.types.js';
import { CompletePassbookUploadDto, UploadUrlResult } from '../../driver-onboarding/types/driver-onboarding.types.js';
import { DriverProfileImageStorage } from './s3-profile-image-storage.service.js';

const ALLOWED_PROFILE_IMAGE_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PROFILE_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;

export interface IDriverDetailsService {
  getPersonalInfo(driverId: string): Promise<DriverPersonalInfo>;
  getVehicleInfo(driverId: string): Promise<DriverVehicleInfo>;
  getBankDetails(driverId: string): Promise<DriverBankDetails>;
  updateBankDetails(driverId: string, dto: UpdateDriverBankDetailsDto): Promise<void>;
  requestProfilePictureUpload(driverId: string, dto: RequestProfilePictureUploadDto): Promise<ProfilePictureUploadUrl>;
  completeProfilePictureUpload(driverId: string, dto: CompleteProfilePictureUploadDto): Promise<{ profileImageUrl: string }>;
  requestPassbookUploadUrl(driverId: string, contentType: 'image/jpeg' | 'image/png'): Promise<UploadUrlResult>;
  completePassbookUpload(driverId: string, dto: CompletePassbookUploadDto): Promise<void>;
  getDocuments(driverId: string, documentType?: DriverDocumentType): Promise<DriverDocumentDetails[]>;
}

export class DriverDetailsService implements IDriverDetailsService {
  constructor(
    private readonly repository: IDriverDetailsRepository,
    private readonly storage: DriverDocumentStorage,
    private readonly profileImageStorage: DriverProfileImageStorage,
  ) {}

  async getPersonalInfo(driverId: string): Promise<DriverPersonalInfo> {
    const driver = await this.requireDriver(driverId);
    return { id: driver.id, driverCode: driver.driverCode, fullName: driver.fullName, email: driver.email, phone: driver.phone, status: driver.status, profileImageUrl: driver.profileImageUrl, createdAt: driver.createdAt, updatedAt: driver.updatedAt };
  }

  async getVehicleInfo(driverId: string): Promise<DriverVehicleInfo> {
    const driver = await this.requireDriver(driverId);
    return {
      location: { district: driver.district, pincode: driver.pincode, locality: driver.locality },
      vehicle: { vehicleType: driver.vehicleType, vehicleNumber: driver.vehicleNumber, vehicleModel: driver.vehicleModel },
    };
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
    return {
      accountHolderName: driver.bankAccountHolderName,
      accountNumberMasked: `${'X'.repeat(Math.max(0, driver.bankAccountNumber.length - 4))}${driver.bankAccountNumber.slice(-4)}`,
      ifscCode: driver.bankIfscCode,
      passbookImageUrl: view?.viewUrl ?? null,
    };
  }

  async updateBankDetails(driverId: string, dto: UpdateDriverBankDetailsDto): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (!driver.bankAccountHolderName || !driver.bankAccountNumber || !driver.bankIfscCode) {
      throw new NotFoundError('Bank details', driverId);
    }
    await this.repository.updateBankDetails(driverId, dto);
  }

  async requestPassbookUploadUrl(driverId: string, contentType: 'image/jpeg' | 'image/png'): Promise<UploadUrlResult> {
    await this.getBankDetails(driverId);
    const existing = (await this.repository.findDocuments(driverId)).find((document) => document.documentType === 'PASSBOOK' && document.side === 'SINGLE');
    const extension = contentType === 'image/png' ? 'png' : 'jpg';
    const objectKey = existing?.objectKey ?? `drivers/${driverId}/passbook/${randomUUID()}.${extension}`;
    const upload = await this.storage.createUploadUrl(objectKey, contentType);
    await this.repository.startPassbookUpload(driverId, objectKey);
    return { objectKey, ...upload };
  }

  async completePassbookUpload(driverId: string, dto: CompletePassbookUploadDto): Promise<void> {
    const passbook = (await this.repository.findDocuments(driverId)).find((document) =>
      document.documentType === 'PASSBOOK' && document.side === 'SINGLE',
    );
    if (!passbook || passbook.status !== 'PENDING_UPLOAD' || passbook.objectKey !== dto.objectKey) {
      throw new ConflictError('No pending passbook upload matches this object');
    }
    const metadata = await this.storage.getObjectMetadata(dto.objectKey);
    if (metadata.contentType !== dto.contentType) throw new BadRequestError('Uploaded file content type does not match the requested type');
    if (metadata.sizeBytes === undefined) throw new BadRequestError('Uploaded file size could not be verified');
    if (metadata.sizeBytes > 10 * 1024 * 1024) throw new BadRequestError('Passbook image must be no larger than 10 MB');
    await this.repository.completePassbookUpload(driverId, dto, metadata.sizeBytes);
  }

  async requestProfilePictureUpload(driverId: string, dto: RequestProfilePictureUploadDto): Promise<ProfilePictureUploadUrl> {
    await this.requireDriver(driverId);
    const objectKey = `driver-profile-images/${driverId}/${randomUUID()}`;
    const upload = await this.profileImageStorage.createUploadUrl(objectKey, dto.contentType);
    await this.repository.setPendingProfileImageObjectKey(driverId, objectKey);
    return { objectKey, ...upload };
  }

  async completeProfilePictureUpload(driverId: string, dto: CompleteProfilePictureUploadDto): Promise<{ profileImageUrl: string }> {
    const driver = await this.requireDriver(driverId);
    if (driver.pendingProfileImageObjectKey !== dto.objectKey) {
      throw new ConflictError('Profile picture upload is not pending for this driver');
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

  private async requireDriver(driverId: string) {
    const driver = await this.repository.findById(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    return driver;
  }

  private async toDocumentDetails(documentType: DriverDocumentType, side: DriverDocumentDetails['side'], document?: DriverDetailsDocument): Promise<DriverDocumentDetails> {
    if (!document) return { documentType, side, status: 'MISSING', originalFileName: null, contentType: null, sizeBytes: null, submittedAt: null, reviewedAt: null, rejectionReason: null, viewUrl: null, viewUrlExpiresAt: null };
    // A pending-upload record already has a driver-owned object key. Signing it lets a driver
    // view a file that reached S3 before the client completed its metadata confirmation.
    const view = await this.storage.createDownloadUrl(document.objectKey);
    return {
      documentType, side, status: document.status, originalFileName: document.originalFileName,
      contentType: document.contentType, sizeBytes: document.sizeBytes, submittedAt: document.submittedAt,
      reviewedAt: document.reviewedAt, rejectionReason: document.rejectionReason,
      viewUrl: view?.viewUrl ?? null, viewUrlExpiresAt: view?.expiresAt ?? null,
    };
  }
}
