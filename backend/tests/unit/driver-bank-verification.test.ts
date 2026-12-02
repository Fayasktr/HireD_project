import { describe, expect, it, vi } from 'vitest';
import { BadRequestError, ConflictError } from '../../src/shared/errors/app.error.js';
import { IDriverDetailsRepository } from '../../src/modules/driver-details/repositories/driver-details.repository.js';
import { DriverDetailsService } from '../../src/modules/driver-details/services/driver-details.service.js';
import { DriverDocumentStorage } from '../../src/modules/driver-onboarding/services/s3-document-storage.service.js';
import { DriverProfileImageStorage } from '../../src/modules/driver-details/services/s3-profile-image-storage.service.js';
import { AdminDriversService } from '../../src/modules/admin-drivers/services/admin-drivers.service.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverDocumentSide,
  DriverStatus,
  REQUIRED_KYC_SLOTS,
} from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

function makeDriverRecord(overrides: Record<string, unknown> = {}) {
  return {
    id: 'driver-1',
    driverCode: 'DRV-1001',
    fullName: 'Driver Name',
    email: 'driver@example.test',
    emailVerified: false,
    phone: '+919876543210',
    status: 'ACTIVE',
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
    ...overrides,
  };
}

function makeRepository(overrides: Record<string, unknown> = {}): IDriverDetailsRepository {
  const documents = [
    {
      documentType: 'PASSBOOK',
      side: 'SINGLE',
      status: 'UPLOADED',
      objectKey: 'driver-documents/driver-1/PASSBOOK/SINGLE/file',
      originalFileName: 'passbook.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 1234,
      submittedAt: new Date(),
      reviewedAt: null,
      rejectionReason: null,
    },
  ] as const;

  return {
    findById: vi.fn().mockResolvedValue(makeDriverRecord(overrides)),
    findDocuments: vi.fn().mockResolvedValue([...documents]),
    findDocument: vi.fn().mockResolvedValue(null),
    updateBankDetails: vi.fn(),
    completeProfileImageUpload: vi.fn(),
    completePassbookUpload: vi.fn(),
    completeDocumentUpload: vi.fn(),
    updateOperationalDetails: vi.fn(),
  };
}

function makeStorage(): DriverDocumentStorage {
  return {
    createUploadUrl: vi.fn().mockResolvedValue({
      uploadUrl: 'https://s3.example.test/upload',
      expiresAt: '2026-10-20T00:00:00.000Z',
    }),
    createDownloadUrl: vi.fn().mockResolvedValue({
      viewUrl: 'https://s3.example.test/view',
      expiresAt: '2026-10-20T00:00:00.000Z',
    }),
    getObjectMetadata: vi.fn().mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 2048 }),
  };
}

function makeProfileImageStorage(): DriverProfileImageStorage {
  return {
    createUploadUrl: vi.fn().mockResolvedValue({
      uploadUrl: 'https://s3.example.test/upload',
      expiresAt: '2026-10-20T00:00:00.000Z',
    }),
    getObjectMetadata: vi.fn().mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 1024 }),
    getPublicUrl: vi.fn().mockReturnValue('https://example.test/image'),
  };
}

