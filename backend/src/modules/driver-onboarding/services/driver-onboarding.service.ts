import { randomUUID } from 'node:crypto';
import { BadRequestError, ConflictError, NotFoundError } from '../../../shared/errors/app.error.js';
import { IDriverOnboardingRepository } from '../repositories/driver-onboarding.repository.js';
import type { DriverDocumentStorage } from '../../../shared/storage/private-object-storage.js';
import { CompletePassbookUploadDto, DriverDocumentSide, REQUIRED_DOCUMENTS, UploadUrlResult } from '../../../shared/driver-documents/index.js';
import { CompleteDocumentUploadDto, DriverOnboardingStatus, UpdateDriverBankAccountDto, UpdateDriverLocationDto, UpdateDriverVehicleDto, UploadUrlRequest } from '../types/driver-onboarding.types.js';
import { DriverSessionIssuer } from '../../driver-auth/services/driver-session.service.js';

const ALLOWED_CONTENT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
const PASSBOOK_DOCUMENT_TYPE = 'PASSBOOK' as const;

export interface IDriverOnboardingService {
  updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<void>;
  /** Initial full replace of vehicle capabilities during onboarding (onboarding token). */
  updateVehicle(driverId: string, dto: UpdateDriverVehicleDto): Promise<void>;
  updateBankAccount(driverId: string, dto: UpdateDriverBankAccountDto): Promise<void>;
  requestPassbookUploadUrl(driverId: string, contentType: 'image/jpeg' | 'image/png'): Promise<UploadUrlResult>;
  completePassbookUpload(driverId: string, dto: CompletePassbookUploadDto): Promise<void>;
  requestUploadUrl(driverId: string, dto: UploadUrlRequest): Promise<UploadUrlResult>;
  completeUpload(driverId: string, dto: CompleteDocumentUploadDto): Promise<void>;
  getStatus(driverId: string): Promise<DriverOnboardingStatus>;
  submit(driverId: string): Promise<void>;
}

export class DriverOnboardingService implements IDriverOnboardingService {
  constructor(
    private readonly repository: IDriverOnboardingRepository,
    private readonly storage: DriverDocumentStorage,
    private readonly sessionIssuer?: DriverSessionIssuer,
  ) {}

  async updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<void> {
    const driver = await this.ensureProfileCanBeChanged(driverId);
    if (!this.hasVehicle(driver)) throw new BadRequestError('Vehicle details must be completed before location details');
    await this.repository.updateLocation(driverId, { ...dto, locality: dto.locality || undefined });
  }

  async updateVehicle(driverId: string, dto: UpdateDriverVehicleDto): Promise<void> {
    await this.ensureProfileCanBeChanged(driverId);
    await this.repository.updateVehicle(driverId, dto);
  }

  async updateBankAccount(driverId: string, dto: UpdateDriverBankAccountDto): Promise<void> {
    await this.ensureBankDetailsCanBeChanged(driverId);
    const passbook = await this.repository.findDocument(driverId, PASSBOOK_DOCUMENT_TYPE, 'SINGLE');
    if (!passbook || passbook.status !== 'UPLOADED' || passbook.objectKey !== dto.passbookObjectKey) {
      throw new BadRequestError('A completed passbook upload is required before saving bank details');
    }
    await this.repository.updateBankAccount(driverId, dto);
  }

  async requestPassbookUploadUrl(driverId: string, contentType: 'image/jpeg' | 'image/png'): Promise<UploadUrlResult> {
    await this.ensureBankDetailsCanBeChanged(driverId);
    const existing = await this.repository.findDocument(driverId, PASSBOOK_DOCUMENT_TYPE, 'SINGLE');
    const extension = contentType === 'image/png' ? 'png' : 'jpg';
    const objectKey = existing?.objectKey ?? `drivers/${driverId}/passbook/${randomUUID()}.${extension}`;
    const upload = await this.storage.createUploadUrl(objectKey, contentType);
    await this.repository.startDocumentUpload(driverId, PASSBOOK_DOCUMENT_TYPE, 'SINGLE', objectKey);
    return { objectKey, ...upload };
  }

