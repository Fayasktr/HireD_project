// ==============================================================================
// Auth Repository: Abstract Contracts & Prisma Implementation (Repo Pattern)
// Enforces Dependency Inversion Principle (DIP) and Single Responsibility (SRP)
// Persistence only — lockout lives in ILoginLockoutStore
// Identity: credentials on User; admin role on Admin (userId PK)
// ==============================================================================

import { randomUUID } from 'node:crypto';
import {
  PrismaClient,
  User as PrismaUser,
  RefreshToken as PrismaRefreshToken,
  AdminRole as PrismaAdminRole,
  UserStatus as PrismaUserStatus,
} from '@prisma/client';
import { IBaseRepository, BasePrismaRepository } from '../../../shared/database/base.repository.js';
import { UserEntity, RefreshTokenEntity, UserRole, UserStatus, CreateUserDto } from '../types/auth.types.js';

/** @deprecated Prefer ILoginLockoutStore; re-exported for test/compat imports */
export type { LockoutStatus } from '../services/login-lockout-store.js';

type UserWithRoleProfiles = PrismaUser & {
  admin: {
    role: PrismaAdminRole;
    canViewPrices: boolean;
    regions: Array<{ regionId: string }>;
  } | null;
  driver: { id: string } | null;
  company: { id: string } | null;
};

const userRoleInclude = {
  admin: {
    select: {
      role: true,
      canViewPrices: true,
      regions: { select: { regionId: true } },
    },
  },
  driver: { select: { id: true } },
  company: { select: { id: true } },
} as const;

export interface IAuthRepository extends IBaseRepository<UserEntity, string> {
  // User queries
  findByEmail(email: string): Promise<UserEntity | null>;
  findByPhone(phone: string): Promise<UserEntity | null>;
  findByRole(role: UserRole): Promise<UserEntity[]>;
  updateStatus(id: string, status: UserStatus): Promise<UserEntity>;

  // Admin password reset operations. Reset tokens are stored as hashes and consumed atomically.
  invalidateAdminPasswordResetTokens(userId: string): Promise<void>;
  createAdminPasswordResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void>;
  resetAdminPassword(tokenHash: string, passwordHash: string, now?: Date): Promise<boolean>;
  changeAdminPassword(userId: string, currentHash: string, newHash: string): Promise<boolean>;

  // Refresh token operations
  createRefreshToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
    ipAddress?: string | null,
    userAgent?: string | null
  ): Promise<RefreshTokenEntity>;
  findRefreshToken(tokenHash: string): Promise<RefreshTokenEntity | null>;
  rotateRefreshToken?(
    oldTokenHash: string,
    userId: string,
    newTokenHash: string,
    expiresAt: Date,
    ipAddress?: string | null,
    userAgent?: string | null
  ): Promise<RefreshTokenEntity | null>;
  revokeRefreshToken(tokenHash: string): Promise<boolean>;
  revokeAllUserTokens(userId: string): Promise<number>;
}

export class PrismaAuthRepository extends BasePrismaRepository<UserEntity, string> implements IAuthRepository {
  constructor(prisma: PrismaClient) {
    super(prisma, 'User');
  }

  private resolveRole(raw: UserWithRoleProfiles, fallback?: UserRole): UserRole {
    if (raw.admin?.role) {
      return raw.admin.role as unknown as UserRole;
    }
    if (raw.company) return UserRole.COMPANY_ADMIN;
    if (raw.driver) return UserRole.DRIVER;
    return fallback ?? UserRole.DRIVER;
  }

  private toAdminRole(role: UserRole): PrismaAdminRole | null {
    switch (role) {
      case UserRole.SUPER_ADMIN:
      case UserRole.ADMIN:
      case UserRole.OPERATIONS_EXECUTIVE:
      case UserRole.HR:
      case UserRole.ACCOUNTS:
      case UserRole.LEAD_HEAD:
        return role as unknown as PrismaAdminRole;
      default:
        return null;
    }
  }

