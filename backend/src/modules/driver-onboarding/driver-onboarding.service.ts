import { randomUUID } from 'node:crypto';
import { BadRequestError, ConflictError, NotFoundError } from '../../shared/errors/app.error.js';
import { IDriverOnboardingRepository } from './driver-onboarding.repository.js';
import { DriverDocumentStorage } from './s3-document-storage.service.js';
import { CompleteDocumentUploadDto, DriverDocumentSide, DriverOnboardingStatus, REQUIRED_DOCUMENTS, UpdateDriverLocationDto, UpdateDriverVehicleDto, UploadUrlRequest, UploadUrlResult } from './driver-onboarding.types.js';
import { DriverSessionIssuer } from '../driver-auth/driver-session.service.js';

const ALLOWED_CONTENT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;

export interface IDriverOnboardingService {
  updateLocation(driverId: string, dto: UpdateDriverLocationDto): Promise<void>;
  updateVehicle(driverId: string, dto: UpdateDriverVehicleDto): Promise<void>;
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
    await this.repository.updateVehicle(driverId, { ...dto, vehicleModel: dto.vehicleModel || undefined });
  }

  async requestUploadUrl(driverId: string, dto: UploadUrlRequest): Promise<UploadUrlResult> {
    this.validateContentType(dto.contentType);
    const side = this.resolveSide(dto.documentType, dto.side);
    await this.ensureDocumentsCanBeChanged(driverId);
    const existingDocument = await this.repository.findDocument(driverId, dto.documentType, side);
    if (existingDocument?.status === 'APPROVED') throw new ConflictError('An approved document cannot be replaced');
    const objectKey = `driver-documents/${driverId}/${dto.documentType}/${side}/${randomUUID()}`;
    const upload = await this.storage.createUploadUrl(objectKey, dto.contentType);
    // S3 deletion is idempotent, including when a previous upload URL was never used.
    if (existingDocument) await this.storage.deleteObject(existingDocument.objectKey);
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

  async getStatus(driverId: string): Promise<DriverOnboardingStatus> {
    const driver = await this.requireDriver(driverId);
    const documents = await this.repository.findDocuments(driverId);
    const hasRejectedDocument = documents.some((document) => document.status === 'REJECTED');
    const allDocumentsApproved = REQUIRED_DOCUMENTS.every(({ documentType, side }) =>
      documents.some((document) => document.documentType === documentType && document.side === side && document.status === 'APPROVED'),
    );
    const activated = allDocumentsApproved && driver.status === 'PENDING_REVIEW' && await this.repository.activateDriver(driverId);
    const status = hasRejectedDocument ? 'REJECTED' : activated ? 'ACTIVE' : driver.status;
    const session = activated && this.sessionIssuer ? await this.sessionIssuer.issue(driverId, 'ACTIVE') : undefined;

    return {
      driverId,
      name: driver.fullName,
      status,
      nextStep: this.getNextStep(activated ? { ...driver, status: 'ACTIVE' } : driver),
      location: { district: driver.district, pincode: driver.pincode, locality: driver.locality },
      vehicle: { vehicleType: driver.vehicleType, vehicleNumber: driver.vehicleNumber, vehicleModel: driver.vehicleModel },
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

  private hasLocation(driver: Awaited<ReturnType<DriverOnboardingService['requireDriver']>>): boolean {
    return Boolean(driver.district && driver.pincode);
  }

  private hasVehicle(driver: Awaited<ReturnType<DriverOnboardingService['requireDriver']>>): boolean {
    return Boolean(driver.vehicleType && driver.vehicleNumber);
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
