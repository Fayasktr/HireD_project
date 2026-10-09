import { randomUUID } from 'node:crypto';
import { BadRequestError, ConflictError, NotFoundError } from '../../shared/errors/app.error.js';
import { IDriverOnboardingRepository } from './driver-onboarding.repository.js';
import { DriverDocumentStorage } from './s3-document-storage.service.js';
import { CompleteDocumentUploadDto, DRIVER_DOCUMENT_TYPES, DriverOnboardingStatus, UploadUrlRequest, UploadUrlResult } from './driver-onboarding.types.js';

const ALLOWED_CONTENT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;

export interface IDriverOnboardingService {
  requestUploadUrl(driverId: string, dto: UploadUrlRequest): Promise<UploadUrlResult>;
  completeUpload(driverId: string, dto: CompleteDocumentUploadDto): Promise<void>;
  getStatus(driverId: string): Promise<DriverOnboardingStatus>;
  submit(driverId: string): Promise<void>;
}

export class DriverOnboardingService implements IDriverOnboardingService {
  constructor(private readonly repository: IDriverOnboardingRepository, private readonly storage: DriverDocumentStorage) {}

  async requestUploadUrl(driverId: string, dto: UploadUrlRequest): Promise<UploadUrlResult> {
    this.validateContentType(dto.contentType);
    await this.ensureUploadAllowed(driverId);
    const objectKey = `driver-documents/${driverId}/${dto.documentType}/${randomUUID()}`;
    await this.repository.startDocumentUpload(driverId, dto.documentType, objectKey);
    const signedUrl = await this.storage.createUploadUrl(objectKey, dto.contentType);
    return { objectKey, ...signedUrl };
  }

  async completeUpload(driverId: string, dto: CompleteDocumentUploadDto): Promise<void> {
    this.validateContentType(dto.contentType);
    this.validateSize(dto.sizeBytes);
    await this.ensureUploadAllowed(driverId);
    const document = await this.repository.findDocument(driverId, dto.documentType);
    if (!document || document.status !== 'PENDING_UPLOAD' || document.objectKey !== dto.objectKey) {
      throw new ConflictError('No pending upload matches this document');
    }
    const metadata = await this.storage.getObjectMetadata(dto.objectKey);
    if (metadata.contentType !== dto.contentType) throw new BadRequestError('Uploaded file content type does not match the requested type');
    if (metadata.sizeBytes === undefined) throw new BadRequestError('Uploaded file size could not be verified');
    this.validateSize(metadata.sizeBytes);
    if (metadata.sizeBytes !== dto.sizeBytes) throw new BadRequestError('Uploaded file size does not match the submitted metadata');
    await this.repository.completeDocumentUpload(driverId, dto.documentType, dto);
  }

  async getStatus(driverId: string): Promise<DriverOnboardingStatus> {
    const driver = await this.requireDriver(driverId);
    const documents = await this.repository.findDocuments(driverId);
    return {
      driverId,
      status: driver.status,
      documents: DRIVER_DOCUMENT_TYPES.map((documentType) => {
        const document = documents.find((item) => item.documentType === documentType);
        return document
          ? { documentType, status: document.status, originalFileName: document.originalFileName, submittedAt: document.submittedAt, rejectionReason: document.rejectionReason }
          : { documentType, status: 'MISSING', originalFileName: null, submittedAt: null, rejectionReason: null };
      }),
    };
  }

  async submit(driverId: string): Promise<void> {
    await this.ensureUploadAllowed(driverId);
    const documents = await this.repository.findDocuments(driverId);
    const missing = DRIVER_DOCUMENT_TYPES.filter((documentType) => !documents.some((document) => document.documentType === documentType && document.status === 'UPLOADED'));
    if (missing.length > 0) throw new BadRequestError('All required documents must be uploaded before submission', { missingDocuments: missing });
    await this.repository.submitDocumentsForReview(driverId);
  }

  private async requireDriver(driverId: string) {
    const driver = await this.repository.findDriver(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    return driver;
  }

  private async ensureUploadAllowed(driverId: string): Promise<void> {
    const driver = await this.requireDriver(driverId);
    if (driver.status !== 'PENDING_ONBOARDING') throw new ConflictError('Documents cannot be changed while the driver is under review or inactive');
  }

  private validateContentType(contentType: string): void {
    if (!ALLOWED_CONTENT_TYPES.has(contentType)) throw new BadRequestError('Only PDF, JPEG, and PNG documents are allowed');
  }

  private validateSize(sizeBytes: number): void {
    if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
      throw new BadRequestError('Document must be between 1 byte and 10 MiB');
    }
  }
}
