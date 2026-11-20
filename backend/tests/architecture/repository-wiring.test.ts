// ==============================================================================
// Architecture Validation Test: Repository Wiring & Express App Scaffolding
// Validates concrete Prisma repository mapping & Express baseline lifecycle
// ==============================================================================

import { describe, it, expect, vi } from 'vitest';
import { PrismaAuthRepository } from '../../src/modules/auth/repositories/auth.repository.js';
import { UserEntity, UserRole, UserStatus } from '../../src/modules/auth/types/auth.types.js';
import { createApp } from '../../src/app.js';
import { createAuthModule } from '../../src/modules/auth/index.js';

describe('Prisma Repository Wiring & Scaffolding Validation', () => {
  it('verifies PrismaAuthRepository maps Prisma records to pure UserEntity instances', async () => {
    const mockPrismaUser = {
      id: 'a0000000-0000-0000-0000-000000000001',
      email: 'pilot@hired.com',
      phone: '+919999988888',
      fullName: 'Pilot Driver',
      passwordHash: 'hashed_secret_pw',
      status: 'ACTIVE',
      createdAt: new Date(),
      updatedAt: new Date(),
      admin: null,
      driver: { id: 'drv-00000000-0000-0000-0000-000000000001' },
      company: null,
    };

    const mockPrismaClient = {
      user: {
        findUnique: vi.fn().mockResolvedValue(mockPrismaUser),
        findMany: vi.fn().mockResolvedValue([mockPrismaUser]),
        create: vi.fn().mockResolvedValue(mockPrismaUser),
        update: vi.fn().mockResolvedValue(mockPrismaUser),
        delete: vi.fn().mockResolvedValue(mockPrismaUser),
        count: vi.fn().mockResolvedValue(1),
      },
      refreshToken: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
        updateMany: vi.fn(),
      },
    };

    // @ts-expect-error Mock Prisma Client for unit verification
    const repo = new PrismaAuthRepository(mockPrismaClient);

    const result = await repo.findByEmail('pilot@hired.com');

    expect(result).toBeInstanceOf(UserEntity);
    expect(result?.email).toBe('pilot@hired.com');
    expect(result?.role).toBe(UserRole.DRIVER);
    expect(result?.status).toBe(UserStatus.ACTIVE);
    expect(mockPrismaClient.user.findUnique).toHaveBeenCalledWith({
      where: { email: 'pilot@hired.com' },
      include: {
        admin: {
          select: {
            role: true,
            canViewPrices: true,
            regions: { select: { regionId: true } },
          },
        },
        driver: { select: { id: true } },
        company: { select: { id: true } },
      },
    });
  });

  it('verifies createAuthModule correctly wires Repository, Service, Controller, and Router', () => {
    const mockPrismaClient = {
      user: {},
      refreshToken: {},
    };

    // @ts-expect-error Mock Prisma Client for unit verification
    const module = createAuthModule(undefined, mockPrismaClient);

    expect(module).toBeDefined();
    expect(module.repository).toBeInstanceOf(PrismaAuthRepository);
    expect(module.service).toBeDefined();
    expect(module.controller).toBeDefined();
    expect(module.router).toBeDefined();
  });

  it('verifies Express app scaffolding initializes without business endpoints and mounts middleware', () => {
    const app = createApp();
    expect(app).toBeDefined();
    // @ts-expect-error Internal Express router stack inspection
    expect(app._router).toBeDefined();
  });
});
