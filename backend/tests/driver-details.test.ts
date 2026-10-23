import { describe, expect, it, vi } from 'vitest';
import { NotFoundError } from '../src/shared/errors/app.error.js';
import { IDriverDetailsRepository } from '../src/modules/driver-details/repositories/driver-details.repository.js';
import { DriverDetailsService } from '../src/modules/driver-details/services/driver-details.service.js';
import { DriverDocumentStorage } from '../src/modules/driver-onboarding/services/s3-document-storage.service.js';
import { DriverProfileImageStorage } from '../src/modules/driver-details/services/s3-profile-image-storage.service.js';

function makeRepository(): IDriverDetailsRepository {
  return {
    findById: vi.fn().mockResolvedValue({
      id: 'driver-1', driverCode: 'DRV-1001', fullName: 'Driver Name', email: 'driver@example.test', phone: '+919876543210',
      status: 'ACTIVE', district: 'Ernakulam', pincode: '682030', locality: 'Kakkanad',
      vehicleType: 'TRAVELLER', vehicleNumber: 'KL-07-AB-1234', vehicleModel: 'Toyota Innova Crysta',
      bankAccountHolderName: 'Driver Name', bankAccountNumber: '123456789012', bankIfscCode: 'TEST0123456',
      profileImageObjectKey: null, profileImageUrl: null, pendingProfileImageObjectKey: null,
      createdAt: new Date('2026-10-01T00:00:00.000Z'), updatedAt: new Date('2026-10-10T00:00:00.000Z'),
    }),
    findDocuments: vi.fn().mockResolvedValue([
      { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED', objectKey: 'driver-documents/driver-1/PAN/SINGLE/file', originalFileName: 'pan.pdf', contentType: 'application/pdf', sizeBytes: 1234, submittedAt: new Date(), reviewedAt: new Date(), rejectionReason: null },
      { documentType: 'PCC', side: 'SINGLE', status: 'PENDING_UPLOAD', objectKey: 'driver-documents/driver-1/PCC/SINGLE/file', originalFileName: null, contentType: null, sizeBytes: null, submittedAt: null, reviewedAt: null, rejectionReason: null },
      { documentType: 'PASSBOOK', side: 'SINGLE', status: 'APPROVED', objectKey: 'driver-documents/driver-1/PASSBOOK/SINGLE/file', originalFileName: 'passbook.jpg', contentType: 'image/jpeg', sizeBytes: 1234, submittedAt: new Date(), reviewedAt: new Date(), rejectionReason: null },
    ]),
    updateBankDetails: vi.fn(),
    setPendingProfileImageObjectKey: vi.fn(),
    completeProfileImageUpload: vi.fn(),
    startPassbookUpload: vi.fn(),
    completePassbookUpload: vi.fn(),
  };
}

function makeProfileImageStorage(): DriverProfileImageStorage {
  return {
    createUploadUrl: vi.fn().mockResolvedValue({ uploadUrl: 'https://s3.example.test/upload', expiresAt: '2026-10-20T00:00:00.000Z' }),
    getObjectMetadata: vi.fn().mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 1024 }),
    getPublicUrl: vi.fn().mockReturnValue('https://hired-driver-profile.s3.example.test/driver-profile-images/driver-1/image'),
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
    const service = new DriverDetailsService(repository, storage, makeProfileImageStorage());
    const personal = await service.getPersonalInfo('driver-1');
    const vehicle = await service.getVehicleInfo('driver-1');

    expect(personal).toMatchObject({ id: 'driver-1', fullName: 'Driver Name', email: 'driver@example.test', phone: '+919876543210', status: 'ACTIVE' });
    expect(vehicle.vehicle).toEqual({ vehicleType: 'TRAVELLER', vehicleNumber: 'KL-07-AB-1234', vehicleModel: 'Toyota Innova Crysta' });
  });

  it('returns all required document slots and fresh signed URLs for every stored document', async () => {
    const storage = makeStorage();
    const result = await new DriverDetailsService(makeRepository(), storage, makeProfileImageStorage()).getDocuments('driver-1');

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
    const result = await new DriverDetailsService(makeRepository(), storage, makeProfileImageStorage()).getBankDetails('driver-1');
    expect(result).toEqual({ accountHolderName: 'Driver Name', accountNumberMasked: 'XXXXXXXX9012', ifscCode: 'TEST0123456', passbookImageUrl: 'https://s3.example.test/view' });
    expect(storage.createDownloadUrl).toHaveBeenCalledWith('driver-documents/driver-1/PASSBOOK/SINGLE/file');
  });

  it('updates saved bank account fields without replacing the passbook', async () => {
    const repository = makeRepository();
    await new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage()).updateBankDetails('driver-1', {
      accountHolderName: 'Updated Name', accountNumber: '987654321012', ifscCode: 'TEST0123456',
    });
    expect(repository.updateBankDetails).toHaveBeenCalledWith('driver-1', {
      accountHolderName: 'Updated Name', accountNumber: '987654321012', ifscCode: 'TEST0123456',
    });
  });

  it('replaces a passbook through the authenticated driver details flow', async () => {
    const repository = makeRepository();
    const storage = makeStorage();
    const service = new DriverDetailsService(repository, storage, makeProfileImageStorage());
    const upload = await service.requestPassbookUploadUrl('driver-1', 'image/jpeg');
    (repository.findDocuments as ReturnType<typeof vi.fn>).mockResolvedValueOnce([
      { documentType: 'PASSBOOK', side: 'SINGLE', status: 'PENDING_UPLOAD', objectKey: upload.objectKey, originalFileName: null, contentType: null, sizeBytes: null, submittedAt: null, reviewedAt: null, rejectionReason: null },
    ]);
    (storage.getObjectMetadata as ReturnType<typeof vi.fn>).mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 1024 });

    await service.completePassbookUpload('driver-1', { objectKey: upload.objectKey, originalFileName: 'replacement.jpg', contentType: 'image/jpeg' });
    expect(repository.startPassbookUpload).toHaveBeenCalledWith('driver-1', upload.objectKey);
    expect(repository.completePassbookUpload).toHaveBeenCalledWith('driver-1', { objectKey: upload.objectKey, originalFileName: 'replacement.jpg', contentType: 'image/jpeg' }, 1024);
  });

  it('returns both Aadhaar sides when only Aadhaar is requested', async () => {
    const result = await new DriverDetailsService(makeRepository(), makeStorage(), makeProfileImageStorage()).getDocuments('driver-1', 'AADHAAR');
    expect(result).toHaveLength(2);
    expect(result.map((document) => document.side)).toEqual(['FRONT', 'BACK']);
  });

  it('does not disclose details when the authenticated driver no longer exists', async () => {
    const repository = makeRepository();
    (repository.findById as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    await expect(new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage()).getPersonalInfo('driver-1')).rejects.toBeInstanceOf(NotFoundError);
  });

  it('creates and confirms an authenticated driver-owned profile picture upload', async () => {
    const repository = makeRepository();
    const profileStorage = makeProfileImageStorage();
    const service = new DriverDetailsService(repository, makeStorage(), profileStorage);
    const upload = await service.requestProfilePictureUpload('driver-1', { contentType: 'image/jpeg' });
    (repository.findById as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      ...(await repository.findById('driver-1')),
      pendingProfileImageObjectKey: upload.objectKey,
    });

    await expect(service.completeProfilePictureUpload('driver-1', { objectKey: upload.objectKey })).resolves.toEqual({
      profileImageUrl: 'https://hired-driver-profile.s3.example.test/driver-profile-images/driver-1/image',
    });
    expect(repository.setPendingProfileImageObjectKey).toHaveBeenCalledWith('driver-1', upload.objectKey);
    expect(repository.completeProfileImageUpload).toHaveBeenCalledWith('driver-1', upload.objectKey, 'https://hired-driver-profile.s3.example.test/driver-profile-images/driver-1/image');
  });

  it('rejects a profile image larger than 5 MB before persisting its URL', async () => {
    const repository = makeRepository();
    const profileStorage = makeProfileImageStorage();
    const objectKey = 'driver-profile-images/driver-1/11111111-1111-1111-1111-111111111111';
    (repository.findById as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...(await repository.findById('driver-1')),
      pendingProfileImageObjectKey: objectKey,
    });
    (profileStorage.getObjectMetadata as ReturnType<typeof vi.fn>).mockResolvedValue({ contentType: 'image/png', sizeBytes: 5 * 1024 * 1024 + 1 });

    await expect(new DriverDetailsService(repository, makeStorage(), profileStorage).completeProfilePictureUpload('driver-1', { objectKey })).rejects.toThrow('Profile picture must be no larger than 5 MB');
    expect(repository.completeProfileImageUpload).not.toHaveBeenCalled();
  });
});