  async completePassbookUpload(driverId: string, dto: CompletePassbookUploadDto): Promise<void> {
    this.validatePassbookContentType(dto.contentType);
    await this.ensureBankDetailsCanBeChanged(driverId);
    const passbook = await this.repository.findDocument(driverId, PASSBOOK_DOCUMENT_TYPE, 'SINGLE');
    if (!passbook || passbook.status !== 'PENDING_UPLOAD' || passbook.objectKey !== dto.objectKey) {
      throw new ConflictError('No pending passbook upload matches this object');
    }
    const metadata = await this.storage.getObjectMetadata(dto.objectKey);
    if (metadata.contentType !== dto.contentType) throw new BadRequestError('Uploaded file content type does not match the requested type');
    if (metadata.sizeBytes === undefined) throw new BadRequestError('Uploaded file size could not be verified');
    this.validateSize(metadata.sizeBytes);
    await this.repository.completeDocumentUpload(driverId, PASSBOOK_DOCUMENT_TYPE, 'SINGLE', { ...dto, sizeBytes: metadata.sizeBytes });
  }

  async requestUploadUrl(driverId: string, dto: UploadUrlRequest): Promise<UploadUrlResult> {
    this.validateContentType(dto.contentType);
    const side = this.resolveSide(dto.documentType, dto.side);
    await this.ensureDocumentsCanBeChanged(driverId);
    const existingDocument = await this.repository.findDocument(driverId, dto.documentType, side);
    if (existingDocument?.status === 'APPROVED') throw new ConflictError('An approved document cannot be replaced');
    // Reuse the existing key so the direct S3 upload overwrites the prior file in place.
    const objectKey = existingDocument?.objectKey ?? `driver-documents/${driverId}/${dto.documentType}/${side}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    await this.repository.startDocumentUpload(driverId, dto.documentType, side, objectKey);
    return { objectKey, ...upload };
  }

  async completeUpload(driverId: string, dto: CompleteDocumentUploadDto): Promise<void> {
    this.validateContentType(dto.contentType);
    this.validateSize(dto.sizeBytes);
    await this.ensureDocumentsCanBeChanged(driverId);
    const side = this.resolveSide(dto.documentType, dto.side);
    const document = await this.repository.findDocument(driverId, dto.documentType, side);
    if (!document || document.status !== 'PENDING_UPLOAD' || document.objectKey !== dto.objectKey) {
      throw new ConflictError('No pending upload matches this document');
    }
    const metadata = await this.storage.getObjectMetadata(dto.objectKey);
    if (metadata.contentType !== dto.contentType) throw new BadRequestError('Uploaded file content type does not match the requested type');
    if (metadata.sizeBytes === undefined) throw new BadRequestError('Uploaded file size could not be verified');
    this.validateSize(metadata.sizeBytes);
    if (metadata.sizeBytes !== dto.sizeBytes) throw new BadRequestError('Uploaded file size does not match the submitted metadata');
    await this.repository.completeDocumentUpload(driverId, dto.documentType, side, dto);
  }

  /**
   * Activates a driver when all documents are approved and status is PENDING_REVIEW.
   * Extracted from getStatus for SRP; still invoked by getStatus to preserve existing client flow.
   */
  async activateIfEligible(driverId: string): Promise<boolean> {
    const driver = await this.requireDriver(driverId);
    const documents = await this.repository.findDocuments(driverId);
    const allDocumentsApproved = REQUIRED_DOCUMENTS.every(({ documentType, side }) =>
      documents.some((document) => document.documentType === documentType && document.side === side && document.status === 'APPROVED'),
    );
    if (!allDocumentsApproved || driver.status !== 'PENDING_REVIEW') return false;
    return this.repository.activateDriver(driverId);
  }

  async getStatus(driverId: string): Promise<DriverOnboardingStatus> {
    const driver = await this.requireDriver(driverId);
    const documents = await this.repository.findDocuments(driverId);
    const hasRejectedDocument = documents.some((document) => document.status === 'REJECTED');
    // Preserve prior behavior: status poll may activate and issue a session when KYC is complete.
    const activated = await this.activateIfEligible(driverId);
    const status = hasRejectedDocument ? 'REJECTED' : activated ? 'ACTIVE' : driver.status;
    const session = activated && this.sessionIssuer ? await this.sessionIssuer.issue(driverId, 'ACTIVE') : undefined;

    return {
      driverId,
      name: driver.fullName,
      status,
      nextStep: this.getNextStep(activated ? { ...driver, status: 'ACTIVE' } : driver),
      location: { district: driver.district, pincode: driver.pincode, locality: driver.locality },
      vehicle: {
        vehicleTypes: driver.vehicleTypes,
        fuelTypes: driver.fuelTypes,
        gearTypes: driver.gearTypes,
      },
      documents: REQUIRED_DOCUMENTS.map(({ documentType, side }) => {
        const document = documents.find((item) => item.documentType === documentType && item.side === side);
        return document
          ? { documentType, side, status: document.status, originalFileName: document.originalFileName, submittedAt: document.submittedAt, rejectionReason: document.rejectionReason }
          : { documentType, side, status: 'MISSING', originalFileName: null, submittedAt: null, rejectionReason: null };
      }),
      ...session,
    };
  }

  async submit(driverId: string): Promise<void> {
    await this.ensureDocumentsCanBeChanged(driverId);
    const documents = await this.repository.findDocuments(driverId);
    const missing = REQUIRED_DOCUMENTS.filter(({ documentType, side }) => !documents.some((document) =>
      document.documentType === documentType
      && document.side === side
      && (document.status === 'UPLOADED' || document.status === 'APPROVED'),
    ));
    if (missing.length > 0) throw new BadRequestError('All required documents must be uploaded before submission', { missingDocuments: missing });
    await this.repository.submitDocumentsForReview(driverId);
  }

  private async requireDriver(driverId: string) {
    const driver = await this.repository.findDriver(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    return driver;
  }

  private async ensureDocumentsCanBeChanged(driverId: string): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (driver.status !== 'PENDING_ONBOARDING' && driver.status !== 'PENDING_REVIEW') {
      throw new ConflictError('Documents cannot be changed after onboarding is complete or suspended');
    }
    if (!this.hasLocation(driver) || !this.hasVehicle(driver)) {
      throw new ConflictError('Vehicle and location details must be completed before uploading documents');
    }
  }

  private async ensureProfileCanBeChanged(driverId: string) {
    const driver = await this.requireDriver(driverId);
    if (driver.status !== 'PENDING_ONBOARDING') throw new ConflictError('Onboarding details cannot be changed while the driver is under review or inactive');
    return driver;
  }

  private async ensureBankDetailsCanBeChanged(driverId: string): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (driver.status !== 'PENDING_ONBOARDING' && driver.status !== 'PENDING_REVIEW') {
      throw new ConflictError('Bank details cannot be changed after onboarding is complete or suspended');
    }
  }

  private hasLocation(driver: Awaited<ReturnType<DriverOnboardingService['requireDriver']>>): boolean {
    return Boolean(driver.district && driver.pincode);
  }

  private hasVehicle(driver: Awaited<ReturnType<DriverOnboardingService['requireDriver']>>): boolean {
    return driver.vehicleTypes.length > 0 && driver.fuelTypes.length > 0 && driver.gearTypes.length > 0;
  }

  private getNextStep(driver: Awaited<ReturnType<DriverOnboardingService['requireDriver']>>): DriverOnboardingStatus['nextStep'] {
    if (driver.status === 'PENDING_REVIEW') return 'UNDER_REVIEW';
    if (driver.status !== 'PENDING_ONBOARDING') return 'COMPLETE';
    if (!this.hasVehicle(driver)) return 'VEHICLE';
    if (!this.hasLocation(driver)) return 'LOCATION';
    return 'UPLOAD_DOCUMENTS';
  }

  private validateContentType(contentType: string): void {
    if (!ALLOWED_CONTENT_TYPES.has(contentType)) throw new BadRequestError('Only PDF, JPEG, and PNG documents are allowed');
  }

  private validateSize(sizeBytes: number): void {
    if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
      throw new BadRequestError('Document must be between 1 byte and 10 MiB');
    }
  }

  private validatePassbookContentType(contentType: string): asserts contentType is 'image/jpeg' | 'image/png' {
    if (contentType !== 'image/jpeg' && contentType !== 'image/png') throw new BadRequestError('Only JPEG and PNG passbook images are allowed');
  }

  private resolveSide(documentType: UploadUrlRequest['documentType'], side: DriverDocumentSide | undefined): DriverDocumentSide {
    const requiresBothSides = documentType === 'AADHAAR' || documentType === 'DRIVING_LICENCE';
    if (requiresBothSides && (side !== 'FRONT' && side !== 'BACK')) {
      throw new BadRequestError(`${documentType === 'AADHAAR' ? 'Aadhaar' : 'Driving licence'} requires a FRONT and BACK upload`);
    }
    if (!requiresBothSides && side !== undefined && side !== 'SINGLE') {
      throw new BadRequestError(`${documentType} only accepts one upload`);
    }
    return requiresBothSides ? side! : 'SINGLE';
  }
}
