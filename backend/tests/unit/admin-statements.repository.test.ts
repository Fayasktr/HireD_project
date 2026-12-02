import { describe, expect, it, vi } from 'vitest';
import { Prisma, PrismaClient } from '@prisma/client';
import { PrismaAdminStatementsRepository } from '@/modules/admin-statements/repositories/admin-statements.repository.js';
import { ConflictError } from '@/shared/errors/app.error.js';

describe('Statement approval concurrency', () => {
  it('records the maker, then posts the company charge and resolves the approval in the statement transaction', async () => {
    const reviewedAt = new Date('2026-10-31T12:00:00Z');
    const record = {
      id: 'statement',
      statementNumber: 'STMT-202610',
      companyId: 'company',
      company: { id: 'company', companyName: 'Partner' },
      month: '2026-10',
      status: 'PENDING_VERIFICATION',
      totalTripAmount: new Prisma.Decimal('1500'),
      totalExpenses: new Prisma.Decimal('25'),
      tripsCount: 1,
      firstApproverAdminId: 'maker',
      notes: null,
      lineItems: [],
    };
    const createMany = vi.fn().mockResolvedValue({ count: 1 });
    const approvalRequest = {
      create: vi.fn(),
      updateMany: vi.fn().mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 }),
    };
    const tx = {
      approvalRequest,
      statement: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        findUniqueOrThrow: vi.fn()
          .mockResolvedValueOnce(record)
          .mockResolvedValue({ ...record, status: 'PUBLISHED', publishedAt: reviewedAt, secondVerifiedAt: reviewedAt, verifierAdminId: 'checker' }),
      },
      financialTransaction: {
        createMany,
        findUnique: vi.fn(async () => createMany.mock.calls[0][0].data[0]),
      },
    };
    const db = {
      $transaction: (callback: (transaction: typeof tx) => unknown) => callback(tx),
    } as unknown as PrismaClient;
    const repository = new PrismaAdminStatementsRepository(db);

    await repository.updateStatus(record.id, { status: 'PENDING_VERIFICATION', expectedStatus: 'DRAFT' });
    expect(approvalRequest.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        targetType: 'STATEMENT', targetId: record.id, requestedById: 'maker',
        payloadJson: expect.objectContaining({ totalAmount: 1525 }),
      }),
    });
    expect(createMany).not.toHaveBeenCalled();

    await repository.updateStatus(record.id, { status: 'PUBLISHED', expectedStatus: 'PENDING_VERIFICATION', approvalRequestId: 'current' });
    expect(createMany).toHaveBeenCalledWith({
      data: [expect.objectContaining({ amount: '1500.00', idempotencyKey: 'invoice:statement', category: 'COMPANY_INVOICE_CHARGE' })],
      skipDuplicates: true,
    });
    expect(approvalRequest.updateMany).toHaveBeenCalledWith({
      where: { targetType: 'STATEMENT', targetId: record.id, status: 'PENDING', id: 'current' },
      data: { status: 'APPROVED', reviewedById: 'checker', reviewedAt, rejectionReason: null },
    });
    await expect(repository.updateStatus(record.id, {
      status: 'PUBLISHED', expectedStatus: 'PENDING_VERIFICATION', approvalRequestId: 'stale',
    })).rejects.toThrow(ConflictError);
    expect(createMany).toHaveBeenCalledTimes(1);
  });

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
