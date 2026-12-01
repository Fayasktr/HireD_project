import { randomUUID } from 'node:crypto';
import { BadRequestError, ConflictError, NotFoundError } from '../../../shared/errors/app.error.js';
import { IDriverOnboardingRepository } from '../repositories/driver-onboarding.repository.js';
import type { DriverDocumentStorage } from '../../../shared/storage/private-object-storage.js';
import { CompletePassbookUploadDto, DriverDocumentSide, REQUIRED_DOCUMENTS, UploadUrlResult } from '../../../shared/driver-documents/index.js';
import {
  DriverAddressResponseDto,
  UpsertDriverAddressDto,
  normalizeDriverAddressInput,
} from '../../../shared/driver-address/index.js';
import {
  CompleteDocumentUploadDto,
  DriverOnboardingStatus,
  DriverOperationalDetails,
  PatchDriverOperationalDetailsDto,
  UpdateDriverBankAccountDto,
  UpdateDriverLocationDto,
  UpdateDriverOperationalDetailsDto,
  UpdateDriverVehicleDto,
  UploadUrlRequest,
} from '../types/driver-onboarding.types.js';
import { DriverSessionIssuer } from '../../driver-auth/services/driver-session.service.js';
import type { IRegionRepository } from '../../regions/types/region.types.js';

const ALLOWED_CONTENT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
const PASSBOOK_DOCUMENT_TYPE = 'PASSBOOK' as const;

