/**
 * ==============================================================================
 * Integration Test: US-001 Admin Secure Login Routes
 * File: backend/tests/integration/auth.admin.routes.test.ts (Standardized Full Dot Notation per agent.md)
 * Validates Happy Path, Argon2id Verification, JWT Issuance, HttpOnly Cookie,
 * Brute-Force Lockout (5 attempts), Honeypot Trap (Tarpit Delay), and Zod Validation
 * ==============================================================================
 */

import { describe, it, expect, beforeAll, beforeEach } from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../src/app.js';
import {
  IAuthRepository,
  UserEntity,
  UserRole,
  UserStatus,
  RefreshTokenEntity,
  AuthService,
  AuthController,
  createAuthRouter,
  AuthModule,
  CreateUserDto,
  LockoutStatus,
} from '../../src/modules/auth/index.js';

/**
 * High-speed In-Memory Auth Repository for isolated unit & integration testing
 */
class InMemoryAuthTestRepository implements IAuthRepository {
  public users = new Map<string, UserEntity>();
  public refreshTokens = new Map<string, RefreshTokenEntity>();
  public lockoutEntries = new Map<string, { attempts: number; lockedUntil: number | null; lastAttemptAt: number }>();

  public async findById(id: string): Promise<UserEntity | null> {
    return this.users.get(id) ?? null;
  }

  public async findByEmail(email: string): Promise<UserEntity | null> {
    const normalized = email.toLowerCase().trim();
    for (const user of this.users.values()) {
      if (user.email === normalized) return user;
    }
    return null;
  }

  public async findByPhone(phone: string): Promise<UserEntity | null> {
    for (const user of this.users.values()) {
      if (user.phone === phone.trim()) return user;
    }
    return null;
  }

  public async findByRole(role: UserRole): Promise<UserEntity[]> {
    return Array.from(this.users.values()).filter((u) => u.hasRole(role));
  }

  public async findAll(): Promise<UserEntity[]> {
    return Array.from(this.users.values());
  }

