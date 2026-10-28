import { describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaAdminStatementsRepository } from '../../src/modules/admin-statements/repositories/admin-statements.repository.js';
import { ConflictError } from '../../src/shared/errors/app.error.js';

describe('Statement approval concurrency', () => {
  it('rejects stale review decisions without reading or publishing a replacement state', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const findUniqueOrThrow = vi.fn();
    const tx = { statement: { updateMany, findUniqueOrThrow } };
    const db = {
      $transaction: (callback: (transaction: typeof tx) => unknown) => callback(tx),
    } as unknown as PrismaClient;
    const repository = new PrismaAdminStatementsRepository(db);
    const version = new Date('2026-10-01T00:00:00Z');
    await expect(
      repository.updateStatus('statement', {
        status: 'PUBLISHED',
        expectedStatus: 'PENDING_VERIFICATION',
        expectedUpdatedAt: version,
        verifierAdminId: 'second-admin',
      })
    ).rejects.toThrow(ConflictError);
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: 'statement', status: 'PENDING_VERIFICATION', updatedAt: version },
      data: { status: 'PUBLISHED', verifierAdminId: 'second-admin' },
    });
    expect(findUniqueOrThrow).not.toHaveBeenCalled();
  });
});

describe('Normalized statement relations', () => {
  it.each([null, { userId: 'admin-id', user: { email: 'admin@example.com' } }])(
    'reads a statement with creator %j',
    async (creatorAdmin) => {
      const statement = {
        id: 'statement-id',
        creatorAdminId: creatorAdmin?.userId ?? null,
        creatorAdmin,
        company: {
          id: 'company-id',
          companyName: 'Example',
          contactPerson: 'Contact',
          user: { email: 'company@example.com', phone: '+919876543210' },
        },
        lineItems: [],
      };
      const prisma = {
        statement: { findUnique: vi.fn().mockResolvedValue(statement) },
      } as unknown as PrismaClient;
      const result = await new PrismaAdminStatementsRepository(prisma).findById(statement.id);
      expect(result?.creatorAdmin).toEqual(
        creatorAdmin ? { id: creatorAdmin.userId, email: creatorAdmin.user.email } : null
      );
      expect(result?.company.contactEmail).toBe('company@example.com');
    }
  );
});
