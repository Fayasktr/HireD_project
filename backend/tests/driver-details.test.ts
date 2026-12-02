import { describe, expect, it, vi } from 'vitest';
import { BadRequestError, ConflictError, NotFoundError } from '../src/shared/errors/app.error.js';
import { IDriverDetailsRepository } from '../src/modules/driver-details/repositories/driver-details.repository.js';
import { DriverDetailsService } from '../src/modules/driver-details/services/driver-details.service.js';
import { DriverDocumentStorage } from '../src/modules/driver-onboarding/services/s3-document-storage.service.js';
import { DriverProfileImageStorage } from '../src/modules/driver-details/services/s3-profile-image-storage.service.js';
import type { IRegionRepository } from '../src/modules/regions/types/region.types.js';

const REGION_ID = '11111111-1111-4111-8111-111111111111';
const REGION_ID_B = '22222222-2222-4222-8222-222222222222';

function makeRegions(
  overrides: Partial<{ id: string; name: string; isActive: boolean }> = {},
  catalog: Array<{ id: string; name: string; isActive?: boolean }> = [],
): IRegionRepository {
  const defaultRegion = {
    id: overrides.id ?? REGION_ID,
    name: overrides.name ?? 'Ernakulam',
    code: 'EKM',
    isActive: overrides.isActive ?? true,
    createdAt: new Date('2026-01-01T00:00:00.000Z'),
    updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  };
  const byId = new Map(
    [
      defaultRegion,
      ...catalog.map((item) => ({
        id: item.id,
        name: item.name,
        code: item.name.slice(0, 3).toUpperCase(),
        isActive: item.isActive ?? true,
        createdAt: defaultRegion.createdAt,
        updatedAt: defaultRegion.updatedAt,
      })),
    ].map((region) => [region.id, region]),
  );
  return {
    findById: vi.fn().mockImplementation(async (id: string) => byId.get(id) ?? null),
    findByName: vi.fn(),
    findByCode: vi.fn(),
    findAndCount: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
  };
}