describe('Driver bank verification (driver-details)', () => {
  it('accepts a first passbook and bank details after onboarding without a bank account', async () => {
    const repository = makeRepository({
      bankAccountHolderName: null,
      bankAccountNumber: null,
      bankIfscCode: null,
      bankVerificationStatus: null,
    });
    const storage = makeStorage();
    const service = new DriverDetailsService(repository, storage, makeProfileImageStorage());
    const { objectKey } = await service.requestPassbookUploadUrl('driver-1', 'image/jpeg');
    const passbook = { objectKey, originalFileName: 'passbook.jpg', contentType: 'image/jpeg' } as const;
    const account = { accountHolderName: 'Driver Name', accountNumber: '123456789012', ifscCode: 'TEST0123456' };

    await service.completePassbookUpload('driver-1', passbook);
    expect(storage.getObjectMetadata).toHaveBeenCalledWith(objectKey);
    expect(repository.completePassbookUpload).toHaveBeenCalledWith('driver-1', passbook, 2048, undefined);

    await service.updateBankDetails('driver-1', account);
    expect(repository.updateBankDetails).toHaveBeenCalledWith('driver-1', account);
  });

  it('GET bank includes verificationStatus and empty rejection metadata when pending', async () => {
    const result = await new DriverDetailsService(
      makeRepository(),
      makeStorage(),
      makeProfileImageStorage(),
    ).getBankDetails('driver-1');

    expect(result).toMatchObject({
      accountHolderName: 'Driver Name',
      accountNumberMasked: 'XXXXXXXX9012',
      ifscCode: 'TEST0123456',
      passbookImageUrl: 'https://s3.example.test/view',
      verificationStatus: 'PENDING_REVIEW',
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
    });
  });

  it('GET bank returns rejectedFields and reasons when REJECTED', async () => {
    const result = await new DriverDetailsService(
      makeRepository({
        bankVerificationStatus: 'REJECTED',
        bankRejectedFields: ['ACCOUNT_NUMBER', 'PASSBOOK'],
        bankRejectionReason: 'Mismatch',
        bankFieldRejectionReasons: {
          ACCOUNT_NUMBER: 'Bad number',
          PASSBOOK: 'Blurry',
        },
      }),
      makeStorage(),
      makeProfileImageStorage(),
    ).getBankDetails('driver-1');

    expect(result.verificationStatus).toBe('REJECTED');
    expect(result.rejectedFields).toEqual(['ACCOUNT_NUMBER', 'PASSBOOK']);
    expect(result.rejectionReason).toBe('Mismatch');
    expect(result.fieldRejectionReasons).toEqual({
      ACCOUNT_NUMBER: 'Bad number',
      PASSBOOK: 'Blurry',
    });
  });

  it('rejects updates to non-rejected fields while REJECTED', async () => {
    const repository = makeRepository({
      bankVerificationStatus: 'REJECTED',
      bankRejectedFields: ['ACCOUNT_NUMBER'],
      bankRejectionReason: 'Bad number',
      bankFieldRejectionReasons: { ACCOUNT_NUMBER: 'Bad number' },
    });

    await expect(
      new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage()).updateBankDetails(
        'driver-1',
        {
          accountHolderName: 'Changed Name',
          accountNumber: '999999999999',
          ifscCode: 'TEST0123456',
        },
      ),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('after rejected account fields are updated, status returns to PENDING_REVIEW', async () => {
    const repository = makeRepository({
      bankVerificationStatus: 'REJECTED',
      bankRejectedFields: ['ACCOUNT_NUMBER'],
      bankRejectionReason: 'Bad number',
      bankFieldRejectionReasons: { ACCOUNT_NUMBER: 'Bad number' },
    });

    await new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage()).updateBankDetails(
      'driver-1',
      {
        accountHolderName: 'Driver Name',
        accountNumber: '999999999999',
        ifscCode: 'TEST0123456',
      },
    );

    expect(repository.updateBankDetails).toHaveBeenCalledWith(
      'driver-1',
      expect.objectContaining({
        accountNumber: '999999999999',
        verificationStatus: 'PENDING_REVIEW',
        rejectedFields: [],
        rejectionReason: null,
        fieldRejectionReasons: null,
      }),
    );
  });

  it('requires rejected account field values to change before resubmit', async () => {
    const repository = makeRepository({
      bankVerificationStatus: 'REJECTED',
      bankRejectedFields: ['ACCOUNT_NUMBER'],
      bankRejectionReason: 'Bad number',
      bankFieldRejectionReasons: { ACCOUNT_NUMBER: 'Bad number' },
    });

    await expect(
      new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage()).updateBankDetails(
        'driver-1',
        {
          accountHolderName: 'Driver Name',
          accountNumber: '123456789012',
          ifscCode: 'TEST0123456',
        },
      ),
    ).rejects.toBeInstanceOf(BadRequestError);
  });

  it('blocks passbook replace while REJECTED unless PASSBOOK was rejected', async () => {
    const repository = makeRepository({
      bankVerificationStatus: 'REJECTED',
      bankRejectedFields: ['ACCOUNT_NUMBER'],
      bankRejectionReason: 'Bad number',
      bankFieldRejectionReasons: { ACCOUNT_NUMBER: 'Bad number' },
    });
    const service = new DriverDetailsService(repository, makeStorage(), makeProfileImageStorage());
    const upload = await service.requestPassbookUploadUrl('driver-1', 'image/jpeg');

    await expect(
      service.completePassbookUpload('driver-1', {
        objectKey: upload.objectKey,
        originalFileName: 'passbook.jpg',
        contentType: 'image/jpeg',
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it('passbook replace clears PASSBOOK rejection and returns PENDING_REVIEW when it was the only rejection', async () => {
    const repository = makeRepository({
      bankVerificationStatus: 'REJECTED',
      bankRejectedFields: ['PASSBOOK'],
      bankRejectionReason: 'Blurry',
      bankFieldRejectionReasons: { PASSBOOK: 'Blurry' },
    });
    const storage = makeStorage();
    const service = new DriverDetailsService(repository, storage, makeProfileImageStorage());
    const upload = await service.requestPassbookUploadUrl('driver-1', 'image/jpeg');

    await service.completePassbookUpload('driver-1', {
      objectKey: upload.objectKey,
      originalFileName: 'passbook.jpg',
      contentType: 'image/jpeg',
    });

    expect(repository.completePassbookUpload).toHaveBeenCalledWith(
      'driver-1',
      expect.objectContaining({ objectKey: upload.objectKey }),
      2048,
      {
        verificationStatus: 'PENDING_REVIEW',
        rejectedFields: [],
        rejectionReason: null,
        fieldRejectionReasons: null,
      },
    );
  });
});

describe('Driver bank verification (admin governance)', () => {
  function seedActiveDriverWithKyc(repo: InMemoryAdminDriversRepository, driverId = 'driver-1') {
    const now = new Date();
    repo.drivers.set(
      driverId,
      new AdminDriverEntity({
        id: driverId,
        driverCode: 'DRV-1001',
        fullName: 'Driver Name',
        email: 'driver@example.test',
        phone: '+919876543210',
        passwordHash: 'hash',
        status: DriverStatus.PENDING_REVIEW,
        zone: 'Ernakulam',
        pincode: '682030',
        locality: 'Kakkanad',
        vehicleType: 'CAR',
        vehicleNumber: null,
        vehicleModel: null,
        createdAt: now,
        updatedAt: now,
      }),
    );

    for (const slot of REQUIRED_KYC_SLOTS) {
      const id = `${slot.documentType}_${slot.side}`;
      repo.documents.set(
        id,
        new AdminDriverDocumentEntity({
          id,
          driverId,
          documentType: slot.documentType,
          side: slot.side,
          objectKey: `driver-documents/${driverId}/${slot.documentType}/${slot.side}/file`,
          originalFileName: 'file.jpg',
          contentType: 'image/jpeg',
          sizeBytes: 1000,
          status: DriverDocumentStatus.APPROVED,
          submittedAt: now,
          reviewedAt: now,
          rejectionReason: null,
          createdAt: now,
          updatedAt: now,
        }),
      );
    }

    repo.seedBankAccount({
      driverId,
      accountHolderName: 'Driver Name',
      accountNumber: '123456789012',
      ifscCode: 'TEST0123456',
      verificationStatus: 'PENDING_REVIEW',
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
      reviewedAt: null,
      updatedAt: now,
    });
  }

  it('admin can approve and reject bank verification', async () => {
    const repo = new InMemoryAdminDriversRepository();
    seedActiveDriverWithKyc(repo);
    const now = new Date();
    repo.seedDocument(
      new AdminDriverDocumentEntity({
        id: 'PASSBOOK_SINGLE',
        driverId: 'driver-1',
        documentType: 'PASSBOOK' as DriverDocumentType,
        side: DriverDocumentSide.SINGLE,
        objectKey: 'drivers/driver-1/passbook/file.jpg',
        originalFileName: 'passbook.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 1000,
        status: DriverDocumentStatus.UPLOADED,
        submittedAt: now,
        reviewedAt: null,
        rejectionReason: null,
        createdAt: now,
        updatedAt: now,
      }),
    );
    const service = new AdminDriversService(repo, {
      createUploadUrl: async () => ({ uploadUrl: '', expiresAt: '' }),
      createDownloadUrl: async () => ({ viewUrl: 'https://s3.example.test/view', expiresAt: '' }),
      getObjectMetadata: async () => ({ contentType: undefined, sizeBytes: undefined }),
    });

    const approved = await service.reviewDriverBank('driver-1', { status: 'APPROVED' });
    expect(approved.verificationStatus).toBe('APPROVED');
    expect(approved.rejectedFields).toEqual([]);
    expect(
      Array.from(repo.documents.values()).find((d) => String(d.documentType) === 'PASSBOOK')
        ?.status
    ).toBe(DriverDocumentStatus.APPROVED);

    const rejected = await service.reviewDriverBank('driver-1', {
      status: 'REJECTED',
      rejectedFields: ['ACCOUNT_NUMBER', 'PASSBOOK'],
      rejectionReason: 'Account number does not match passbook',
      fieldRejectionReasons: {
        ACCOUNT_NUMBER: 'Digits do not match',
        PASSBOOK: 'Blurry image',
      },
    });
    expect(rejected.verificationStatus).toBe('REJECTED');
    expect(rejected.rejectedFields).toEqual(['ACCOUNT_NUMBER', 'PASSBOOK']);
    expect(rejected.fieldRejectionReasons).toMatchObject({
      ACCOUNT_NUMBER: 'Digits do not match',
      PASSBOOK: 'Blurry image',
    });
    expect(
      Array.from(repo.documents.values()).find((d) => String(d.documentType) === 'PASSBOOK')
        ?.status
    ).toBe(DriverDocumentStatus.REJECTED);
    // Bank desk owns verificationStatus — passbook sync must not overwrite it again.
    expect(repo.bankAccounts.get('driver-1')?.verificationStatus).toBe('REJECTED');
  });

  it('driver activation succeeds even when bank verification is REJECTED', async () => {
    const repo = new InMemoryAdminDriversRepository();
    seedActiveDriverWithKyc(repo);
    repo.seedBankAccount({
      driverId: 'driver-1',
      accountHolderName: 'Driver Name',
      accountNumber: '123456789012',
      ifscCode: 'TEST0123456',
      verificationStatus: 'REJECTED',
      rejectedFields: ['IFSC_CODE'],
      rejectionReason: 'Invalid IFSC',
      fieldRejectionReasons: { IFSC_CODE: 'Invalid IFSC' },
      reviewedAt: new Date(),
      updatedAt: new Date(),
    });

    const service = new AdminDriversService(repo, {
      createUploadUrl: async () => ({ uploadUrl: '', expiresAt: '' }),
      createDownloadUrl: async () => ({ viewUrl: '', expiresAt: '' }),
      getObjectMetadata: async () => ({ contentType: undefined, sizeBytes: undefined }),
    });

    const result = await service.activateDriver('driver-1');
    expect(result.newStatus).toBe(DriverStatus.ACTIVE);
    expect(repo.bankAccounts.get('driver-1')?.verificationStatus).toBe('REJECTED');
  });

  it('GET admin bank details includes verification status', async () => {
    const repo = new InMemoryAdminDriversRepository();
    seedActiveDriverWithKyc(repo);
    repo.documents.set(
      'PASSBOOK_SINGLE',
      new AdminDriverDocumentEntity({
        id: 'PASSBOOK_SINGLE',
        driverId: 'driver-1',
        documentType: 'PASSBOOK' as DriverDocumentType,
        side: DriverDocumentSide.SINGLE,
        objectKey: 'drivers/driver-1/passbook/file.jpg',
        originalFileName: 'passbook.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 1000,
        status: DriverDocumentStatus.UPLOADED,
        submittedAt: new Date(),
        reviewedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
    );

    const service = new AdminDriversService(repo, {
      createUploadUrl: async () => ({ uploadUrl: '', expiresAt: '' }),
      createDownloadUrl: async () => ({ viewUrl: 'https://s3.example.test/view', expiresAt: '' }),
      getObjectMetadata: async () => ({ contentType: undefined, sizeBytes: undefined }),
    });

    const details = await service.getDriverBankDetails('driver-1');
    expect(details).toMatchObject({
      accountHolderName: 'Driver Name',
      accountNumber: '123456789012',
      verificationStatus: 'PENDING_REVIEW',
      passbookDocumentStatus: DriverDocumentStatus.UPLOADED,
      passbookImageUrl: 'https://s3.example.test/view',
      rejectedFields: [],
    });
  });
});
