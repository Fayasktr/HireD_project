// ==============================================================================
// Auth Repository: Abstract Contracts & Prisma Implementation (Repo Pattern)
// Enforces Dependency Inversion Principle (DIP) and Single Responsibility (SRP)
// ==============================================================================

import { PrismaClient, User as PrismaUser, RefreshToken as PrismaRefreshToken, Role as PrismaRole, UserStatus as PrismaUserStatus } from '@prisma/client';
import { IBaseRepository, BasePrismaRepository } from '../../../shared/database/base.repository.js';
import { UserEntity, RefreshTokenEntity, UserRole, UserStatus, CreateUserDto } from '../types/auth.types.js';

export interface LockoutStatus {
  locked: boolean;
  retryAfterSeconds: number;
}

export interface IAuthRepository extends IBaseRepository<UserEntity, string> {
  // User queries
  findByEmail(email: string): Promise<UserEntity | null>;
  findByPhone(phone: string): Promise<UserEntity | null>;
  findByRole(role: UserRole): Promise<UserEntity[]>;
  updateStatus(id: string, status: UserStatus): Promise<UserEntity>;

  // Refresh token operations
  createRefreshToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
    ipAddress?: string | null,
    userAgent?: string | null
  ): Promise<RefreshTokenEntity>;
  findRefreshToken(tokenHash: string): Promise<RefreshTokenEntity | null>;
  revokeRefreshToken(tokenHash: string): Promise<boolean>;
  revokeAllUserTokens(userId: string): Promise<number>;

  // Anti-Brute-Force Lockout Operations (US-001)
  recordFailedAttempt(identifier: string): Promise<number>;
  getFailedAttempts(identifier: string): Promise<number>;
  isLocked(identifier: string): Promise<LockoutStatus>;
  resetFailedAttempts(identifier: string): Promise<void>;
}

interface LockoutEntry {
  attempts: number;
  lockedUntil: number | null;
  lastAttemptAt: number;
}

export class PrismaAuthRepository extends BasePrismaRepository<UserEntity, string> implements IAuthRepository {
  private readonly lockoutStore = new Map<string, LockoutEntry>();
  private readonly maxFailedAttempts = 5;
  private readonly lockoutDurationMs = 15 * 60 * 1000; // 15 minutes

  constructor(prisma: PrismaClient) {
    super(prisma, 'User');
  }

  protected toDomain(raw: PrismaUser): UserEntity {
    return new UserEntity({
      id: raw.id,
      email: raw.email,
      phone: raw.phone,
      passwordHash: raw.passwordHash,
      role: raw.role as unknown as UserRole,
      status: raw.status as unknown as UserStatus,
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
      });
      return record ? this.toDomain(record) : null;
    } catch (error) {
      this.handleError(error, phone);
    }
  }

  public async findByRole(role: UserRole): Promise<UserEntity[]> {
    try {
      const records = await this.prisma.user.findMany({
        where: { role: role as unknown as PrismaRole },
        orderBy: { createdAt: 'desc' },
      });
      return records.map((r) => this.toDomain(r));
    } catch (error) {
      this.handleError(error);
    }
  }

  public async findAll(filter?: Record<string, unknown>): Promise<UserEntity[]> {
    try {
      const records = await this.prisma.user.findMany({
        where: filter ? (filter as Record<string, any>) : undefined,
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

      const record = await this.prisma.user.create({
        data: {
          email: item.email.toLowerCase().trim(),
          passwordHash: item.passwordHash,
          phone: item.phone ?? null,
          role: (item.role ?? UserRole.DRIVER) as unknown as PrismaRole,
          status: (item.status ?? UserStatus.PENDING_VERIFICATION) as unknown as PrismaUserStatus,
        },
      });

      return this.toDomain(record);
    } catch (error) {
      this.handleError(error);
    }
  }

  public async update(id: string, item: Partial<UserEntity>): Promise<UserEntity> {
    try {
      const record = await this.prisma.user.update({
        where: { id },
        data: {
          email: item.email ? item.email.toLowerCase().trim() : undefined,
          phone: item.phone !== undefined ? item.phone : undefined,
          passwordHash: item.passwordHash ?? undefined,
          role: item.role ? (item.role as unknown as PrismaRole) : undefined,
          status: item.status ? (item.status as unknown as PrismaUserStatus) : undefined,
        },
      });

      return this.toDomain(record);
    } catch (error) {
      this.handleError(error, id);
    }
  }

  public async updateStatus(id: string, status: UserStatus): Promise<UserEntity> {
    return this.update(id, { status });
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

  // ----------------------------------------------------------------------------
  // Anti-Brute-Force Lockout Tracker Implementation (US-001 Invariant)
  // ----------------------------------------------------------------------------

  public async recordFailedAttempt(identifier: string): Promise<number> {
    const key = identifier.toLowerCase().trim();
    const now = Date.now();
    const entry = this.lockoutStore.get(key);

    if (!entry || now - entry.lastAttemptAt > this.lockoutDurationMs) {
      this.lockoutStore.set(key, { attempts: 1, lockedUntil: null, lastAttemptAt: now });
      return 1;
    }

    entry.attempts += 1;
    entry.lastAttemptAt = now;

    if (entry.attempts >= this.maxFailedAttempts) {
      entry.lockedUntil = now + this.lockoutDurationMs;
    }

    return entry.attempts;
  }

  public async getFailedAttempts(identifier: string): Promise<number> {
    const key = identifier.toLowerCase().trim();
    const entry = this.lockoutStore.get(key);
    return entry ? entry.attempts : 0;
  }

  public async isLocked(identifier: string): Promise<LockoutStatus> {
    const key = identifier.toLowerCase().trim();
    const entry = this.lockoutStore.get(key);

    if (!entry || !entry.lockedUntil) {
      return { locked: false, retryAfterSeconds: 0 };
    }

    const now = Date.now();
    if (now >= entry.lockedUntil) {
      this.lockoutStore.delete(key);
      return { locked: false, retryAfterSeconds: 0 };
    }

    const remainingSec = Math.ceil((entry.lockedUntil - now) / 1000);
    return { locked: true, retryAfterSeconds: remainingSec };
  }

  public async resetFailedAttempts(identifier: string): Promise<void> {
    const key = identifier.toLowerCase().trim();
    this.lockoutStore.delete(key);
  }
}
