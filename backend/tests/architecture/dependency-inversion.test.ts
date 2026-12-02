// ==============================================================================
// Architecture Validation Test: Dependency Inversion & Substitution
// Validates DIP, LSP, and MVCS Module Wiring without database coupling
// ==============================================================================

import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { IAuthRepository } from '../../src/modules/auth/repositories/auth.repository';
import { UserEntity, RefreshTokenEntity, UserRole, UserStatus, CreateUserDto } from '../../src/modules/auth/types/auth.types';
import { AuthService } from '../../src/modules/auth/services/auth.service';
import { NotFoundError } from '../../src/shared/errors/app.error';

/**
 * Pure In-Memory implementation of IAuthRepository.
 * Demonstrates Liskov Substitution Principle:
 * Higher layers depend solely on IAuthRepository, seamlessly accepting
 * InMemoryAuthRepository in testing or alternate environments.
 */
class InMemoryAuthRepository implements IAuthRepository {
  private users = new Map<string, UserEntity>();
  private refreshTokens = new Map<string, RefreshTokenEntity>();
  private resetTokens = new Map<string, { userId: string; expiresAt: Date; usedAt: Date | null }>();

  public async findById(id: string): Promise<UserEntity | null> {
    return this.users.get(id) ?? null;
  }

  public async findByEmail(email: string): Promise<UserEntity | null> {
    for (const user of this.users.values()) {
      if (user.email === email.toLowerCase().trim()) {
        return user;
      }
    }
    return null;
  }

  public async findByPhone(phone: string): Promise<UserEntity | null> {
    for (const user of this.users.values()) {
      if (user.phone === phone.trim()) {
        return user;
      }
    }
    return null;
  }

  public async findByRole(role: UserRole): Promise<UserEntity[]> {
    return Array.from(this.users.values()).filter((u) => u.hasRole(role));
  }

  public async findAll(filter?: Record<string, unknown>): Promise<UserEntity[]> {
    let list = Array.from(this.users.values());
    if (filter?.role) {
      list = list.filter((u) => u.role === filter.role);
    }
    return list;
  }

  public async create(item: Partial<UserEntity> | CreateUserDto): Promise<UserEntity> {
    const userItem = item as Partial<UserEntity>;
    const id = userItem.id || randomUUID();
    const user = new UserEntity({
      id,
      email: item.email || 'test@example.com',
      phone: item.phone || null,
      passwordHash: item.passwordHash || 'hashed_pw',
      role: item.role || UserRole.DRIVER,
      status: item.status || UserStatus.ACTIVE,
      createdAt: userItem.createdAt || new Date(),
      updatedAt: userItem.updatedAt || new Date(),
    });
    this.users.set(id, user);
    return user;
  }

  public async update(id: string, item: Partial<UserEntity>): Promise<UserEntity> {
    const existing = await this.findById(id);
    if (!existing) {
      throw new NotFoundError('User', id);
    }
    const updated = new UserEntity({
      id: existing.id,
      email: item.email ?? existing.email,
      phone: item.phone !== undefined ? item.phone : existing.phone,
      passwordHash: item.passwordHash ?? existing.passwordHash,
      role: item.role ?? existing.role,
      status: item.status ?? existing.status,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    });
    this.users.set(id, updated);
    return updated;
  }

  public async updateStatus(id: string, status: UserStatus): Promise<UserEntity> {
    return this.update(id, { status });
  }

  public async invalidateAdminPasswordResetTokens(userId: string): Promise<void> {
    for (const token of this.resetTokens.values()) {
      if (token.userId === userId && !token.usedAt) token.usedAt = new Date();
    }
  }

  public async createAdminPasswordResetToken(userId: string, tokenHash: string, expiresAt: Date): Promise<void> {
    this.resetTokens.set(tokenHash, { userId, expiresAt, usedAt: null });
  }

  public async changeAdminPassword(userId: string, currentHash: string, newHash: string): Promise<boolean> {
    const user = this.users.get(userId);
    if (!user?.isStaffRole() || !user.isActive() || user.passwordHash !== currentHash) return false;
    await this.update(userId, { passwordHash: newHash });
    await this.revokeAllUserTokens(userId);
    await this.invalidateAdminPasswordResetTokens(userId);
    return true;
  }

  public async resetAdminPassword(tokenHash: string, passwordHash: string, now = new Date()): Promise<boolean> {
    const token = this.resetTokens.get(tokenHash);
    if (!token || token.usedAt || token.expiresAt <= now) return false;
    token.usedAt = now;
    if (!this.users.has(token.userId)) return false;
    await this.update(token.userId, { passwordHash });
    await this.revokeAllUserTokens(token.userId);
    await this.invalidateAdminPasswordResetTokens(token.userId);
    return true;
  }

  public async delete(id: string): Promise<boolean> {
    return this.users.delete(id);
  }

  public async exists(id: string): Promise<boolean> {
    return this.users.has(id);
  }