function makeRepository(): IDriverDetailsRepository {
  const documents = [
    { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED', objectKey: 'driver-documents/driver-1/PAN/SINGLE/file', originalFileName: 'pan.pdf', contentType: 'application/pdf', sizeBytes: 1234, submittedAt: new Date(), reviewedAt: new Date(), rejectionReason: null },
    { documentType: 'PCC', side: 'SINGLE', status: 'PENDING_UPLOAD', objectKey: 'driver-documents/driver-1/PCC/SINGLE/file', originalFileName: null, contentType: null, sizeBytes: null, submittedAt: null, reviewedAt: null, rejectionReason: null },
    { documentType: 'PASSBOOK', side: 'SINGLE', status: 'APPROVED', objectKey: 'driver-documents/driver-1/PASSBOOK/SINGLE/file', originalFileName: 'passbook.jpg', contentType: 'image/jpeg', sizeBytes: 1234, submittedAt: new Date(), reviewedAt: new Date(), rejectionReason: null },
    { documentType: 'AADHAAR', side: 'FRONT', status: 'REJECTED', objectKey: 'driver-documents/driver-1/AADHAAR/FRONT/old', originalFileName: 'aadhaar-front.jpg', contentType: 'image/jpeg', sizeBytes: 2000, submittedAt: new Date(), reviewedAt: new Date(), rejectionReason: 'Blurry' },
    { documentType: 'AADHAAR', side: 'BACK', status: 'APPROVED', objectKey: 'driver-documents/driver-1/AADHAAR/BACK/file', originalFileName: 'aadhaar-back.jpg', contentType: 'image/jpeg', sizeBytes: 2000, submittedAt: new Date(), reviewedAt: new Date(), rejectionReason: null },
  ] as const;

  return {
    findById: vi.fn().mockResolvedValue({
      id: 'driver-1', driverCode: 'DRV-1001', fullName: 'Driver Name', email: 'driver@example.test', emailVerified: false, phone: '+919876543210',
      status: 'ACTIVE', driverType: 'COMMISSION', zone: 'Ernakulam', regionId: REGION_ID, regionIds: [REGION_ID],
      vehicleTypes: ['CAR', 'TRAVELLER'], fuelTypes: ['FUEL'], gearTypes: ['MANUAL'],
      bankAccountHolderName: 'Driver Name', bankAccountNumber: '123456789012', bankIfscCode: 'TEST0123456',
      bankVerificationStatus: 'PENDING_REVIEW', bankRejectedFields: [], bankRejectionReason: null, bankFieldRejectionReasons: null,
      profileImageObjectKey: null, profileImageUrl: null,
      createdAt: new Date('2026-10-01T00:00:00.000Z'), updatedAt: new Date('2026-10-10T00:00:00.000Z'),
    }),
    findDocuments: vi.fn().mockResolvedValue([...documents]),
    findDocument: vi.fn().mockImplementation(async (_driverId: string, documentType: string, side: string) => {
      return documents.find((document) => document.documentType === documentType && document.side === side) ?? null;
    }),
    findAssignedRegionIds: vi.fn().mockResolvedValue([REGION_ID]),
    updateBankDetails: vi.fn(),
    completeProfileImageUpload: vi.fn(),
    completePassbookUpload: vi.fn(),
    updateOperationalDetails: vi.fn().mockImplementation(async (driverId, data) => ({
      id: driverId,
      driverCode: 'DRV-1001',
      fullName: 'Driver Name',
      email: 'driver@example.test',
      emailVerified: false,
      phone: '+919876543210',
      status: 'ACTIVE',
      driverType: 'COMMISSION',
      zone: data.zone ?? 'Ernakulam',
      regionId: data.regionId ?? REGION_ID,
      regionIds: data.regionIds ?? [REGION_ID],
      vehicleTypes: data.vehicleTypes ?? ['CAR'],
      fuelTypes: data.fuelTypes ?? ['FUEL'],
      gearTypes: data.gearTypes ?? ['MANUAL'],
      bankAccountHolderName: 'Driver Name',
      bankAccountNumber: '123456789012',
      bankIfscCode: 'TEST0123456',
      bankVerificationStatus: 'PENDING_REVIEW',
      bankRejectedFields: [],
      bankRejectionReason: null,
      bankFieldRejectionReasons: null,
      profileImageObjectKey: null,
      profileImageUrl: null,
      createdAt: new Date('2026-10-01T00:00:00.000Z'),
      updatedAt: new Date('2026-10-10T00:00:00.000Z'),
    })),
    completeDocumentUpload: vi.fn().mockImplementation(async (_driverId, documentType, side, details) => ({
      documentType,
      side,
      status: 'PENDING_REVIEW',
      objectKey: details.objectKey,
      originalFileName: details.originalFileName,
      contentType: details.contentType,
      sizeBytes: details.sizeBytes,
      submittedAt: new Date(),
      reviewedAt: null,
      rejectionReason: null,
    })),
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
    createUploadUrl: vi.fn().mockResolvedValue({ uploadUrl: 'https://s3.example.test/upload', expiresAt: '2026-10-20T00:00:00.000Z' }),
    createDownloadUrl: vi.fn().mockResolvedValue({ viewUrl: 'https://s3.example.test/view', expiresAt: '2026-10-20T00:00:00.000Z' }),
    getObjectMetadata: vi.fn().mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 2048 }),
  };
}

