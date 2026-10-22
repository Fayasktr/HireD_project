import { describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../src/shared/errors/app.error.js';
import { IDriverDetailsRepository } from '../src/modules/driver-details/repositories/driver-details.repository.js';
import { DriverDetailsService } from '../src/modules/driver-details/services/driver-details.service.js';
import { DriverDocumentStorage } from '../src/modules/driver-onboarding/services/s3-document-storage.service.js';

function makeRepository(): IDriverDetailsRepository {
  return {
    findById: vi.fn().mockResolvedValue({
      id: 'driver-1', driverCode: 'DRV-1001', fullName: 'Driver Name', email: 'driver@example.test', phone: '+919876543210',
      status: 'ACTIVE', district: 'Ernakulam', pincode: '682030', locality: 'Kakkanad',
      vehicleType: 'SUV_XL', vehicleNumber: 'KL-07-AB-1234', vehicleModel: 'Toyota Innova Crysta',
      bankAccountHolderName: 'Driver Name', bankAccountNumber: '123456789012', bankIfscCode: 'TEST0123456',
      createdAt: new Date('2026-10-01T00:00:00.000Z'), updatedAt: new Date('2026-10-10T00:00:00.000Z'),
    }),
    findDocuments: vi.fn().mockResolvedValue([
      { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED', objectKey: 'driver-documents/driver-1/PAN/SINGLE/file', originalFileName: 'pan.pdf', contentType: 'application/pdf', sizeBytes: 1234, submittedAt: new Date(), reviewedAt: new Date(), rejectionReason: null },
      { documentType: 'PCC', side: 'SINGLE', status: 'PENDING_UPLOAD', objectKey: 'driver-documents/driver-1/PCC/SINGLE/file', originalFileName: null, contentType: null, sizeBytes: null, submittedAt: null, reviewedAt: null, rejectionReason: null },
      { documentType: 'PASSBOOK', side: 'SINGLE', status: 'APPROVED', objectKey: 'driver-documents/driver-1/PASSBOOK/SINGLE/file', originalFileName: 'passbook.jpg', contentType: 'image/jpeg', sizeBytes: 1234, submittedAt: new Date(), reviewedAt: new Date(), rejectionReason: null },
    ]),
    updateBankDetails: vi.fn(),
  };
}

function makeStorage(): DriverDocumentStorage {
  return {
    createUploadUrl: vi.fn(),
    createDownloadUrl: vi.fn().mockResolvedValue({ viewUrl: 'https://s3.example.test/view', expiresAt: '2026-10-20T00:00:00.000Z' }),
    getObjectMetadata: vi.fn(),
  };
}

describe('Driver details', () => {
  it('returns personal information and vehicle information from separate methods', async () => {
    const repository = makeRepository();
    const storage = makeStorage();
    const service = new DriverDetailsService(repository, storage);
    const personal = await service.getPersonalInfo('driver-1');
    const vehicle = await service.getVehicleInfo('driver-1');

    expect(personal).toMatchObject({ id: 'driver-1', fullName: 'Driver Name', email: 'driver@example.test', phone: '+919876543210', status: 'ACTIVE' });
    expect(vehicle.vehicle).toEqual({ vehicleType: 'SUV_XL', vehicleNumber: 'KL-07-AB-1234', vehicleModel: 'Toyota Innova Crysta' });
  });

  it('returns all required document slots and fresh signed URLs for every stored document', async () => {
    const storage = makeStorage();
    const result = await new DriverDetailsService(makeRepository(), storage).getDocuments('driver-1');

    expect(result).toHaveLength(6);
    expect(result.find((document) => document.documentType === 'PAN')).toMatchObject({ viewUrl: 'https://s3.example.test/view', viewUrlExpiresAt: '2026-10-20T00:00:00.000Z' });
    expect(result.find((document) => document.documentType === 'PCC')).toMatchObject({ status: 'PENDING_UPLOAD', viewUrl: 'https://s3.example.test/view', viewUrlExpiresAt: '2026-10-20T00:00:00.000Z' });
    expect(result.find((document) => document.documentType === 'AADHAAR' && document.side === 'FRONT')).toMatchObject({ status: 'MISSING', viewUrl: null });
    expect(storage.createDownloadUrl).toHaveBeenCalledTimes(2);
    expect(storage.createDownloadUrl).toHaveBeenCalledWith('driver-documents/driver-1/PAN/SINGLE/file');
    expect(storage.createDownloadUrl).toHaveBeenCalledWith('driver-documents/driver-1/PCC/SINGLE/file');
  });

  it('returns masked bank details and a signed private passbook URL', async () => {
    const storage = makeStorage();
    const result = await new DriverDetailsService(makeRepository(), storage).getBankDetails('driver-1');
    expect(result).toEqual({ accountHolderName: 'Driver Name', accountNumberMasked: 'XXXXXXXX9012', ifscCode: 'TEST0123456', passbookImageUrl: 'https://s3.example.test/view' });
    expect(storage.createDownloadUrl).toHaveBeenCalledWith('driver-documents/driver-1/PASSBOOK/SINGLE/file');
  });

  it('updates saved bank account fields without replacing the passbook', async () => {
    const repository = makeRepository();
    await new DriverDetailsService(repository, makeStorage()).updateBankDetails('driver-1', {
      accountHolderName: 'Updated Name', accountNumber: '987654321012', ifscCode: 'TEST0123456',
    });
    expect(repository.updateBankDetails).toHaveBeenCalledWith('driver-1', {
      accountHolderName: 'Updated Name', accountNumber: '987654321012', ifscCode: 'TEST0123456',
    });
  });

  it('returns both Aadhaar sides when only Aadhaar is requested', async () => {
    const result = await new DriverDetailsService(makeRepository(), makeStorage()).getDocuments('driver-1', 'AADHAAR');
    expect(result).toHaveLength(2);
    expect(result.map((document) => document.side)).toEqual(['FRONT', 'BACK']);
  });

  it('does not disclose details when the authenticated driver no longer exists', async () => {
    const repository = makeRepository();
    (repository.findById as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    await expect(new DriverDetailsService(repository, makeStorage()).getPersonalInfo('driver-1')).rejects.toBeInstanceOf(NotFoundError);
  });
});
