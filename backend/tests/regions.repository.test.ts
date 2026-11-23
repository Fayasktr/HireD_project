import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { PrismaRegionRepository } from '../src/modules/regions/repositories/region.repository.js';
import { DuplicateError } from '../src/shared/errors/app.error.js';

function createMockPrisma() {
  const now = new Date('2026-11-20T08:00:00.000Z');
  const sample = {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Ernakulam',
    code: 'EKM',
    isActive: true,
    createdAt: now,
    updatedAt: now,
  };

  const prisma = {
    region: {
      findUnique: vi.fn().mockResolvedValue(sample),
      findFirst: vi.fn().mockResolvedValue(sample),
      findMany: vi.fn().mockResolvedValue([sample]),
      count: vi.fn().mockResolvedValue(1),
      create: vi.fn().mockResolvedValue(sample),
      update: vi.fn().mockResolvedValue(sample),
    },
    $transaction: vi.fn(async (ops: Promise<unknown>[]) => Promise.all(ops)),
  };

  return { prisma, sample };
}

describe('PrismaRegionRepository', () => {
  it('queries by id, name (case-insensitive), and code (case-insensitive)', async () => {
    const { prisma, sample } = createMockPrisma();
    const repo = new PrismaRegionRepository(prisma as any);

    expect(await repo.findById(sample.id)).toEqual(sample);
    expect(prisma.region.findUnique).toHaveBeenCalledWith({ where: { id: sample.id } });

    expect(await repo.findByName('ernakulam')).toEqual(sample);
    expect(prisma.region.findFirst).toHaveBeenCalledWith({
      where: { name: { equals: 'ernakulam', mode: 'insensitive' } },
    });

    expect(await repo.findByCode('ekm')).toEqual(sample);
    expect(prisma.region.findFirst).toHaveBeenCalledWith({
      where: { code: { equals: 'ekm', mode: 'insensitive' } },
    });
  });

  it('builds search, isActive, and pagination filters in findAndCount', async () => {
    const { prisma, sample } = createMockPrisma();
    const repo = new PrismaRegionRepository(prisma as any);

    const result = await repo.findAndCount({ page: 2, limit: 5, search: 'ekm', isActive: true });

    expect(result).toEqual({ items: [sample], total: 1 });
    expect(prisma.region.findMany).toHaveBeenCalledWith({
      where: {
        isActive: true,
        OR: [
          { name: { contains: 'ekm', mode: 'insensitive' } },
          { code: { contains: 'ekm', mode: 'insensitive' } },
        ],
      },
      skip: 5,
      take: 5,
      orderBy: { createdAt: 'desc' },
    });
    expect(prisma.region.count).toHaveBeenCalledWith({
      where: {
        isActive: true,
        OR: [
          { name: { contains: 'ekm', mode: 'insensitive' } },
          { code: { contains: 'ekm', mode: 'insensitive' } },
        ],
      },
    });
  });

  it('updates only provided fields', async () => {
    const { prisma, sample } = createMockPrisma();
    const repo = new PrismaRegionRepository(prisma as any);

    await repo.update(sample.id, { isActive: false });

    expect(prisma.region.update).toHaveBeenCalledWith({
      where: { id: sample.id },
      data: { isActive: false },
    });
  });

  it('maps Prisma P2002 unique violations on code and name to DuplicateError', async () => {
    const { prisma, sample } = createMockPrisma();
    const repo = new PrismaRegionRepository(prisma as any);

    const codeError = new Prisma.PrismaClientKnownRequestError('Unique failed', {
      code: 'P2002',
      clientVersion: '5.22.0',
      meta: { target: ['code'] },
    });
    prisma.region.create.mockRejectedValueOnce(codeError);

    await expect(repo.create({ name: 'Kochi', code: 'EKM', isActive: true })).rejects.toBeInstanceOf(
      DuplicateError
    );

    const nameError = new Prisma.PrismaClientKnownRequestError('Unique failed', {
      code: 'P2002',
      clientVersion: '5.22.0',
      meta: { target: ['name'] },
    });
    prisma.region.update.mockRejectedValueOnce(nameError);

    await expect(repo.update(sample.id, { name: 'Ernakulam' })).rejects.toBeInstanceOf(DuplicateError);
  });

  it('rethrows non-P2002 database errors', async () => {
    const { prisma } = createMockPrisma();
    const repo = new PrismaRegionRepository(prisma as any);

    prisma.region.create.mockRejectedValueOnce(new Error('DB connection lost'));

    await expect(repo.create({ name: 'Kochi', code: 'KCH', isActive: true })).rejects.toThrow(
      'DB connection lost'
    );
  });
});
