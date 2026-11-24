import { describe, expect, it, vi } from 'vitest';
import { Prisma, AdminRole as PrismaAdminRole, UserStatus as PrismaUserStatus } from '@prisma/client';
import { PrismaAdminManagementRepository } from '../../src/modules/super-admin-management/repositories/super-admin-management.repository.js';
import { DuplicateError } from '../../src/shared/errors/app.error.js';
import { UserStatus } from '../../src/modules/auth/types/auth.types.js';

const now = new Date('2026-10-26T00:00:00.000Z');
const regionA = { id: 'b1111111-1111-1111-1111-111111111111', name: 'Kochi', code: 'COK' };
const regionB = { id: 'b2222222-2222-2222-2222-222222222222', name: 'Bengaluru', code: 'BLR' };

function makeRawAdmin(overrides: Partial<Record<string, unknown>> = {}) {
  return {
    userId: 'a2222222-2222-2222-2222-222222222222',
    role: PrismaAdminRole.OPERATIONS_EXECUTIVE,
    canViewPrices: true,
    user: {
      id: 'a2222222-2222-2222-2222-222222222222',
      fullName: 'Ops Lead',
      email: 'ops@example.com',
      phone: '+919999999999',
      status: PrismaUserStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
    },
    regions: [
      { adminId: 'a2222222-2222-2222-2222-222222222222', regionId: regionA.id, assignedAt: now, region: regionA },
    ],
    ...overrides,
  };
}

describe('PrismaAdminManagementRepository', () => {
  it('queries and maps the regions relation in findById', async () => {
    const findFirst = vi.fn().mockResolvedValue(makeRawAdmin());
    const repository = new PrismaAdminManagementRepository({ admin: { findFirst } } as any);

    const result = await repository.findById('a2222222-2222-2222-2222-222222222222');

    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          regions: expect.objectContaining({
            orderBy: { assignedAt: 'asc' },
          }),
        }),
      })
    );
    expect(result).toEqual({
      id: 'a2222222-2222-2222-2222-222222222222',
      fullName: 'Ops Lead',
      email: 'ops@example.com',
      phone: '+919999999999',
      role: 'OPERATIONS_EXECUTIVE',
      canViewPrices: true,
      regionIds: [regionA.id],
      regions: [regionA],
      status: UserStatus.ACTIVE,
      createdAt: now,
      updatedAt: now,
    });
  });

  it('filters by regions relation in findAndCount', async () => {
    const findMany = vi.fn().mockReturnValue('findManyPromise');
    const count = vi.fn().mockReturnValue('countPromise');
    const $transaction = vi.fn().mockResolvedValue([[makeRawAdmin()], 1]);
    const repository = new PrismaAdminManagementRepository({
      admin: { findMany, count },
      $transaction,
    } as any);

    const result = await repository.findAndCount({
      page: 1,
      limit: 10,
      regionId: regionA.id,
      status: 'INACTIVE',
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          regions: { some: { regionId: regionA.id } },
          user: { status: { not: PrismaUserStatus.ACTIVE } },
        }),
      })
    );
    expect(result.total).toBe(1);
    expect(result.items[0].regionIds).toEqual([regionA.id]);
  });

  it('creates admin regions via the regions relation', async () => {
    const tx = {
      user: { create: vi.fn().mockResolvedValue({ id: 'a3333333-3333-3333-3333-333333333333' }) },
      admin: { create: vi.fn().mockResolvedValue(makeRawAdmin({ regions: [{ region: regionA }, { region: regionB }] })) },
    };
    const repository = new PrismaAdminManagementRepository({
      $transaction: (fn: (client: typeof tx) => unknown) => fn(tx),
    } as any);

    const created = await repository.create({
      fullName: 'Ops Lead',
      email: 'ops@example.com',
      phone: '+919999999999',
      passwordHash: 'hash',
      role: 'OPERATIONS_EXECUTIVE',
      regionIds: [regionA.id, regionB.id],
      canViewPrices: true,
    });

    expect(tx.admin.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          userId: 'a3333333-3333-3333-3333-333333333333',
          role: PrismaAdminRole.OPERATIONS_EXECUTIVE,
          regions: {
            createMany: {
              data: [{ regionId: regionA.id }, { regionId: regionB.id }],
            },
          },
        }),
      })
    );
    expect(created.regionIds).toEqual([regionA.id, regionB.id]);
  });

  it('maps duplicate phone constraint errors to DuplicateError', async () => {
    const prismaError = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '5.22.0',
      meta: { target: ['phone'] },
    });
    const repository = new PrismaAdminManagementRepository({
      $transaction: vi.fn().mockRejectedValue(prismaError),
    } as any);

    await expect(
      repository.create({
        email: 'dup@example.com',
        phone: '+919999999999',
        passwordHash: 'hash',
        role: 'ADMIN',
      })
    ).rejects.toBeInstanceOf(DuplicateError);
  });

  it('records admin status audit via Prisma model in updateStatus', async () => {
    const adminId = '31e91ee3-ca9e-4e78-8b7f-471fb088e701';
    const actorId = '62593f69-54a0-46fb-9be6-db83fb560be8';
    const tx = {
      user: {
        findUniqueOrThrow: vi.fn().mockResolvedValue({ status: PrismaUserStatus.DEACTIVATED }),
        update: vi.fn().mockResolvedValue({}),
      },
      adminStatusAudit: {
        create: vi.fn().mockResolvedValue({}),
      },
      refreshToken: {
        updateMany: vi.fn().mockResolvedValue({ count: 0 }),
      },
      admin: {
        findUniqueOrThrow: vi.fn().mockResolvedValue(
          makeRawAdmin({
            userId: adminId,
            user: { ...makeRawAdmin().user, id: adminId, status: PrismaUserStatus.ACTIVE },
          })
        ),
      },
    };
    const repository = new PrismaAdminManagementRepository({
      $transaction: (fn: (client: typeof tx) => unknown) => fn(tx),
    } as any);

    const updated = await repository.updateStatus({
      adminId,
      changedByAdminId: actorId,
      status: UserStatus.ACTIVE,
    });

    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: adminId },
      data: { status: PrismaUserStatus.ACTIVE },
    });
    expect(tx.adminStatusAudit.create).toHaveBeenCalledWith({
      data: {
        adminId,
        changedByAdminId: actorId,
        previousStatus: PrismaUserStatus.DEACTIVATED,
        newStatus: PrismaUserStatus.ACTIVE,
        deactivationReason: null,
      },
    });
    expect(tx.refreshToken.updateMany).not.toHaveBeenCalled();
    expect(updated.status).toBe(UserStatus.ACTIVE);
  });
});
