import { describe, it, expect, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { AdminDriversService } from '../../src/modules/admin-drivers/services/admin-drivers.service.js';
import { PrismaAdminDriversRepository } from '../../src/modules/admin-drivers/repositories/admin-drivers.repository.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import { AdminDriverEntity, DriverStatus, DriverDocumentSide, DriverDocumentStatus } from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

const driverId = randomUUID();
const bankAccount = {
  accountHolderName: 'Ramesh Nair',
  accountNumber: '123456789012',
  ifscCode: 'SBIN0001234',
  bankName: null,
  verificationStatus: 'PENDING_REVIEW',
  rejectedFields: [],
  rejectionReason: null,
  fieldRejectionReasons: null,
  reviewedAt: null,
};
const passbook = {
  id: randomUUID(), driverId, documentType: 'PASSBOOK' as const, side: DriverDocumentSide.SINGLE,
  objectKey: `drivers/${driverId}/passbook/image.jpg`, status: DriverDocumentStatus.UPLOADED,
  originalFileName: 'passbook.jpg', contentType: 'image/jpeg', sizeBytes: 1000,
  submittedAt: new Date(), reviewedAt: null, rejectionReason: null,
};

function setup() {
  const driver = new AdminDriverEntity({
    id: driverId, driverCode: 'DRV-TEST', fullName: 'Ramesh Nair', phone: '+919876543210',
    email: null, passwordHash: 'private', status: DriverStatus.PENDING_REVIEW,
    zone: null, pincode: null, locality: null, vehicleType: null, vehicleNumber: null,
    vehicleModel: null, createdAt: new Date(), updatedAt: new Date(),
  });
  const repository = new InMemoryAdminDriversRepository();
  repository.seedDriver(driver);
  const createDownloadUrl = vi.fn().mockResolvedValue({ viewUrl: 'https://example.com/signed-passbook', expiresAt: 'later' });
  const storage = { createDownloadUrl, createUploadUrl: vi.fn(), getObjectMetadata: vi.fn() };
  const service = new AdminDriversService(repository, storage);
  return { driver, repository, service, createDownloadUrl };
}

describe('Admin onboarding bank inspection', () => {
  it('returns all saved preferred zone names in the onboarding detail', async () => {
    const { driver } = setup();
    const findUnique = vi.fn().mockResolvedValue({
      ...driver,
      zone: 'Kochi',
      region: { name: 'Kochi' },
      assignedRegions: [{ region: { name: 'Alappuzha' } }, { region: { name: 'Kochi' } }],
    });
    const repository = new PrismaAdminDriversRepository({ driver: { findUnique } } as any);

    const result = await new AdminDriversService(repository).getOnboardingDocuments(driverId);

    expect(findUnique.mock.calls[0][0].include.assignedRegions.select).toEqual({
      region: { select: { name: true } },
    });
    expect(result.driver.preferredZones).toEqual(['Kochi', 'Alappuzha']);
  });

  it('returns bank details and a signed passbook URL without exposing the storage key', async () => {
    const { driver, repository, service, createDownloadUrl } = setup();
    vi.spyOn(repository, 'findDriverWithAllDocuments').mockResolvedValue({ driver, documents: [], bankAccount, bankDocument: passbook } as any);
    const result = await service.getOnboardingDocuments(driverId);
    expect(result.bankAccount).toEqual(bankAccount);
    expect(result.bankDocument).toMatchObject({ id: passbook.id, documentType: 'PASSBOOK', status: 'UPLOADED', viewUrl: 'https://example.com/signed-passbook' });
    expect(result.bankDocument).not.toHaveProperty('objectKey');
    expect(createDownloadUrl).toHaveBeenCalledWith(passbook.objectKey);
    expect(result.documents).toEqual([]);
    expect(result.slots).toHaveLength(7);
    expect(result.compliance).toMatchObject({ totalRequired: 7, missingCount: 6, approvedCount: 0 });
    expect(result.slots.some((s) => s.documentType === 'PASSBOOK' && s.isApproved)).toBe(false);
  });

  it('returns null bank fields when the driver has no saved bank data', async () => {
    const { service } = setup();
    const result = await service.getOnboardingDocuments(driverId);
    expect(result.bankAccount).toBeNull();
    expect(result.bankDocument).toBeNull();
  });

  it('keeps document metadata when URL signing fails', async () => {
    const { driver, repository, service, createDownloadUrl } = setup();
    vi.spyOn(repository, 'findDriverWithAllDocuments').mockResolvedValue({ driver, documents: [], bankDocument: passbook } as any);
    createDownloadUrl.mockRejectedValue(new Error('storage unavailable'));
    const result = await service.getOnboardingDocuments(driverId);
    expect(result.bankDocument).toMatchObject({ id: passbook.id, viewUrl: null });
  });

  it('does not sign a passbook that is still pending upload', async () => {
    const { driver, repository, service, createDownloadUrl } = setup();
    vi.spyOn(repository, 'findDriverWithAllDocuments').mockResolvedValue({ driver, documents: [], bankDocument: { ...passbook, status: DriverDocumentStatus.PENDING_UPLOAD } } as any);
    expect((await service.getOnboardingDocuments(driverId)).bankDocument?.viewUrl).toBeNull();
    expect(createDownloadUrl).not.toHaveBeenCalled();
  });

  it('loads the normalized bank relation and separates passbook from KYC documents', async () => {
    const { driver } = setup();
    const findUnique = vi.fn().mockResolvedValue({
      ...driver, user: { fullName: driver.fullName, phone: driver.phone, email: null, passwordHash: 'private' },
      bankAccount, documents: [passbook],
    });
    const repository = new PrismaAdminDriversRepository({ driver: { findUnique } } as any);
    const result = await repository.findDriverWithAllDocuments(driverId);
    expect(findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { id: driverId }, include: expect.objectContaining({ bankAccount: expect.any(Object), user: expect.any(Object) }) }));
    expect(result?.bankAccount).toEqual(bankAccount);
    expect(result?.bankDocument).toMatchObject({ documentType: 'PASSBOOK', objectKey: passbook.objectKey });
    expect(result?.documents).toEqual([]);
    expect(result?.driver.fullName).toBe(driver.fullName);
  });
});