  public async create(item: Partial<UserEntity> | CreateUserDto): Promise<UserEntity> {
    const id = item.id || randomUUID();
    const user = new UserEntity({
      id,
      email: item.email || 'test@example.com',
      phone: item.phone || null,
      passwordHash: item.passwordHash || 'hash',
      role: item.role || UserRole.SUPER_ADMIN,
      status: item.status || UserStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    this.users.set(id, user);
    return user;
  }

  public async update(id: string, item: Partial<UserEntity>): Promise<UserEntity> {
    const existing = this.users.get(id);
    if (!existing) throw new Error('User not found');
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

  public async revokeRefreshToken(tokenHash: string): Promise<boolean> {
    const token = this.refreshTokens.get(tokenHash);
    if (!token) return false;
    this.refreshTokens.set(
      tokenHash,
      new RefreshTokenEntity({ ...token, isRevoked: true, updatedAt: new Date() })
    );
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

  public async recordFailedAttempt(identifier: string): Promise<number> {
    const key = identifier.toLowerCase().trim();
    const entry = this.lockoutEntries.get(key) || { attempts: 0, lockedUntil: null, lastAttemptAt: Date.now() };
    entry.attempts += 1;
    entry.lastAttemptAt = Date.now();
    if (entry.attempts >= 5) {
      entry.lockedUntil = Date.now() + 15 * 60 * 1000;
    }
    this.lockoutEntries.set(key, entry);
    return entry.attempts;
  }

  public async getFailedAttempts(identifier: string): Promise<number> {
    return this.lockoutEntries.get(identifier.toLowerCase().trim())?.attempts || 0;
  }

  public async isLocked(identifier: string): Promise<LockoutStatus> {
    const entry = this.lockoutEntries.get(identifier.toLowerCase().trim());
    if (!entry || !entry.lockedUntil) return { locked: false, retryAfterSeconds: 0 };
    if (Date.now() >= entry.lockedUntil) {
      this.lockoutEntries.delete(identifier.toLowerCase().trim());
      return { locked: false, retryAfterSeconds: 0 };
    }
    return { locked: true, retryAfterSeconds: Math.ceil((entry.lockedUntil - Date.now()) / 1000) };
  }

  public async resetFailedAttempts(identifier: string): Promise<void> {
    this.lockoutEntries.delete(identifier.toLowerCase().trim());
  }
}

describe('US-001: Admin Secure Login Integration & Invariant Tests', () => {
  let inMemoryRepo: InMemoryAuthTestRepository;
  let authModule: AuthModule;
  let app: any;
  const testPassword = 'SecurePassword123!';
  let hashedPassword: string;
  const jwtSecret = 'test-jwt-secret-key-12345';

  beforeAll(async () => {
    hashedPassword = await argon2.hash(testPassword, { type: argon2.argon2id });
  });

  beforeEach(async () => {
    inMemoryRepo = new InMemoryAuthTestRepository();
    const authService = new AuthService(inMemoryRepo, jwtSecret);
    const authController = new AuthController(authService);
    const authRouter = createAuthRouter(authController);

    authModule = {
      repository: inMemoryRepo,
      service: authService,
      controller: authController,
      router: authRouter,
    };

    app = createApp(authModule);

    // Seed default active admin user
    await inMemoryRepo.create({
      id: 'adm_12345678',
      email: 'ops@hired.com',
      passwordHash: hashedPassword,
      role: UserRole.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
    });
  });

  it('Scenario 1 (Happy Path): Authenticates valid admin, returns standard envelope, JWT, and sets HttpOnly cookie', async () => {
    const res = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({
        email: 'ops@hired.com',
        password: testPassword,
        _hp_company_url: '',
      });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.statusCode).toBe(200);
    expect(res.body.message).toBe('Admin authenticated successfully.');
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.expiresIn).toBe(900);
    expect(res.body.data.user.email).toBe('ops@hired.com');
    expect(res.body.data.user.role).toBe(UserRole.SUPER_ADMIN);
    expect(res.body.data.user.isSuperAdmin).toBe(true);
    expect(res.body.data.user.passwordHash).toBeUndefined();

    // Verify JWT payload contents
    const decoded = jwt.verify(res.body.data.accessToken, jwtSecret) as any;
    expect(decoded.sub).toBe('adm_12345678');
    expect(decoded.email).toBe('ops@hired.com');
    expect(decoded.role).toBe(UserRole.SUPER_ADMIN);

    // Verify Set-Cookie header
    const cookies = res.headers['set-cookie'];
    expect(cookies).toBeDefined();
    const refreshCookie = (cookies as string[]).find((c) => c.startsWith('hired_refresh='));
    expect(refreshCookie).toBeDefined();
    expect(refreshCookie).toContain('HttpOnly');
    expect(refreshCookie).toContain('Path=/api/v1/auth');
    expect(refreshCookie).toContain('SameSite=Strict');
  });

  it('Scenario 2: Returns 401 INVALID_CREDENTIALS for incorrect password with standard error envelope', async () => {
    const res = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({
        email: 'ops@hired.com',
        password: 'WrongPassword999!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.error.message).toBe('Invalid email or password.');

    const failedAttempts = await inMemoryRepo.getFailedAttempts('ops@hired.com');
    expect(failedAttempts).toBe(1);
  });

  it('Scenario 3: Returns 401 INVALID_CREDENTIALS for non-existent admin (prevents enumeration)', async () => {
    const res = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({
        email: 'nonexistent@hired.com',
        password: 'SomePassword123!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('Scenario 4 (Brute-Force Lockout): Locks account after 5 failed attempts with 429 response', async () => {
    // 5 consecutive failed attempts
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post('/api/v1/auth/admin/login')
        .send({
          email: 'ops@hired.com',
          password: 'IncorrectPassword!',
        });
      expect(res.status).toBe(401);
    }

    // 6th attempt should be blocked by lockout guard
    const lockoutRes = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({
        email: 'ops@hired.com',
        password: testPassword, // Even with correct password
      });

    expect(lockoutRes.status).toBe(429);
    expect(lockoutRes.body.success).toBe(false);
    expect(lockoutRes.body.statusCode).toBe(429);
    expect(lockoutRes.body.error.code).toBe('ACCOUNT_TEMPORARILY_LOCKED');
    expect(lockoutRes.headers['retry-after']).toBeDefined();
  });

  it('Scenario 5 (Honeypot Bot Trap): Triggers 2500ms tarpit delay and silent 401 when bot fills field', async () => {
    const startTime = Date.now();
    const res = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({
        email: 'ops@hired.com',
        password: testPassword,
        _hp_company_url: 'https://malicious-bot-scrapers.net',
      });

    const elapsed = Date.now() - startTime;
    expect(elapsed).toBeGreaterThanOrEqual(2400); // 2500ms tarpit delay
    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('Scenario 6: Validates payload and rejects short password or invalid email format with 400', async () => {
    const res = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({
        email: 'not-an-email',
        password: 'short',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(2);
  });

  it('Scenario 7: Rejects non-admin users attempting to log in via admin desk', async () => {
    await inMemoryRepo.create({
      id: 'drv_99999999',
      email: 'driver@hired.com',
      passwordHash: hashedPassword,
      role: UserRole.DRIVER,
      status: UserStatus.ACTIVE,
    });

    const res = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({
        email: 'driver@hired.com',
        password: testPassword,
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('Scenario 8: Rejects suspended admin account with 403 ACCOUNT_SUSPENDED', async () => {
    await inMemoryRepo.create({
      id: 'adm_suspended_1',
      email: 'suspended.admin@hired.com',
      passwordHash: hashedPassword,
      role: UserRole.SUPER_ADMIN,
      status: UserStatus.SUSPENDED,
    });

    const res = await request(app)
      .post('/api/v1/auth/admin/login')
      .send({
        email: 'suspended.admin@hired.com',
        password: testPassword,
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
  });
});
