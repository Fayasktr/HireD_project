import { NotFoundError } from '../../../shared/errors/app.error.js';
import { DriverDocumentStorage } from '../../driver-onboarding/services/s3-document-storage.service.js';
import { DriverDocumentType, REQUIRED_DOCUMENTS } from '../../driver-onboarding/types/driver-onboarding.types.js';
import { IDriverDetailsRepository } from '../repositories/driver-details.repository.js';
import { DriverBankDetails, DriverDetailsDocument, DriverDocumentDetails, DriverPersonalInfo, DriverVehicleInfo, UpdateDriverBankDetailsDto } from '../types/driver-details.types.js';

export interface IDriverDetailsService {
  getPersonalInfo(driverId: string): Promise<DriverPersonalInfo>;
  getVehicleInfo(driverId: string): Promise<DriverVehicleInfo>;
  getBankDetails(driverId: string): Promise<DriverBankDetails>;
  updateBankDetails(driverId: string, dto: UpdateDriverBankDetailsDto): Promise<void>;
  getDocuments(driverId: string, documentType?: DriverDocumentType): Promise<DriverDocumentDetails[]>;
}

export class DriverDetailsService implements IDriverDetailsService {
  constructor(
    private readonly repository: IDriverDetailsRepository,
    private readonly storage: DriverDocumentStorage,
  ) {}

  async getPersonalInfo(driverId: string): Promise<DriverPersonalInfo> {
    const driver = await this.requireDriver(driverId);
    return { id: driver.id, driverCode: driver.driverCode, fullName: driver.fullName, email: driver.email, phone: driver.phone, status: driver.status, createdAt: driver.createdAt, updatedAt: driver.updatedAt };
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