describe('Driver details', () => {
  it('returns personal information and vehicle information from separate methods', async () => {
    const repository = makeRepository();
    const storage = makeStorage();
    const service = new DriverDetailsService(repository, storage, makeProfileImageStorage());
    const personal = await service.getPersonalInfo('driver-1');
    const vehicle = await service.getVehicleInfo('driver-1');

    expect(personal).toMatchObject({
      id: 'driver-1',
      fullName: 'Driver Name',
      email: 'driver@example.test',
      phone: '+919876543210',
      status: 'ACTIVE',
      driverType: 'COMMISSION',
    });
    expect(vehicle.location).toEqual({
      zone: 'Ernakulam',
      regionId: REGION_ID,
      regionIds: [REGION_ID],
    });
    expect(vehicle.vehicle).toEqual({
      vehicleTypes: ['CAR', 'TRAVELLER'],
      fuelTypes: ['FUEL'],
      gearTypes: ['MANUAL'],
    });
  });

  it('returns location with zone, regionId, and regionIds', async () => {
    const service = new DriverDetailsService(makeRepository(), makeStorage(), makeProfileImageStorage());
    await expect(service.getLocation('driver-1')).resolves.toEqual({
      zone: 'Ernakulam',
      regionId: REGION_ID,
      regionIds: [REGION_ID],
    });
  });

  it('returns all required document slots and fresh signed URLs for every stored document', async () => {
    const storage = makeStorage();
    const result = await new DriverDetailsService(makeRepository(), storage, makeProfileImageStorage()).getDocuments('driver-1');

    expect(result).toHaveLength(6);
    expect(result.find((document) => document.documentType === 'PAN')).toMatchObject({ viewUrl: 'https://s3.example.test/view', viewUrlExpiresAt: '2026-10-20T00:00:00.000Z' });
    expect(result.find((document) => document.documentType === 'PCC')).toMatchObject({ status: 'PENDING_UPLOAD', viewUrl: 'https://s3.example.test/view', viewUrlExpiresAt: '2026-10-20T00:00:00.000Z' });
    expect(result.find((document) => document.documentType === 'DRIVING_LICENCE' && document.side === 'FRONT')).toMatchObject({ status: 'MISSING', viewUrl: null });
    expect(result.find((document) => document.documentType === 'AADHAAR' && document.side === 'FRONT')).toMatchObject({ status: 'REJECTED', viewUrl: 'https://s3.example.test/view' });
    expect(storage.createDownloadUrl).toHaveBeenCalledTimes(4);
    expect(storage.createDownloadUrl).toHaveBeenCalledWith('driver-documents/driver-1/PAN/SINGLE/file');
    expect(storage.createDownloadUrl).toHaveBeenCalledWith('driver-documents/driver-1/PCC/SINGLE/file');
  });

  it('returns masked bank details and a signed private passbook URL', async () => {
    const storage = makeStorage();
    const result = await new DriverDetailsService(makeRepository(), storage, makeProfileImageStorage()).getBankDetails('driver-1');
    expect(result).toEqual({
      accountHolderName: 'Driver Name',
      accountNumberMasked: 'XXXXXXXX9012',
      ifscCode: 'TEST0123456',
      passbookImageUrl: 'https://s3.example.test/view',
      verificationStatus: 'PENDING_REVIEW',
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
    });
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
    (storage.getObjectMetadata as ReturnType<typeof vi.fn>).mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 1024 });

    await service.completePassbookUpload('driver-1', { objectKey: upload.objectKey, originalFileName: 'replacement.jpg', contentType: 'image/jpeg' });
    expect(repository.completePassbookUpload).toHaveBeenCalledWith(
      'driver-1',
      { objectKey: upload.objectKey, originalFileName: 'replacement.jpg', contentType: 'image/jpeg' },
      1024,
      undefined,
    );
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

    await expect(service.completeProfilePictureUpload('driver-1', { objectKey: upload.objectKey })).resolves.toEqual({
      profileImageUrl: 'https://hired-driver-profile.s3.example.test/driver-profile-images/driver-1/image',
    });
    expect(repository.completeProfileImageUpload).toHaveBeenCalledWith('driver-1', upload.objectKey, 'https://hired-driver-profile.s3.example.test/driver-profile-images/driver-1/image');
  });

  it('rejects a profile image larger than 5 MB before persisting its URL', async () => {
    const repository = makeRepository();
    const profileStorage = makeProfileImageStorage();
    const objectKey = 'driver-profile-images/driver-1/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    (profileStorage.getObjectMetadata as ReturnType<typeof vi.fn>).mockResolvedValue({ contentType: 'image/png', sizeBytes: 5 * 1024 * 1024 + 1 });

    await expect(new DriverDetailsService(repository, makeStorage(), profileStorage).completeProfilePictureUpload('driver-1', { objectKey })).rejects.toThrow('Profile picture must be no larger than 5 MB');
    expect(repository.completeProfileImageUpload).not.toHaveBeenCalled();
  });

  it('creates a profile document upload URL for a rejected side', async () => {
    const repository = makeRepository();
    const storage = makeStorage();
    const upload = await new DriverDetailsService(repository, storage, makeProfileImageStorage()).requestDocumentUploadUrl('driver-1', {
      documentType: 'AADHAAR',
      side: 'FRONT',
      contentType: 'image/jpeg',
    });

    expect(upload.uploadUrl).toBe('https://s3.example.test/upload');
    expect(upload.objectKey).toMatch(/^driver-documents\/driver-1\/AADHAAR\/FRONT\/[0-9a-f-]{36}$/i);
    expect(storage.createUploadUrl).toHaveBeenCalledWith(upload.objectKey, 'image/jpeg');
  });

  it('completes a rejected document upload as pending review', async () => {
    const repository = makeRepository();
    const storage = makeStorage();
    const service = new DriverDetailsService(repository, storage, makeProfileImageStorage());
    const upload = await service.requestDocumentUploadUrl('driver-1', {
      documentType: 'AADHAAR',
      side: 'FRONT',
      contentType: 'image/jpeg',
    });

    await expect(service.completeDocumentUpload('driver-1', {
      documentType: 'AADHAAR',
      side: 'FRONT',
      objectKey: upload.objectKey,
      originalFileName: 'aadhaar-front.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 2048,
    })).resolves.toEqual({
      documentType: 'AADHAAR',
      side: 'FRONT',
      status: 'PENDING_REVIEW',
    });
    expect(repository.completeDocumentUpload).toHaveBeenCalledWith(
      'driver-1',
      'AADHAAR',
      'FRONT',
      {
        objectKey: upload.objectKey,
        originalFileName: 'aadhaar-front.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 2048,
      },
    );
  });

  it('blocks replacing an approved document from profile', async () => {
    const repository = makeRepository();
    await expect(new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage()).requestDocumentUploadUrl('driver-1', {
      documentType: 'PAN',
      contentType: 'image/jpeg',
    })).rejects.toBeInstanceOf(ConflictError);
  });

  it('allows uploading a missing document slot from profile', async () => {
    const repository = makeRepository();
    const storage = makeStorage();
    const service = new DriverDetailsService(repository, storage, makeProfileImageStorage());
    const upload = await service.requestDocumentUploadUrl('driver-1', {
      documentType: 'DRIVING_LICENCE',
      side: 'FRONT',
      contentType: 'image/jpeg',
    });

    await expect(service.completeDocumentUpload('driver-1', {
      documentType: 'DRIVING_LICENCE',
      side: 'FRONT',
      objectKey: upload.objectKey,
      originalFileName: 'dl-front.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 2048,
    })).resolves.toMatchObject({ status: 'PENDING_REVIEW', side: 'FRONT' });
  });

  it('blocks document updates while the driver is suspended', async () => {
    const repository = makeRepository();
    (repository.findById as ReturnType<typeof vi.fn>).mockResolvedValue({
      id: 'driver-1',
      driverCode: 'DRV-1001',
      fullName: 'Driver Name',
      email: 'driver@example.test',
      emailVerified: false,
      phone: '+919876543210',
      status: 'SUSPENDED',
      zone: 'Ernakulam',
      pincode: '682030',
      locality: 'Kakkanad',
      vehicleTypes: ['CAR'],
      fuelTypes: ['FUEL'],
      gearTypes: ['MANUAL'],
      bankAccountHolderName: 'Driver Name',
      bankAccountNumber: '123456789012',
      bankIfscCode: 'TEST0123456',
      bankVerificationStatus: 'PENDING_REVIEW',
      bankRejectedFields: [],
      bankRejectionReason: null,
      bankFieldRejectionReasons: null,
      profileImageObjectKey: null,
      profileImageUrl: null,
      createdAt: new Date('2026-10-01T00:00:00.000Z'),
      updatedAt: new Date('2026-10-10T00:00:00.000Z'),
    });

    await expect(new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage()).requestDocumentUploadUrl('driver-1', {
      documentType: 'AADHAAR',
      side: 'FRONT',
      contentType: 'image/jpeg',
    })).rejects.toBeInstanceOf(ConflictError);
  });

  it('blocks replacing a document that is already pending review', async () => {
    const repository = makeRepository();
    (repository.findDocument as ReturnType<typeof vi.fn>).mockResolvedValue({
      documentType: 'PCC',
      side: 'SINGLE',
      status: 'PENDING_REVIEW',
      objectKey: 'driver-documents/driver-1/PCC/SINGLE/file',
      originalFileName: 'pcc.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 1000,
      submittedAt: new Date(),
      reviewedAt: null,
      rejectionReason: null,
    });

    await expect(new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage()).requestDocumentUploadUrl('driver-1', {
      documentType: 'PCC',
      contentType: 'image/jpeg',
    })).rejects.toBeInstanceOf(ConflictError);
  });

  it('rejects complete when uploaded size does not match metadata', async () => {
    const repository = makeRepository();
    const storage = makeStorage();
    const service = new DriverDetailsService(repository, storage, makeProfileImageStorage());
    const upload = await service.requestDocumentUploadUrl('driver-1', {
      documentType: 'AADHAAR',
      side: 'FRONT',
      contentType: 'image/jpeg',
    });
    (storage.getObjectMetadata as ReturnType<typeof vi.fn>).mockResolvedValue({
      contentType: 'image/jpeg',
      sizeBytes: 9999,
    });

    await expect(service.completeDocumentUpload('driver-1', {
      documentType: 'AADHAAR',
      side: 'FRONT',
      objectKey: upload.objectKey,
      originalFileName: 'aadhaar-front.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 2048,
    })).rejects.toThrow('Uploaded file size does not match the submitted metadata');
    expect(repository.completeDocumentUpload).not.toHaveBeenCalled();
  });

  it('retrieves operational details for a driver profile', async () => {
    const repository = makeRepository();
    const service = new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage());
    const details = await service.getOperationalDetails('driver-1');

    expect(details).toEqual({
      zone: 'Ernakulam',
      vehicleTypes: ['CAR', 'TRAVELLER'],
      fuelTypes: ['FUEL'],
      gearTypes: ['MANUAL'],
    });
  });

  it('updates operational details for a driver profile', async () => {
    const repository = makeRepository();
    const service = new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage());
    await service.updateOperationalDetails('driver-1', {
      zone: 'Thrissur',
      vehicleTypes: ['CAR', 'LUXURY'] as any,
      fuelTypes: ['ELECTRIC'],
      gearTypes: ['AUTOMATIC'],
    });

    expect(repository.updateOperationalDetails).toHaveBeenCalledWith('driver-1', {
      zone: 'Thrissur',
      vehicleTypes: ['CAR', 'LUXURY'],
      fuelTypes: ['ELECTRIC'],
      gearTypes: ['AUTOMATIC'],
    });
  });

  it('patches operational details partially for a driver profile', async () => {
    const repository = makeRepository();
    const service = new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage());
    await service.patchOperationalDetails('driver-1', {
      zone: 'Palarivattom',
      gearTypes: ['AUTOMATIC'],
    });

    expect(repository.updateOperationalDetails).toHaveBeenCalledWith('driver-1', {
      zone: 'Palarivattom',
      gearTypes: ['AUTOMATIC'],
    });
  });

  it('updates driver location independently on profile', async () => {
    const repository = makeRepository();
    const service = new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage());
    await service.updateLocation('driver-1', {
      zone: 'Calicut',
    });

    expect(repository.updateOperationalDetails).toHaveBeenCalledWith('driver-1', {
      zone: 'Calicut',
    });
  });

  it('resolves regionId to canonical zone name when updating location', async () => {
    const repository = makeRepository();
    const regions = makeRegions({ name: 'Kochi' });
    const service = new DriverDetailsService(
      repository,
      makeStorage(),
      makeProfileImageStorage(),
      regions,
    );

    await service.updateLocation('driver-1', {
      zone: 'Ignored Client Label',
      regionId: REGION_ID,
    });

    expect(regions.findById).toHaveBeenCalledWith(REGION_ID);
    expect(repository.updateOperationalDetails).toHaveBeenCalledWith('driver-1', {
      zone: 'Kochi',
      regionId: REGION_ID,
      regionIds: [REGION_ID],
    });
  });

  it('resolves regionIds multi-select and uses the first as primary', async () => {
    const repository = makeRepository();
    const regions = makeRegions(
      { id: REGION_ID, name: 'Ernakulam' },
      [{ id: REGION_ID_B, name: 'Kochi' }],
    );
    const service = new DriverDetailsService(
      repository,
      makeStorage(),
      makeProfileImageStorage(),
      regions,
    );

    await service.updateLocation('driver-1', {
      zone: 'ignored',
      regionIds: [REGION_ID, REGION_ID_B, REGION_ID],
    });

    expect(repository.updateOperationalDetails).toHaveBeenCalledWith('driver-1', {
      zone: 'Ernakulam',
      regionId: REGION_ID,
      regionIds: [REGION_ID, REGION_ID_B],
    });
  });

  it('rejects inactive regionId on location update', async () => {
    const repository = makeRepository();
    const regions = makeRegions({ isActive: false });
    const service = new DriverDetailsService(
      repository,
      makeStorage(),
      makeProfileImageStorage(),
      regions,
    );

    await expect(
      service.updateLocation('driver-1', {
        zone: 'Ernakulam',
        regionId: REGION_ID,
      }),
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(repository.updateOperationalDetails).not.toHaveBeenCalled();
  });

  it('rejects unknown regionId on location update', async () => {
    const repository = makeRepository();
    const regions = makeRegions();
    (regions.findById as ReturnType<typeof vi.fn>).mockResolvedValue(null);
    const service = new DriverDetailsService(
      repository,
      makeStorage(),
      makeProfileImageStorage(),
      regions,
    );

    await expect(
      service.updateLocation('driver-1', {
        zone: 'Ernakulam',
        regionId: REGION_ID,
      }),
    ).rejects.toBeInstanceOf(BadRequestError);
    expect(repository.updateOperationalDetails).not.toHaveBeenCalled();
  });
});