  protected toDomain(raw: UserWithRoleProfiles, roleOverride?: UserRole): UserEntity {
    return new UserEntity({
      id: raw.id,
      email: raw.email,
      phone: raw.phone,
      fullName: raw.fullName,
      passwordHash: raw.passwordHash,
      role: roleOverride ?? this.resolveRole(raw),
      status: raw.status as unknown as UserStatus,
      regionIds: raw.admin?.regions?.map((r) => r.regionId) ?? [],
      canViewPrices: raw.admin?.canViewPrices ?? false,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  }

  protected toTokenDomain(raw: PrismaRefreshToken): RefreshTokenEntity {
    return new RefreshTokenEntity({
      id: raw.id,
      userId: raw.userId,
      tokenHash: raw.tokenHash,
      isRevoked: raw.isRevoked,
      expiresAt: raw.expiresAt,
      ipAddress: raw.ipAddress,
      userAgent: raw.userAgent,
      createdAt: raw.createdAt,
      updatedAt: raw.updatedAt,
    });
  }

  public async findById(id: string): Promise<UserEntity | null> {
    try {
      const record = await this.prisma.user.findUnique({
        where: { id },
        include: userRoleInclude,
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, id);
    }
  }

  public async findByEmail(email: string): Promise<UserEntity | null> {
    try {
      const record = await this.prisma.user.findUnique({
        where: { email: email.toLowerCase().trim() },
        include: userRoleInclude,
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, email);
    }
  }

  public async findByPhone(phone: string): Promise<UserEntity | null> {
    try {
      const record = await this.prisma.user.findUnique({
        where: { phone: phone.trim() },
        include: userRoleInclude,
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, phone);
    }
  }

  public async findByRole(role: UserRole): Promise<UserEntity[]> {
    try {
      const adminRole = this.toAdminRole(role);
      if (adminRole) {
        const admins = await this.prisma.admin.findMany({
          where: { role: adminRole },
          include: { user: { include: userRoleInclude } },
          orderBy: { createdAt: 'desc' },
        });
        return admins.map((a) => this.toDomain(a.user));
      }

      if (role === UserRole.DRIVER) {
        const drivers = await this.prisma.driver.findMany({
          include: { user: { include: userRoleInclude } },
          orderBy: { createdAt: 'desc' },
        });
        return drivers.map((d) => this.toDomain(d.user));
      }

      if (role === UserRole.COMPANY_ADMIN) {
        const companies = await this.prisma.company.findMany({
          include: { user: { include: userRoleInclude } },
          orderBy: { createdAt: 'desc' },
        });
        return companies.map((c) => this.toDomain(c.user));
      }

      return [];
    } catch (error) {
      this.handleError(error);
    }
  }

  public async findAll(filter?: Record<string, unknown>): Promise<UserEntity[]> {
    try {
      const records = await this.prisma.user.findMany({
        where: filter ? (filter as Record<string, any>) : undefined,
        include: userRoleInclude,
        orderBy: { createdAt: 'desc' },
      });
      return records.map((r) => this.toDomain(r));
    } catch (error) {
      this.handleError(error);
    }
  }

  public async create(item: Partial<UserEntity> | CreateUserDto): Promise<UserEntity> {
    try {
      if (!item.email || !item.passwordHash) {
        throw new Error('Email and passwordHash are required to create a user');
      }

      const requestedRole = item.role ?? UserRole.DRIVER;
      const adminRole = this.toAdminRole(requestedRole);

      const record = await this.prisma.$transaction(async (tx) => {
        const user = await tx.user.create({
          data: {
            email: item.email!.toLowerCase().trim(),
            passwordHash: item.passwordHash!,
            phone: item.phone ?? null,
            fullName: item instanceof UserEntity ? item.fullName : null,
            status: (item.status ?? UserStatus.PENDING_VERIFICATION) as unknown as PrismaUserStatus,
          },
        });

        if (adminRole) {
          await tx.admin.create({
            data: {
              userId: user.id,
              role: adminRole,
            },
          });
        } else if (requestedRole === UserRole.DRIVER) {
          await tx.driver.create({
            data: {
              userId: user.id,
              driverCode: `DRV-${randomUUID().slice(0, 8).toUpperCase()}`,
            },
          });
        }
        // COMPANY_ADMIN provisioning (companyName/address/splits) lives outside auth register.

        return tx.user.findUniqueOrThrow({
          where: { id: user.id },
          include: userRoleInclude,
        });
      });

      return this.toDomain(record, requestedRole);
    } catch (error) {
      this.handleError(error);
    }
  }

  public async update(id: string, item: Partial<UserEntity>): Promise<UserEntity> {
    try {
      const record = await this.prisma.$transaction(async (tx) => {
        await tx.user.update({
          where: { id },
          data: {
            email: item.email ? item.email.toLowerCase().trim() : undefined,
            phone: item.phone !== undefined ? item.phone : undefined,
            passwordHash: item.passwordHash ?? undefined,
            fullName: item.fullName !== undefined ? item.fullName : undefined,
            status: item.status ? (item.status as unknown as PrismaUserStatus) : undefined,
          },
        });

        if (item.role) {
          const adminRole = this.toAdminRole(item.role);
          if (adminRole) {
            await tx.admin.upsert({
              where: { userId: id },
              create: { userId: id, role: adminRole },
              update: { role: adminRole },
            });
          }
        }

        return tx.user.findUniqueOrThrow({
          where: { id },
          include: userRoleInclude,
        });
      });

      return this.toDomain(record);
    } catch (error) {
      this.handleError(error, id);
    }
  }

  public async updateStatus(id: string, status: UserStatus): Promise<UserEntity> {
    return this.update(id, { status });
  }

  public async invalidateAdminPasswordResetTokens(userId: string): Promise<void> {
    await this.prisma.adminPasswordResetToken.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    });
  }

  public async createAdminPasswordResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    await this.prisma.adminPasswordResetToken.create({ data: { userId, tokenHash, expiresAt } });
  }

  public async resetAdminPassword(tokenHash: string, passwordHash: string, now = new Date()): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const token = await tx.adminPasswordResetToken.findUnique({ where: { tokenHash } });
      if (!token || token.usedAt || token.expiresAt <= now) return false;

      const claimed = await tx.adminPasswordResetToken.updateMany({
        where: { id: token.id, usedAt: null, expiresAt: { gt: now } },
        data: { usedAt: now },
      });
      if (claimed.count !== 1) return false;

      await tx.user.update({ where: { id: token.userId }, data: { passwordHash } });
      await tx.refreshToken.updateMany({ where: { userId: token.userId, isRevoked: false }, data: { isRevoked: true } });
      await tx.adminPasswordResetToken.updateMany({
        where: { userId: token.userId, usedAt: null },
        data: { usedAt: now },
      });
      return true;
    });
  }

  public async changeAdminPassword(userId: string, currentHash: string, newHash: string): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      const changed = await tx.user.updateMany({
        where: { id: userId, passwordHash: currentHash, status: 'ACTIVE', admin: { isNot: null } },
        data: { passwordHash: newHash },
      });
      if (changed.count !== 1) return false;

      await tx.refreshToken.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true },
      });
      await tx.adminPasswordResetToken.updateMany({
        where: { userId, usedAt: null },
        data: { usedAt: new Date() },
      });
      return true;
    });
  }

  public async delete(id: string): Promise<boolean> {
    try {
      await this.prisma.user.delete({ where: { id } });
      return true;
    } catch (error) {
      try {
        this.handleError(error, id);
      } catch {
        return false;
      }
    }
  }

  public async exists(id: string): Promise<boolean> {
    try {
      const count = await this.prisma.user.count({ where: { id } });
      return count > 0;
    } catch (error) {
      this.handleError(error, id);
    }
  }

  public async createRefreshToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
    ipAddress?: string | null,
    userAgent?: string | null
  ): Promise<RefreshTokenEntity> {
    try {
      const record = await this.prisma.refreshToken.create({
        data: {
          userId,
          tokenHash,
          expiresAt,
          ipAddress: ipAddress ?? null,
          userAgent: userAgent ?? null,
        },
      });
      return this.toTokenDomain(record);
    } catch (error) {
      this.handleError(error);
    }
  }

  public async findRefreshToken(tokenHash: string): Promise<RefreshTokenEntity | null> {
    try {
      const record = await this.prisma.refreshToken.findUnique({
        where: { tokenHash },
      });
      return record ? this.toTokenDomain(record) : null;
    } catch (error) {
      this.handleError(error);
    }
  }

  // atomically revoke old token and issue replacement
  public async rotateRefreshToken(
    oldTokenHash: string,
    userId: string,
    newTokenHash: string,
    expiresAt: Date,
    ipAddress?: string | null,
    userAgent?: string | null
  ): Promise<RefreshTokenEntity | null> {
    try {
      const record = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.refreshToken.updateMany({
          where: {
            tokenHash: oldTokenHash,
            userId,
            isRevoked: false,
            expiresAt: { gt: new Date() },
          },
          data: { isRevoked: true },
        });
        if (claimed.count !== 1) return null;

        return tx.refreshToken.create({
          data: {
            userId,
            tokenHash: newTokenHash,
            expiresAt,
            ipAddress: ipAddress ?? null,
            userAgent: userAgent ?? null,
          },
        });
      });

      return record ? this.toTokenDomain(record) : null;
    } catch (error) {
      this.handleError(error);
    }
  }

  public async revokeRefreshToken(tokenHash: string): Promise<boolean> {
    try {
      await this.prisma.refreshToken.update({
        where: { tokenHash },
        data: { isRevoked: true },
      });
      return true;
    } catch {
      return false;
    }
  }

  public async revokeAllUserTokens(userId: string): Promise<number> {
    try {
      const result = await this.prisma.refreshToken.updateMany({
        where: { userId, isRevoked: false },
        data: { isRevoked: true },
      });
      return result.count;
    } catch (error) {
      this.handleError(error);
    }
  }
}
