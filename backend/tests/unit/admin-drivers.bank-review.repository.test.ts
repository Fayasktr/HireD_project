import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import { PrismaAdminDriversRepository } from '../../src/modules/admin-drivers/repositories/admin-drivers.repository.js';
import { DriverDocumentStatus } from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

function setup() {
  const document = { id: 'passbook-id', objectKey: 'passbook-key', status: 'UPLOADED', updatedAt: new Date() };
  const tx = {
    driver: { findUnique: vi.fn().mockResolvedValue({ id: 'driver-id' }) },
    driverDocument: {
      findUnique: vi.fn().mockResolvedValue(document),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    driverBankAccount: {
      findUnique: vi.fn().mockResolvedValue({ driverId: 'driver-id' }),
      update: vi.fn().mockResolvedValue({}),
    },
  };
  const repository = new PrismaAdminDriversRepository({
    $transaction: (fn: (client: typeof tx) => unknown) => fn(tx),
  } as any);
  return { repository, tx, document };
}

describe('Bank review persistence', () => {
  it('writes only the current passbook version and clears rejection reason on approval', async () => {
    const { repository, tx, document } = setup();
    await repository.reviewBankDocument('driver-id', {
      status: DriverDocumentStatus.APPROVED,
      rejectionReason: 'old reason',
    });
    expect(tx.driverDocument.findUnique).toHaveBeenCalledWith({
      where: {
        driverId_documentType_side: {
          driverId: 'driver-id',
          documentType: 'PASSBOOK',
          side: 'SINGLE',
        },
      },
    });
    expect(tx.driverDocument.updateMany).toHaveBeenCalledWith({
      where: { id: document.id, objectKey: document.objectKey, updatedAt: document.updatedAt },
      data: { status: 'APPROVED', rejectionReason: null, reviewedAt: expect.any(Date) },
    });
    expect(tx.driverBankAccount.update).toHaveBeenCalledWith({
      where: { driverId: 'driver-id' },
      data: {
        verificationStatus: 'APPROVED',
        rejectedFields: [],
        rejectionReason: null,
        fieldRejectionReasons: Prisma.DbNull,
        reviewedAt: expect.any(Date),
      },
    });
  });
  it('rejects concurrent replacement or review', async () => {
    const { repository, tx } = setup();
    tx.driverDocument.updateMany.mockResolvedValue({ count: 0 });
    await expect(repository.reviewBankDocument('driver-id', { status: DriverDocumentStatus.APPROVED })).rejects.toThrow('changed during review');
  });
  it('does not review pending uploads', async () => {
    const { repository, tx, document } = setup();
    tx.driverDocument.findUnique.mockResolvedValue({ ...document, status: 'PENDING_UPLOAD' });
    await expect(repository.reviewBankDocument('driver-id', { status: DriverDocumentStatus.REJECTED, rejectionReason: 'Unreadable' })).rejects.toThrow('must be uploaded');
    expect(tx.driverDocument.updateMany).not.toHaveBeenCalled();
  });
});
