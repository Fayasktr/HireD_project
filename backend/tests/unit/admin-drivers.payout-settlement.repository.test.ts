import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import { PrismaAdminDriversRepository } from '../../src/modules/admin-drivers/repositories/admin-drivers.repository';
import { ConflictError } from '../../src/shared/errors/app.error';

function setup() {
  const input = {
    batchNumber: 'PO-TEST', settledByAdminId: 'admin', idempotencyKey: 'settle-test',
    notes: null, totalAmount: 10.25, tripsCount: 1, driversCount: 1,
    tripIds: ['trip'], items: [{ driverId: 'driver', amount: 10.25, tripsCount: 1 }],
  };
  const batch = { id: 'batch', ...input, items: [], tripCommercials: [] };
  const entries = new Map<string, any>();
  const tx = {
    driverMonthlyPayout: { findMany: vi.fn().mockResolvedValue([]) },
    trip: { findFirst: vi.fn().mockResolvedValue(null) },
    financialTransaction: {
      createMany: vi.fn(async ({ data }: any) => {
        for (const entry of data) if (!entries.has(entry.idempotencyKey)) entries.set(entry.idempotencyKey, entry);
        return { count: data.length };
      }),
      findUnique: vi.fn(async ({ where }: any) => entries.get(where.idempotencyKey) ?? null),
    },
    tripCommercial: {
      findMany: vi.fn().mockResolvedValue([
        { tripId: 'trip', walletCreditAmount: new Prisma.Decimal('10.25'), trip: { driverId: 'driver' } },
      ]),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    driverPayoutBatch: {
      create: vi.fn().mockResolvedValue(batch), findUnique: vi.fn().mockResolvedValue(batch),
    },
    driverPayoutBatchItem: { createMany: vi.fn().mockResolvedValue({ count: 1 }) },
  };
  const prisma = {
    $transaction: vi.fn(async (fn: (client: typeof tx) => unknown) => fn(tx)),
    driverPayoutBatch: { findUnique: vi.fn().mockResolvedValue(null) },
  };
  return { repository: new PrismaAdminDriversRepository(prisma as any), prisma, tx, input, batch };
}

describe('Payout settlement persistence', () => {
  it('blocks held periods even when discovery occurred before the hold', async () => {
    const { repository, tx, input } = setup();
    tx.driverMonthlyPayout.findMany.mockResolvedValue([
      { driverId: 'driver', month: '2025-12' },
      { driverId: 'driver', month: '2026-01' },
    ]);
    tx.trip.findFirst.mockResolvedValue({id:'trip'} as any);
    await expect(repository.createPayoutBatch(input)).rejects.toThrow('on hold');
    expect(tx.driverPayoutBatch.create).not.toHaveBeenCalled();
    expect(tx.trip.findFirst).toHaveBeenCalledTimes(1);
    expect(tx.trip.findFirst.mock.calls[0][0].where.OR).toHaveLength(2);
  });
  it('records a batch and claims pending earnings in a serializable transaction', async () => {
    const { repository, prisma, tx, input } = setup();
    await expect(repository.createPayoutBatch(input)).resolves.toMatchObject({
      batch: { id: 'batch' }, created: true,
    });
    expect(prisma.$transaction).toHaveBeenCalledWith(expect.any(Function), { isolationLevel: 'Serializable' });
    expect(tx.tripCommercial.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ payoutBatchId: null, walletCreditAmount: { gt: 0 } }),
    }));
    expect(tx.tripCommercial.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { tripId: { in: ['trip'] }, payoutBatchId: null },
      data: expect.objectContaining({ payoutBatchId: 'batch', payoutStatus: 'SETTLED' }),
    }));
  });

  it.each(['missing earnings', 'changed amount', 'changed driver', 'duplicate trips', 'duplicate items'])(
    'rejects %s before creating a batch', async (scenario) => {
      const { repository, tx, input } = setup();
      if (scenario === 'missing earnings') tx.tripCommercial.findMany.mockResolvedValue([]);
      if (scenario === 'changed amount') input.items[0]!.amount = 10;
      if (scenario === 'changed driver') input.items[0]!.driverId = 'other';
      if (scenario === 'duplicate trips') input.tripIds.push('trip');
      if (scenario === 'duplicate items') input.items.push(input.items[0]!);
      await expect(repository.createPayoutBatch(input)).rejects.toBeInstanceOf(ConflictError);
      expect(tx.driverPayoutBatch.create).not.toHaveBeenCalled();
    },
  );

  it('aborts when a trip cannot be claimed', async () => {
    const { repository, tx, input } = setup();
    tx.tripCommercial.updateMany.mockResolvedValue({ count: 0 });
    await expect(repository.createPayoutBatch(input)).rejects.toBeInstanceOf(ConflictError);
    expect(tx.driverPayoutBatch.findUnique).not.toHaveBeenCalled();
  });

  it.each(['P2034', 'P2002'])('returns the winning batch on a same-key %s race', async (code) => {
    const { repository, prisma, input, batch } = setup();
    prisma.$transaction.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('race', { code, clientVersion: '5' }));
    prisma.driverPayoutBatch.findUnique.mockResolvedValue(batch);
    await expect(repository.createPayoutBatch(input)).resolves.toMatchObject({
      batch: { id: 'batch' }, created: false,
    });
    expect(prisma.driverPayoutBatch.findUnique).toHaveBeenCalledWith(expect.objectContaining({
      where: { idempotencyKey: input.idempotencyKey },
    }));
  });

  it('reports a retryable conflict when a different request settles first', async () => {
    const { repository, prisma, input } = setup();
    prisma.$transaction.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('race', { code: 'P2034', clientVersion: '5' }));
    await expect(repository.createPayoutBatch(input)).rejects.toBeInstanceOf(ConflictError);
  });

  it('propagates unrelated database failures', async () => {
    const { repository, prisma, input } = setup();
    const failure = new Error('database unavailable');
    prisma.$transaction.mockRejectedValue(failure);
    await expect(repository.createPayoutBatch(input)).rejects.toBe(failure);
    expect(prisma.driverPayoutBatch.findUnique).not.toHaveBeenCalled();
  });
});
