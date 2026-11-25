import { describe, expect, it, vi } from 'vitest';
import { BadRequestError, ConflictError } from '../src/shared/errors/app.error.js';
import { IDriverOnboardingRepository } from '../src/modules/driver-onboarding/repositories/driver-onboarding.repository.js';
import { DriverOnboardingService } from '../src/modules/driver-onboarding/services/driver-onboarding.service.js';
import { DriverDocumentStorage } from '../src/modules/driver-onboarding/services/s3-document-storage.service.js';
import { DriverSessionIssuer } from '../src/modules/driver-auth/services/driver-session.service.js';
import { updateLocationSchema } from '../src/modules/driver-onboarding/validations/driver-onboarding.validation.js';

const VALID_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
const REGION_A_ID = '11111111-1111-4111-8111-111111111111';

const driver = {
  id: 'driver-1',
  fullName: 'Driver Name',
  status: 'PENDING_ONBOARDING' as const,
  zone: 'Ernakulam',
  regionId: REGION_A_ID,
  regionIds: [REGION_A_ID],
  vehicleTypes: ['CAR', 'TRAVELLER'] as const,
  fuelTypes: ['ELECTRIC', 'FUEL'] as const,
  gearTypes: ['MANUAL', 'AUTOMATIC'] as const,
  bankAccountHolderName: 'Driver Name',
  bankAccountNumber: '123456789012',
  bankIfscCode: 'TEST0123456',
};

function makeRepository(documents: any[] = [], status: typeof driver.status | 'PENDING_REVIEW' = 'PENDING_ONBOARDING'): IDriverOnboardingRepository {
  return {
    findDriver: vi.fn().mockResolvedValue({ ...driver, status }),
    getOperationalDetails: vi.fn().mockResolvedValue({
      zone: driver.zone,
      vehicleTypes: [...driver.vehicleTypes],
      fuelTypes: [...driver.fuelTypes],
      gearTypes: [...driver.gearTypes],
    }),
    updateLocation: vi.fn(),
    updateVehicle: vi.fn(),
    updateOperationalDetails: vi.fn(),
    patchOperationalDetails: vi.fn(),
    updateBankAccount: vi.fn(),
    findDocuments: vi.fn().mockResolvedValue(documents),
    findDocument: vi.fn().mockImplementation(async (driverId, documentType, side) => driverId === 'driver-1' ? documents.find((document) => document.documentType === documentType && document.side === side) ?? null : null),
    completeDocumentUpload: vi.fn(),
    submitDocumentsForReview: vi.fn(),
    activateDriver: vi.fn().mockResolvedValue(status === 'PENDING_REVIEW'),
  };
}

function makeStorage(): DriverDocumentStorage {
  return {
    createUploadUrl: vi.fn().mockResolvedValue({ uploadUrl: 'https://s3.example.test/upload', expiresAt: '2026-01-01T00:00:00.000Z' }),
    createDownloadUrl: vi.fn(),
    getObjectMetadata: vi.fn().mockResolvedValue({ contentType: 'application/pdf', sizeBytes: 100 }),
  };
}

