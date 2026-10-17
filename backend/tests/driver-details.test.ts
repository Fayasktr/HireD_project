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
      createdAt: new Date('2026-10-01T00:00:00.000Z'), updatedAt: new Date('2026-10-10T00:00:00.000Z'),
    }),
    findDocuments: vi.fn().mockResolvedValue([
      { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED', objectKey: 'driver-documents/driver-1/PAN/SINGLE/file', originalFileName: 'pan.pdf', contentType: 'application/pdf', sizeBytes: 1234, submittedAt: new Date(), reviewedAt: new Date(), rejectionReason: null },
      { documentType: 'PCC', side: 'SINGLE', status: 'PENDING_UPLOAD', objectKey: 'driver-documents/driver-1/PCC/SINGLE/file', originalFileName: null, contentType: null, sizeBytes: null, submittedAt: null, reviewedAt: null, rejectionReason: null },
    ]),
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
  it('returns the authenticated driver profile, vehicle, and signed URLs only for uploaded documents', async () => {
    const repository = makeRepository();
    const storage = makeStorage();
    const result = await new DriverDetailsService(repository, storage).getMyDetails('driver-1');

    expect(result.personal).toMatchObject({ id: 'driver-1', fullName: 'Driver Name', email: 'driver@example.test', phone: '+919876543210', status: 'ACTIVE' });
    expect(result.vehicle).toEqual({ vehicleType: 'SUV_XL', vehicleNumber: 'KL-07-AB-1234', vehicleModel: 'Toyota Innova Crysta' });
    expect(result.documents[0]).toMatchObject({ documentType: 'PAN', viewUrl: 'https://s3.example.test/view', viewUrlExpiresAt: '2026-10-20T00:00:00.000Z' });
    expect(result.documents[1]).toMatchObject({ documentType: 'PCC', viewUrl: null, viewUrlExpiresAt: null });
    expect(storage.createDownloadUrl).toHaveBeenCalledTimes(1);
    expect(storage.createDownloadUrl).toHaveBeenCalledWith('driver-documents/driver-1/PAN/SINGLE/file');
  });

  it('does not disclose details when the authenticated driver no longer exists', async () => {
    const repository = makeRepository();
    (repository.findById as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    await expect(new DriverDetailsService(repository, makeStorage()).getMyDetails('driver-1')).rejects.toBeInstanceOf(NotFoundError);
  });
});