export interface IDriverOnboardingService {
  getAddress(driverId: string): Promise<DriverAddressResponseDto>;
  updateAddress(driverId: string, dto: UpsertDriverAddressDto): Promise<DriverAddressResponseDto>;
  updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<void>;
  /** Initial full replace of vehicle capabilities during onboarding (onboarding token). */
  updateVehicle(driverId: string, dto: UpdateDriverVehicleDto): Promise<void>;
  /** Combined location and vehicle capabilities operations */
  getOperationalDetails(driverId: string): Promise<DriverOperationalDetails>;
  updateOperationalDetails(driverId: string, dto: UpdateDriverOperationalDetailsDto): Promise<void>;
  patchOperationalDetails(driverId: string, dto: PatchDriverOperationalDetailsDto): Promise<void>;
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
    private readonly regions?: IRegionRepository,
  ) {}

  async getAddress(driverId: string): Promise<DriverAddressResponseDto> {
    await this.requireDriver(driverId);
    const address = await this.repository.findAddress(driverId);
    if (!address) {
      throw new NotFoundError('Residential address has not been saved yet.');
    }
    return address;
  }

  async updateAddress(driverId: string, dto: UpsertDriverAddressDto): Promise<DriverAddressResponseDto> {
    await this.ensureProfileCanBeChanged(driverId);
    return this.repository.upsertAddress(driverId, normalizeDriverAddressInput(dto));
  }

  async updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<void> {
    await this.ensureProfileCanBeChanged(driverId);
    await this.repository.updateLocation(driverId, await this.resolveLocationDto(dto));
  }

  async updateVehicle(driverId: string, dto: UpdateDriverVehicleDto): Promise<void> {
    await this.ensureProfileCanBeChanged(driverId);
    await this.repository.updateVehicle(driverId, dto);
  }

  async getOperationalDetails(driverId: string): Promise<DriverOperationalDetails> {
    const details = await this.repository.getOperationalDetails(driverId);
    if (!details) {
      throw new NotFoundError('Driver', driverId);
    }
    return details;
  }

  async updateOperationalDetails(driverId: string, dto: UpdateDriverOperationalDetailsDto): Promise<void> {
    await this.ensureProfileCanBeChanged(driverId);
    await this.repository.updateOperationalDetails(driverId, dto);
  }

  async patchOperationalDetails(driverId: string, dto: PatchDriverOperationalDetailsDto): Promise<void> {
    await this.ensureProfileCanBeChanged(driverId);
    await this.repository.patchOperationalDetails(driverId, dto);
  }

  async updateBankAccount(driverId: string, dto: UpdateDriverBankAccountDto): Promise<void> {
    await this.ensureBankDetailsCanBeChanged(driverId);
    const passbook = await this.repository.findDocument(driverId, PASSBOOK_DOCUMENT_TYPE, 'SINGLE');
    if (
      !passbook ||
      (passbook.status !== 'UPLOADED' && passbook.status !== 'RE_UPLOADED') ||
      passbook.objectKey !== dto.passbookObjectKey
    ) {
      throw new BadRequestError('A completed passbook upload is required before saving bank details');
    }
    await this.repository.updateBankAccount(driverId, dto);
  }

  async requestPassbookUploadUrl(driverId: string, contentType: 'image/jpeg' | 'image/png'): Promise<UploadUrlResult> {
    const extension = contentType === 'image/png' ? 'png' : 'jpg';
    const objectKey = `drivers/${driverId}/passbook/${randomUUID()}.${extension}`;
    const upload = await this.storage.createUploadUrl(objectKey, contentType);
    return { objectKey, ...upload };
  }

  async completePassbookUpload(driverId: string, dto: CompletePassbookUploadDto): Promise<void> {
    this.validatePassbookContentType(dto.contentType);
    await this.ensureBankDetailsCanBeChanged(driverId);
    if (!new RegExp(`^drivers/${driverId}/passbook/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(jpg|png)$`, 'i').test(dto.objectKey)) {
      throw new BadRequestError('Passbook object key does not belong to this driver');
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
    const objectKey = `driver-documents/${driverId}/${dto.documentType}/${side}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    return { objectKey, ...upload };
  }

  async completeUpload(driverId: string, dto: CompleteDocumentUploadDto): Promise<void> {
    this.validateContentType(dto.contentType);
    this.validateSize(dto.sizeBytes);
    await this.ensureDocumentsCanBeChanged(driverId);
    const side = this.resolveSide(dto.documentType, dto.side);
    const prefix = `driver-documents/${driverId}/${dto.documentType}/${side}/`;
    if (!dto.objectKey.startsWith(prefix) || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(dto.objectKey.slice(prefix.length))) {
      throw new BadRequestError('Document object key does not belong to this driver and document slot');
    }
    const document = await this.repository.findDocument(driverId, dto.documentType, side);
    if (document?.status === 'APPROVED') throw new ConflictError('An approved document cannot be replaced');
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
    const passbook = documents.find((document) => document.documentType === PASSBOOK_DOCUMENT_TYPE && document.side === 'SINGLE');
    const hasRejectedDocument = documents.some((document) => document.status === 'REJECTED');
    // Preserve prior behavior: status poll may activate and issue a session when KYC is complete.
    const activated = await this.activateIfEligible(driverId);
    const status = hasRejectedDocument ? 'REJECTED' : activated ? 'ACTIVE' : driver.status;
    const session = activated && this.sessionIssuer ? await this.sessionIssuer.issue(driverId, 'ACTIVE') : undefined;

    return {
      driverId,
      name: driver.fullName,
      status,
      addressCompleted: Boolean(driver.addressCompleted),
      nextStep: this.getNextStep(activated ? { ...driver, status: 'ACTIVE' } : driver),
      location: { zone: driver.zone },
      vehicle: {
        vehicleTypes: driver.vehicleTypes,
        fuelTypes: driver.fuelTypes,
        gearTypes: driver.gearTypes,
      },
      documents: REQUIRED_DOCUMENTS.map(({ documentType, side }) => {
        const document = documents.find((item) => item.documentType === documentType && item.side === side);
        return document
          ? { id: document.id, documentType, side, status: document.status, originalFileName: document.originalFileName, submittedAt: document.submittedAt, rejectionReason: document.rejectionReason }
          : { id: null, documentType, side, status: 'MISSING', originalFileName: null, submittedAt: null, rejectionReason: null };
      }),
      bankDocument: {
        id: passbook?.id ?? null,
        documentType: 'PASSBOOK',
        side: 'SINGLE',
        status: passbook?.status ?? 'MISSING',
        originalFileName: passbook?.originalFileName ?? null,
        submittedAt: passbook?.submittedAt ?? null,
        reviewedAt: passbook?.reviewedAt ?? null,
        rejectionReason: passbook?.rejectionReason ?? null,
      },
      ...session,
    };
  }

  async submit(driverId: string): Promise<void> {
    await this.ensureDocumentsCanBeChanged(driverId);
    const documents = await this.repository.findDocuments(driverId);
    const missing = REQUIRED_DOCUMENTS.filter(({ documentType, side }) => !documents.some((document) =>
      document.documentType === documentType
      && document.side === side
      && (document.status === 'UPLOADED' || document.status === 'RE_UPLOADED' || document.status === 'APPROVED'),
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
    const hasRegion = Boolean(driver.regionId) || (Array.isArray(driver.regionIds) && driver.regionIds.length > 0);
    return Boolean(driver.zone) && hasRegion;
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

  private async resolveLocationDto(dto: UpdateDriverLocationDto): Promise<UpdateDriverLocationDto> {
    const regionIds = this.normalizeRegionIds(dto);
    if (regionIds.length === 0) {
      throw new BadRequestError('At least one operating region is required');
    }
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

  private normalizeRegionIds(dto: Pick<UpdateDriverLocationDto, 'regionId' | 'regionIds'>): string[] {
    if (dto.regionIds && dto.regionIds.length > 0) {
      return [...new Set(dto.regionIds)];
    }
    if (dto.regionId) return [dto.regionId];
    return [];
  }
}