describe('Driver onboarding', () => {
  it('exposes passbook rejection status and reason to the driver', async () => {
    const repository = makeRepository([{ id: 'passbook-document-id', documentType: 'PASSBOOK', side: 'SINGLE', status: 'REJECTED', originalFileName: 'passbook.jpg', submittedAt: new Date(), reviewedAt: new Date(), rejectionReason: 'Account number is unreadable' }]);
    const result = await new DriverOnboardingService(repository, makeStorage()).getStatus('driver-1');
    expect(result.bankDocument).toMatchObject({ id: 'passbook-document-id', documentType: 'PASSBOOK', status: 'REJECTED', rejectionReason: 'Account number is unreadable' });
    expect(result.documents).toHaveLength(6);
  });

  it('saves vehicle capabilities while onboarding is pending', async () => {
    const repository = makeRepository();
    const capabilities: Parameters<DriverOnboardingService['updateVehicle']>[1] = {
      vehicleTypes: ['CAR', 'TRAVELLER'],
      fuelTypes: ['ELECTRIC', 'FUEL'],
      gearTypes: ['MANUAL', 'AUTOMATIC'],
    };

    await new DriverOnboardingService(repository, makeStorage()).updateVehicle('driver-1', capabilities);

    expect(repository.updateVehicle).toHaveBeenCalledWith('driver-1', capabilities);
  });

  it('rejects location update when no operating region is provided', async () => {
    const repository = makeRepository();
    await expect(
      new DriverOnboardingService(repository, makeStorage()).updateLocation('driver-1', {
        zone: 'Ernakulam',
      }),
    ).rejects.toMatchObject({ message: 'At least one operating region is required' });
    expect(repository.updateLocation).not.toHaveBeenCalled();

    const parsedWithoutRegion = updateLocationSchema.safeParse({ zone: 'Ernakulam' });
    expect(parsedWithoutRegion.success).toBe(false);

    const parsedWithRegionOnly = updateLocationSchema.safeParse({ regionIds: [REGION_A_ID] });
    expect(parsedWithRegionOnly.success).toBe(true);
  });

  it('resolves regionId to the active region name before saving location', async () => {
    const repository = makeRepository();
    const regions = {
      findById: vi.fn().mockResolvedValue({
        id: '11111111-1111-4111-8111-111111111111',
        name: 'Ernakulam',
        code: 'EKM',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      findByName: vi.fn(),
      findByCode: vi.fn(),
      findAndCount: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    };
    await new DriverOnboardingService(repository, makeStorage(), undefined, regions).updateLocation(
      'driver-1',
      {
        zone: 'ignored-client-label',
        regionId: '11111111-1111-4111-8111-111111111111',
      },
    );
    expect(repository.updateLocation).toHaveBeenCalledWith('driver-1', {
      zone: 'Ernakulam',
      regionId: '11111111-1111-4111-8111-111111111111',
      regionIds: ['11111111-1111-4111-8111-111111111111'],
    });
  });

  it('resolves regionIds multi-select and persists primary plus join list', async () => {
    const repository = makeRepository();
    const regionA = {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Ernakulam',
      code: 'EKM',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const regionB = {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'Kochi',
      code: 'KCH',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const regions = {
      findById: vi.fn().mockImplementation(async (id: string) => {
        if (id === regionA.id) return regionA;
        if (id === regionB.id) return regionB;
        return null;
      }),
      findByName: vi.fn(),
      findByCode: vi.fn(),
      findAndCount: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    };

    await new DriverOnboardingService(repository, makeStorage(), undefined, regions).updateLocation(
      'driver-1',
      {
        zone: 'ignored',
        regionIds: [regionA.id, regionB.id],
      },
    );

    expect(repository.updateLocation).toHaveBeenCalledWith('driver-1', {
      zone: 'Ernakulam',
      regionId: regionA.id,
      regionIds: [regionA.id, regionB.id],
    });
  });

  it('rejects inactive or missing regionId when saving location', async () => {
    const repository = makeRepository();
    const regions = {
      findById: vi.fn().mockResolvedValue(null),
      findByName: vi.fn(),
      findByCode: vi.fn(),
      findAndCount: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    };
    await expect(
      new DriverOnboardingService(repository, makeStorage(), undefined, regions).updateLocation(
        'driver-1',
        {
          zone: 'Ernakulam',
          regionId: '11111111-1111-4111-8111-111111111111',
        },
      ),
    ).rejects.toMatchObject({ message: 'Selected region is invalid or inactive' });
    expect(repository.updateLocation).not.toHaveBeenCalled();
  });

  it('allows location details to be saved even when vehicle details are not yet completed', async () => {
    const repository = makeRepository();
    const regions = {
      findById: vi.fn().mockResolvedValue({
        id: REGION_A_ID,
        name: 'Ernakulam',
        code: 'EKM',
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      findByName: vi.fn(),
      findByCode: vi.fn(),
      findAndCount: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    };
    (repository.findDriver as ReturnType<typeof vi.fn>).mockResolvedValue({ ...driver, vehicleTypes: [] });
    await new DriverOnboardingService(repository, makeStorage(), undefined, regions).updateLocation('driver-1', {
      regionIds: [REGION_A_ID],
    });
    expect(repository.updateLocation).toHaveBeenCalledWith('driver-1', {
      zone: 'Ernakulam',
      regionId: REGION_A_ID,
      regionIds: [REGION_A_ID],
    });
  });

  it('saves combined operational details (location and vehicle capabilities) in a single call', async () => {
    const repository = makeRepository();
    const payload: Parameters<DriverOnboardingService['updateOperationalDetails']>[1] = {
      zone: 'Ernakulam',
      vehicleTypes: ['CAR', 'TRAVELLER'],
      fuelTypes: ['ELECTRIC'],
      gearTypes: ['AUTOMATIC'],
    };

    await new DriverOnboardingService(repository, makeStorage()).updateOperationalDetails('driver-1', payload);
    expect(repository.updateOperationalDetails).toHaveBeenCalledWith('driver-1', payload);
  });

  it('partially patches operational details fields', async () => {
    const repository = makeRepository();
    const patchPayload: Parameters<DriverOnboardingService['patchOperationalDetails']>[1] = {
      zone: 'Aluva',
      gearTypes: ['AUTOMATIC'],
    };

    await new DriverOnboardingService(repository, makeStorage()).patchOperationalDetails('driver-1', patchPayload);
    expect(repository.patchOperationalDetails).toHaveBeenCalledWith('driver-1', patchPayload);
  });

  it('retrieves operational details for an onboarding driver', async () => {
    const repository = makeRepository();
    const details = await new DriverOnboardingService(repository, makeStorage()).getOperationalDetails('driver-1');
    expect(repository.getOperationalDetails).toHaveBeenCalledWith('driver-1');
    expect(details).toEqual(expect.objectContaining({
      zone: 'Ernakulam',
      vehicleTypes: ['CAR', 'TRAVELLER'],
    }));
  });

  it('saves bank account details after a completed passbook upload', async () => {
    const passbook = { documentType: 'PASSBOOK', side: 'SINGLE', status: 'UPLOADED', objectKey: 'drivers/driver-1/passbook/file.jpg' };
    const repository = makeRepository([passbook]);
    await new DriverOnboardingService(repository, makeStorage()).updateBankAccount('driver-1', {
      accountHolderName: 'Driver Name', accountNumber: '123456789012', ifscCode: 'TEST0123456', passbookObjectKey: passbook.objectKey,
    });
    expect(repository.updateBankAccount).toHaveBeenCalledWith('driver-1', {
      accountHolderName: 'Driver Name', accountNumber: '123456789012', ifscCode: 'TEST0123456', passbookObjectKey: passbook.objectKey,
    });
  });

  it('requires a completed passbook object when saving bank details', async () => {
    await expect(new DriverOnboardingService(makeRepository(), makeStorage()).updateBankAccount('driver-1', {
      accountHolderName: 'Driver Name', accountNumber: '123456789012', ifscCode: 'TEST0123456', passbookObjectKey: 'drivers/driver-1/passbook/file.jpg',
    })).rejects.toBeInstanceOf(BadRequestError);
  });

  it('allows bank details to be saved while the application is under review', async () => {
    const passbook = { documentType: 'PASSBOOK', side: 'SINGLE', status: 'UPLOADED', objectKey: 'drivers/driver-1/passbook/file.jpg' };
    const repository = makeRepository([passbook], 'PENDING_REVIEW');
    await new DriverOnboardingService(repository, makeStorage()).updateBankAccount('driver-1', {
      accountHolderName: 'Driver Name', accountNumber: '123456789012', ifscCode: 'TEST0123456', passbookObjectKey: passbook.objectKey,
    });
    expect(repository.updateBankAccount).toHaveBeenCalledWith('driver-1', expect.objectContaining({ passbookObjectKey: passbook.objectKey }));
  });

  it('blocks document uploads until location details are complete', async () => {
    const repository = makeRepository();
    (repository.findDriver as ReturnType<typeof vi.fn>).mockResolvedValue({ ...driver, zone: null });
    await expect(new DriverOnboardingService(repository, makeStorage()).completeUpload('driver-1', {
      documentType: 'PAN',
      objectKey: `driver-documents/driver-1/PAN/SINGLE/${VALID_UUID}`,
      originalFileName: 'pan.pdf',
      contentType: 'application/pdf',
      sizeBytes: 100,
    })).rejects.toBeInstanceOf(ConflictError);
  });

  it('blocks document uploads, submission, and prompts LOCATION when driver has no region', async () => {
    const repository = makeRepository();
    (repository.findDriver as ReturnType<typeof vi.fn>).mockResolvedValue({
      ...driver,
      regionId: null,
      regionIds: [],
    });
    const service = new DriverOnboardingService(repository, makeStorage());

    const status = await service.getStatus('driver-1');
    expect(status.nextStep).toBe('LOCATION');

    await expect(service.completeUpload('driver-1', {
      documentType: 'PAN',
      objectKey: `driver-documents/driver-1/PAN/SINGLE/${VALID_UUID}`,
      originalFileName: 'pan.pdf',
      contentType: 'application/pdf',
      sizeBytes: 100,
    })).rejects.toBeInstanceOf(ConflictError);

    await expect(service.submit('driver-1')).rejects.toBeInstanceOf(ConflictError);
  });

  it('creates a pending document record and a signed upload URL', async () => {
    const repository = makeRepository();
    const storage = makeStorage();
    const result = await new DriverOnboardingService(repository, storage).requestUploadUrl('driver-1', { documentType: 'PAN', contentType: 'application/pdf' });

    expect(result.uploadUrl).toBe('https://s3.example.test/upload');
    expect(result.objectKey).toMatch(/^driver-documents\/driver-1\/PAN\/SINGLE\//);
    expect(storage.createUploadUrl).toHaveBeenCalledWith(result.objectKey, 'application/pdf');
  });

  it('creates a private signed upload URL for a passbook image', async () => {
    const repository = makeRepository();
    const storage = makeStorage();
    const result = await new DriverOnboardingService(repository, storage).requestPassbookUploadUrl('driver-1', 'image/jpeg');

    expect(result.objectKey).toMatch(/^drivers\/driver-1\/passbook\/.+\.jpg$/);
    expect(storage.createUploadUrl).toHaveBeenCalledWith(result.objectKey, 'image/jpeg');
  });

  it('completes only a matching pending passbook upload after S3 metadata validation', async () => {
    const objectKey = `drivers/driver-1/passbook/${VALID_UUID}.jpg`;
    const passbook = { documentType: 'PASSBOOK', side: 'SINGLE', status: 'PENDING_UPLOAD', objectKey };
    const storage = makeStorage();
    (storage.getObjectMetadata as ReturnType<typeof vi.fn>).mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 100 });
    const repository = makeRepository([passbook]);
    await new DriverOnboardingService(repository, storage).completePassbookUpload('driver-1', {
      objectKey, originalFileName: 'passbook.jpg', contentType: 'image/jpeg',
    });
    expect(repository.completeDocumentUpload).toHaveBeenCalledWith('driver-1', 'PASSBOOK', 'SINGLE', expect.objectContaining({ objectKey }));
  });

  it('allows a rejected document to be replaced while documents are under review using a new S3 key', async () => {
    const document = { id: 'document-1', driverId: 'driver-1', documentType: 'PAN', side: 'SINGLE', objectKey: `driver-documents/driver-1/PAN/SINGLE/${VALID_UUID}`, status: 'REJECTED' };
    const repository = makeRepository([document], 'PENDING_REVIEW');
    const storage = makeStorage();
    const result = await new DriverOnboardingService(repository, storage).requestUploadUrl('driver-1', { documentType: 'PAN', contentType: 'application/pdf' });

    expect(result.objectKey).toMatch(/^driver-documents\/driver-1\/PAN\/SINGLE\//);
    expect(result.objectKey).not.toBe(document.objectKey);
    expect(storage.createUploadUrl).toHaveBeenCalledWith(result.objectKey, 'application/pdf');
  });

  it('does not allow an approved document to be replaced', async () => {
    const objectKey = `driver-documents/driver-1/PAN/SINGLE/${VALID_UUID}`;
    const document = { id: 'document-1', driverId: 'driver-1', documentType: 'PAN', side: 'SINGLE', objectKey, status: 'APPROVED' };
    const storage = makeStorage();
    await expect(new DriverOnboardingService(makeRepository([document], 'PENDING_REVIEW'), storage).completeUpload('driver-1', {
      documentType: 'PAN', objectKey, originalFileName: 'pan.pdf', contentType: 'application/pdf', sizeBytes: 100,
    })).rejects.toBeInstanceOf(ConflictError);
  });

  it('rejects unsupported document content types', async () => {
    await expect(new DriverOnboardingService(makeRepository(), makeStorage()).requestUploadUrl('driver-1', { documentType: 'PAN', contentType: 'application/zip' }))
      .rejects.toBeInstanceOf(BadRequestError);
  });

  it('accepts completion only for the pending object after S3 metadata validation', async () => {
    const objectKey = `driver-documents/driver-1/PAN/SINGLE/${VALID_UUID}`;
    const document = { id: 'document-1', driverId: 'driver-1', documentType: 'PAN', side: 'SINGLE', objectKey, status: 'PENDING_UPLOAD' };
    const repository = makeRepository([document]);
    await new DriverOnboardingService(repository, makeStorage()).completeUpload('driver-1', {
      documentType: 'PAN', objectKey, originalFileName: 'pan.pdf', contentType: 'application/pdf', sizeBytes: 100,
    });
    expect(repository.completeDocumentUpload).toHaveBeenCalled();
  });

  it('rejects document submission until every required document is uploaded', async () => {
    await expect(new DriverOnboardingService(makeRepository(), makeStorage()).submit('driver-1')).rejects.toBeInstanceOf(BadRequestError);
  });

  it('allows document submission when bank details are not yet saved', async () => {
    const documents = [
      { documentType: 'PCC', side: 'SINGLE', status: 'UPLOADED' },
      { documentType: 'PAN', side: 'SINGLE', status: 'UPLOADED' },
      { documentType: 'AADHAAR', side: 'FRONT', status: 'UPLOADED' },
      { documentType: 'AADHAAR', side: 'BACK', status: 'UPLOADED' },
      { documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'UPLOADED' },
      { documentType: 'DRIVING_LICENCE', side: 'BACK', status: 'UPLOADED' },
    ];
    const repository = makeRepository(documents);
    (repository.findDriver as ReturnType<typeof vi.fn>).mockResolvedValue({ ...driver, bankAccountHolderName: null, bankAccountNumber: null, bankIfscCode: null });
    await new DriverOnboardingService(repository, makeStorage()).submit('driver-1');
    expect(repository.submitDocumentsForReview).toHaveBeenCalledWith('driver-1');
  });

  it('does not accept an object reserved for a different driver', async () => {
    const objectKey = `driver-documents/driver-1/PAN/SINGLE/${VALID_UUID}`;
    const document = { id: 'document-1', driverId: 'driver-1', documentType: 'PAN', side: 'SINGLE', objectKey, status: 'PENDING_UPLOAD' };
    await expect(new DriverOnboardingService(makeRepository([document]), makeStorage()).completeUpload('driver-2', {
      documentType: 'PAN', objectKey, originalFileName: 'pan.pdf', contentType: 'application/pdf', sizeBytes: 100,
    })).rejects.toBeInstanceOf(BadRequestError);
  });

  it('requires front and back uploads for Aadhaar and driving licence before submission', async () => {
    const documents = [
      { documentType: 'PCC', side: 'SINGLE', status: 'UPLOADED' },
      { documentType: 'PAN', side: 'SINGLE', status: 'UPLOADED' },
      { documentType: 'AADHAAR', side: 'FRONT', status: 'UPLOADED' },
      { documentType: 'AADHAAR', side: 'BACK', status: 'UPLOADED' },
      { documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'UPLOADED' },
      { documentType: 'DRIVING_LICENCE', side: 'BACK', status: 'UPLOADED' },
      { documentType: 'PASSBOOK', side: 'SINGLE', status: 'UPLOADED' },
    ];
    const repository = makeRepository(documents);
    await new DriverOnboardingService(repository, makeStorage()).submit('driver-1');
    expect(repository.submitDocumentsForReview).toHaveBeenCalledWith('driver-1');
  });

  it('allows a replacement document to be submitted with already approved documents', async () => {
    const documents = [
      { documentType: 'PCC', side: 'SINGLE', status: 'APPROVED' },
      { documentType: 'PAN', side: 'SINGLE', status: 'UPLOADED' },
      { documentType: 'AADHAAR', side: 'FRONT', status: 'APPROVED' },
      { documentType: 'AADHAAR', side: 'BACK', status: 'APPROVED' },
      { documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'APPROVED' },
      { documentType: 'DRIVING_LICENCE', side: 'BACK', status: 'APPROVED' },
      { documentType: 'PASSBOOK', side: 'SINGLE', status: 'APPROVED' },
    ];
    const repository = makeRepository(documents, 'PENDING_REVIEW');

    await new DriverOnboardingService(repository, makeStorage()).submit('driver-1');

    expect(repository.submitDocumentsForReview).toHaveBeenCalledWith('driver-1');
  });

  it('accepts RE_UPLOADED documents as complete for onboarding submit', async () => {
    const documents = [
      { documentType: 'PCC', side: 'SINGLE', status: 'RE_UPLOADED' },
      { documentType: 'PAN', side: 'SINGLE', status: 'RE_UPLOADED' },
      { documentType: 'AADHAAR', side: 'FRONT', status: 'RE_UPLOADED' },
      { documentType: 'AADHAAR', side: 'BACK', status: 'RE_UPLOADED' },
      { documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'RE_UPLOADED' },
      { documentType: 'DRIVING_LICENCE', side: 'BACK', status: 'RE_UPLOADED' },
      { documentType: 'PASSBOOK', side: 'SINGLE', status: 'RE_UPLOADED' },
    ];
    const repository = makeRepository(documents, 'PENDING_REVIEW');
    await new DriverOnboardingService(repository, makeStorage()).submit('driver-1');
    expect(repository.submitDocumentsForReview).toHaveBeenCalledWith('driver-1');
  });

  it('allows bank details save when passbook status is RE_UPLOADED', async () => {
    const objectKey = 'drivers/driver-1/passbook/file.jpg';
    const passbook = {
      documentType: 'PASSBOOK',
      side: 'SINGLE',
      status: 'RE_UPLOADED',
      objectKey,
    };
    const repository = makeRepository([passbook]);
    await new DriverOnboardingService(repository, makeStorage()).updateBankAccount('driver-1', {
      accountHolderName: 'Driver Name',
      accountNumber: '123456789012',
      ifscCode: 'HDFC0001234',
      passbookObjectKey: objectKey,
    });
    expect(repository.updateBankAccount).toHaveBeenCalledWith(
      'driver-1',
      expect.objectContaining({ passbookObjectKey: objectKey })
    );
  });

  it('requires a side when uploading Aadhaar or driving licence', async () => {
    await expect(new DriverOnboardingService(makeRepository(), makeStorage()).requestUploadUrl('driver-1', {
      documentType: 'AADHAAR', contentType: 'image/jpeg',
    })).rejects.toBeInstanceOf(BadRequestError);
  });

  it('reports a rejected overall status when any document is rejected', async () => {
    const repository = makeRepository([{ documentType: 'PAN', side: 'SINGLE', status: 'REJECTED', rejectionReason: 'Image is unreadable' }], 'PENDING_REVIEW');
    const result = await new DriverOnboardingService(repository, makeStorage()).getStatus('driver-1');

    expect(result.status).toBe('REJECTED');
    expect(result.name).toBe('Driver Name');
    expect(result.nextStep).toBe('UNDER_REVIEW');
    expect(repository.activateDriver).not.toHaveBeenCalled();
  });

  it('activates a fully approved driver and returns a session only once', async () => {
    const documents = [
      { documentType: 'PCC', side: 'SINGLE', status: 'APPROVED' },
      { documentType: 'PAN', side: 'SINGLE', status: 'APPROVED' },
      { documentType: 'AADHAAR', side: 'FRONT', status: 'APPROVED' },
      { documentType: 'AADHAAR', side: 'BACK', status: 'APPROVED' },
      { documentType: 'DRIVING_LICENCE', side: 'FRONT', status: 'APPROVED' },
      { documentType: 'DRIVING_LICENCE', side: 'BACK', status: 'APPROVED' },
      { documentType: 'PASSBOOK', side: 'SINGLE', status: 'APPROVED' },
    ];
    const repository = makeRepository(documents, 'PENDING_REVIEW');
    const sessionIssuer: DriverSessionIssuer = { issue: vi.fn().mockResolvedValue({ accessToken: 'access-token', refreshToken: 'refresh-token' }) };
    const service = new DriverOnboardingService(repository, makeStorage(), sessionIssuer);

    const result = await service.getStatus('driver-1');

    expect(result).toMatchObject({ status: 'ACTIVE', nextStep: 'COMPLETE', accessToken: 'access-token', refreshToken: 'refresh-token' });
    expect(repository.activateDriver).toHaveBeenCalledWith('driver-1');
    expect(sessionIssuer.issue).toHaveBeenCalledWith('driver-1', 'ACTIVE');

    (repository.activateDriver as ReturnType<typeof vi.fn>).mockResolvedValue(false);
    const laterResult = await service.getStatus('driver-1');
    expect(laterResult.accessToken).toBeUndefined();
    expect(laterResult.refreshToken).toBeUndefined();
  });
});
