import { NotFoundError } from '../../../shared/errors/app.error.js';
import { DriverDocumentStorage } from '../../driver-onboarding/services/s3-document-storage.service.js';
import { IDriverDetailsRepository } from '../repositories/driver-details.repository.js';
import { DriverDetails } from '../types/driver-details.types.js';

const VIEWABLE_DOCUMENT_STATUSES = new Set(['UPLOADED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED']);

export interface IDriverDetailsService {
  getMyDetails(driverId: string): Promise<DriverDetails>;
}

export class DriverDetailsService implements IDriverDetailsService {
  constructor(
    private readonly repository: IDriverDetailsRepository,
    private readonly storage: DriverDocumentStorage,
  ) {}

  async getMyDetails(driverId: string): Promise<DriverDetails> {
    const driver = await this.repository.findById(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    const documents = await this.repository.findDocuments(driverId);

    return {
      personal: {
        id: driver.id, driverCode: driver.driverCode, fullName: driver.fullName,
        email: driver.email, phone: driver.phone, status: driver.status,
        createdAt: driver.createdAt, updatedAt: driver.updatedAt,
      },
      location: { district: driver.district, pincode: driver.pincode, locality: driver.locality },
      vehicle: { vehicleType: driver.vehicleType, vehicleNumber: driver.vehicleNumber, vehicleModel: driver.vehicleModel },
      documents: await Promise.all(documents.map(async (document) => {
        const view = VIEWABLE_DOCUMENT_STATUSES.has(document.status)
          ? await this.storage.createDownloadUrl(document.objectKey)
          : null;
        return {
          documentType: document.documentType, side: document.side, status: document.status,
          originalFileName: document.originalFileName, contentType: document.contentType,
          sizeBytes: document.sizeBytes, submittedAt: document.submittedAt, reviewedAt: document.reviewedAt,
          rejectionReason: document.rejectionReason,
          viewUrl: view?.viewUrl ?? null, viewUrlExpiresAt: view?.expiresAt ?? null,
        };
      })),
    };
  }
}