  public async createRefreshToken(
    userId: string,
    tokenHash: string,
    expiresAt: Date,
    ipAddress?: string | null,
    userAgent?: string | null
  ): Promise<RefreshTokenEntity> {
    const token = new RefreshTokenEntity({
      id: randomUUID(),
      userId,
      tokenHash,
      isRevoked: false,
      expiresAt,
      ipAddress,
      userAgent,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    this.refreshTokens.set(tokenHash, token);
    return token;
  }

  public async findRefreshToken(tokenHash: string): Promise<RefreshTokenEntity | null> {
    return this.refreshTokens.get(tokenHash) ?? null;
  }

  public async rotateRefreshToken(
    oldTokenHash: string,
    userId: string,
    newTokenHash: string,
    expiresAt: Date,
    ipAddress?: string | null,
    userAgent?: string | null,
  ): Promise<RefreshTokenEntity | null> {
    const current = this.refreshTokens.get(oldTokenHash);
    if (!current?.isValid() || current.userId !== userId) return null;

    this.refreshTokens.set(
      oldTokenHash,
      new RefreshTokenEntity({ ...current, isRevoked: true, updatedAt: new Date() }),
    );
    return this.createRefreshToken(userId, newTokenHash, expiresAt, ipAddress, userAgent);
  }

  public async revokeRefreshToken(tokenHash: string): Promise<boolean> {
    const token = this.refreshTokens.get(tokenHash);
    if (!token) return false;
    const revoked = new RefreshTokenEntity({
      ...token,
      isRevoked: true,
      updatedAt: new Date(),
    });
    this.refreshTokens.set(tokenHash, revoked);
    return true;
  }

  public async revokeAllUserTokens(userId: string): Promise<number> {
    let count = 0;
    for (const [hash, token] of this.refreshTokens.entries()) {
      if (token.userId === userId && !token.isRevoked) {
        this.refreshTokens.set(
          hash,
          new RefreshTokenEntity({ ...token, isRevoked: true, updatedAt: new Date() })
        );
        count++;
      }
    }
    return count;
  }

}

describe('Dependency Inversion & Repository Pattern Validation', () => {
  it('verifies Dependency Inversion Principle: AuthService accepts abstract IAuthRepository', () => {
    const inMemoryRepo = new InMemoryAuthRepository();
    const service = new AuthService(inMemoryRepo);

    expect(service).toBeDefined();
    expect(service.authRepository).toBe(inMemoryRepo);
  });

  it('issues only one replacement when two rotations claim the same token', async () => {
    const repo: IAuthRepository = new InMemoryAuthRepository();
    const user = await repo.create({ email: 'rotation@hired.com' });
    const expiresAt = new Date(Date.now() + 60_000);
    await repo.createRefreshToken(user.id, 'original', expiresAt);

    const results = await Promise.all([
      repo.rotateRefreshToken('original', user.id, 'replacement-first', expiresAt),
      repo.rotateRefreshToken('original', user.id, 'replacement-second', expiresAt),
    ]);

    expect(results[0]).toMatchObject({ tokenHash: 'replacement-first', isRevoked: false });
    expect(results[1]).toBeNull();
    expect(await repo.findRefreshToken('original')).toMatchObject({ isRevoked: true });
    expect(await repo.findRefreshToken('replacement-second')).toBeNull();
  });

  it('verifies Liskov Substitution Principle: polymorphic methods execute consistently', async () => {
    const repo: IAuthRepository = new InMemoryAuthRepository();

    const u1 = await repo.create({ email: 'driver1@hired.com', role: UserRole.DRIVER, status: UserStatus.ACTIVE });
    const u2 = await repo.create({ email: 'admin1@hired.com', role: UserRole.SUPER_ADMIN, status: UserStatus.ACTIVE });

    const drivers = await repo.findByRole(UserRole.DRIVER);
    expect(drivers.length).toBe(1);
    expect(drivers[0].email).toBe('driver1@hired.com');

    const byEmail = await repo.findByEmail('admin1@hired.com');
    expect(byEmail?.id).toBe(u2.id);

    const updated = await repo.updateStatus(u1.id, UserStatus.SUSPENDED);
    expect(updated.isSuspended()).toBe(true);
    expect(updated.isActive()).toBe(false);

    // Refresh token substitution
    const token = await repo.createRefreshToken(u1.id, 'hash_abc', new Date(Date.now() + 60000));
    expect(token.isValid()).toBe(true);
    const revoked = await repo.revokeRefreshToken('hash_abc');
    expect(revoked).toBe(true);
    const fetchedToken = await repo.findRefreshToken('hash_abc');
    expect(fetchedToken?.isValid()).toBe(false);
  });

  it('verifies UserEntity encapsulates domain rules and omits passwordHash in serialization', () => {
    const user = new UserEntity({
      id: 'usr-1',
      email: ' Logistics@HireD.com ',
      phone: ' +919876543210 ',
      passwordHash: 'argon2id_secret_hash',
      role: UserRole.DRIVER,
      status: UserStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    expect(user.email).toBe('logistics@hired.com');
    expect(user.phone).toBe('+919876543210');
    expect(user.isActive()).toBe(true);

    const serialized = user.toJSON();
    expect(serialized).not.toHaveProperty('passwordHash');
    expect(serialized.email).toBe('logistics@hired.com');
  });
});
