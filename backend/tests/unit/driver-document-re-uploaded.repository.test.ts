import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaDriverOnboardingRepository } from '../../src/modules/driver-onboarding/repositories/driver-onboarding.repository.js';

describe('completeDocumentUpload RE_UPLOADED status', () => {
  let upsert: ReturnType<typeof vi.fn>;
  let updateMany: ReturnType<typeof vi.fn>;
  let repository: PrismaDriverOnboardingRepository;

  beforeEach(() => {
    upsert = vi.fn().mockResolvedValue({ id: 'doc-1', status: 'RE_UPLOADED' });
    updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const db = {
      driverDocument: { upsert, updateMany },
      driver: {
        update: vi.fn().mockResolvedValue({}),
        findUnique: vi.fn(),
      },
      $transaction: vi.fn(async (fn: (tx: any) => Promise<unknown>) =>
        fn({
          driver: { update: vi.fn().mockResolvedValue({}) },
          driverDocument: { updateMany },
        })
      ),
    };
    repository = new PrismaDriverOnboardingRepository(db as any);
  });

  it('sets UPLOADED on create and RE_UPLOADED on update', async () => {
    await repository.completeDocumentUpload('driver-1', 'PAN', 'SINGLE', {
      objectKey: 'kyc/pan.jpg',
      originalFileName: 'pan.jpg',
      contentType: 'image/jpeg',
      sizeBytes: 100,
    });

    expect(upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        create: expect.objectContaining({ status: 'UPLOADED' }),
        update: expect.objectContaining({ status: 'RE_UPLOADED' }),
      })
    );
  });

  it('promotes UPLOADED and RE_UPLOADED to PENDING_REVIEW on submit', async () => {
    await repository.submitDocumentsForReview('driver-1');

    expect(updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { driverId: 'driver-1', status: { in: ['UPLOADED', 'RE_UPLOADED'] } },
        data: expect.objectContaining({ status: 'PENDING_REVIEW' }),
      })
    );
  });
});
