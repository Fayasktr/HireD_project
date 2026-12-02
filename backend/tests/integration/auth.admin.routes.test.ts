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
import { env } from '../../src/config/env.config.js';
import {
  IAuthRepository,
  UserEntity,
  UserRole,
  UserStatus,
  RefreshTokenEntity,
  AuthService,
  AuthController,
  createAdminAuthRouter,
  createAuthRouter,
  AuthModule,
  CreateUserDto,
  InMemoryLoginLockoutStore,
} from '../../src/modules/auth/index.js';

/**
 * High-speed In-Memory Auth Repository for isolated unit & integration testing
 */
class InMemoryAuthTestRepository implements IAuthRepository {
  public users = new Map<string, UserEntity>();
  public refreshTokens = new Map<string, RefreshTokenEntity>();
  private resetTokens = new Map<string, { userId: string; expiresAt: Date; usedAt: Date | null }>();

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
    const partial = item as Partial<UserEntity>;
    const id = partial.id || randomUUID();
    const user = new UserEntity({
      id,
      email: item.email || 'test@example.com',
      phone: item.phone || null,
      fullName: partial.fullName || (item as any).name || null,
      name: (item as any).name || partial.fullName || null,
      passwordHash: item.passwordHash || 'hash',
      role: item.role || UserRole.SUPER_ADMIN,
      status: item.status || UserStatus.ACTIVE,
      regionIds: partial.regionIds ?? [],
      canViewPrices: partial.canViewPrices ?? false,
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
      regionIds: item.regionIds ?? existing.regionIds,
      canViewPrices: item.canViewPrices ?? existing.canViewPrices,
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
    const user = this.users.get(token.userId);
    if (!user) return false;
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
    userAgent?: string | null
  ): Promise<RefreshTokenEntity | null> {
    const existing = this.refreshTokens.get(oldTokenHash);
    if (!existing || existing.userId !== userId || existing.isRevoked || existing.isExpired()) {
      return null;
    }
    this.refreshTokens.set(
      oldTokenHash,
      new RefreshTokenEntity({ ...existing, isRevoked: true, updatedAt: new Date() })
    );
    return this.createRefreshToken(userId, newTokenHash, expiresAt, ipAddress, userAgent);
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
}

describe('US-001: Admin Secure Login Integration & Invariant Tests', () => {
  let inMemoryRepo: InMemoryAuthTestRepository;
  let lockoutStore: InMemoryLoginLockoutStore;
  let authModule: AuthModule;
  let app: any;
  const testPassword = 'SecurePassword123!';
  let hashedPassword: string;
  const jwtSecret = env.JWT_ACCESS_SECRET;

  beforeAll(async () => {
    hashedPassword = await argon2.hash(testPassword, { type: argon2.argon2id });
  });

  beforeEach(async () => {
    inMemoryRepo = new InMemoryAuthTestRepository();
    lockoutStore = new InMemoryLoginLockoutStore();
    const authService = new AuthService(inMemoryRepo, jwtSecret, undefined, undefined, lockoutStore);
    const authController = new AuthController(authService);
    const authRouter = createAuthRouter(authController);
    const adminAuthRouter = createAdminAuthRouter(authController);

    authModule = {
      repository: inMemoryRepo,
      service: authService,
      controller: authController,
      router: authRouter,
      adminRouter: adminAuthRouter,
    };

    app = createApp(authModule);

    // Seed default active admin user
    await inMemoryRepo.create({
      id: 'adm_12345678',
      email: 'ops@hired.com',
      fullName: 'Operations Admin',
      passwordHash: hashedPassword,
      role: UserRole.SUPER_ADMIN,
      status: UserStatus.ACTIVE,
    });
  });

  it('Scenario 1 (Happy Path): Authenticates valid admin, returns standard envelope, JWT, and sets HttpOnly cookie', async () => {
    const res = await request(app)
      .post('/api/v1/staff/auth/login')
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
    expect(res.body.data).not.toHaveProperty('refreshToken');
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
    const refreshCookie = (cookies as unknown as string[]).find((c) => c.startsWith('staff_refresh='));
    expect(refreshCookie).toBeDefined();
    expect(refreshCookie).toContain('HttpOnly');
    expect(refreshCookie).toContain('Path=/api/v1/staff/auth');
    expect(refreshCookie).toContain('SameSite=Strict');
  });

  it('allows Phase 2 staff roles (OPERATIONS_EXECUTIVE, HR, ACCOUNTS, LEAD_HEAD) to log in with regionIds and canViewPrices', async () => {
    const regionId = 'b1111111-1111-1111-1111-111111111111';
    for (const role of [UserRole.OPERATIONS_EXECUTIVE, UserRole.HR, UserRole.ACCOUNTS, UserRole.LEAD_HEAD]) {
      const email = `${role.toLowerCase()}@hired.com`;
      const staffUser = new UserEntity({
        id: `usr_${role.toLowerCase()}`,
        email,
        fullName: `${role} User`,
        passwordHash: await argon2.hash(testPassword, { type: argon2.argon2id }),
        role,
        status: UserStatus.ACTIVE,
        regionIds: [regionId],
        canViewPrices: role === UserRole.ACCOUNTS || role === UserRole.LEAD_HEAD,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      await inMemoryRepo.create(staffUser);

      const res = await request(app)
        .post('/api/v1/staff/auth/login')
        .send({ email, password: testPassword })
        .expect(200);

      expect(res.body.data.user).toMatchObject({
        email,
        role,
        isSuperAdmin: false,
        regionIds: [regionId],
        canViewPrices: role === UserRole.ACCOUNTS || role === UserRole.LEAD_HEAD,
      });

      const decoded = jwt.verify(res.body.data.accessToken, jwtSecret) as any;
      expect(decoded.role).toBe(role);
      expect(decoded.regionIds).toEqual([regionId]);
      expect(decoded.canViewPrices).toBe(role === UserRole.ACCOUNTS || role === UserRole.LEAD_HEAD);
    }
  });

  it('rotates the staff_refresh cookie on the staff refresh route', async () => {
    const login = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({ email: 'ops@hired.com', password: testPassword })
      .expect(200);
    const loginCookie = (login.headers['set-cookie'] as unknown as string[]).find((cookie) => cookie.startsWith('staff_refresh='));

    const refresh = await request(app)
      .post('/api/v1/staff/auth/refresh')
      .set('Cookie', loginCookie!.split(';')[0])
      .expect(200);
    const rotatedCookie = (refresh.headers['set-cookie'] as unknown as string[]).find((cookie) => cookie.startsWith('staff_refresh='));

    expect(refresh.body.data.accessToken).toEqual(expect.any(String));
    expect(refresh.body.data.expiresIn).toBe(900);
    expect(refresh.body.data.user).toMatchObject({
      id: 'adm_12345678',
      email: 'ops@hired.com',
      role: UserRole.SUPER_ADMIN,
      isSuperAdmin: true,
      regionIds: [],
      canViewPrices: false,
    });
    expect(refresh.body.data).not.toHaveProperty('refreshToken');
    expect(rotatedCookie).toBeDefined();
    expect(rotatedCookie!.split(';')[0]).not.toBe(loginCookie!.split(';')[0]);
    expect(rotatedCookie).toContain('Path=/api/v1/staff/auth');
    expect(rotatedCookie).toContain('HttpOnly');

    // old refresh token cannot be replayed after rotation
    const replay = await request(app)
      .post('/api/v1/staff/auth/refresh')
      .set('Cookie', loginCookie!.split(';')[0])
      .expect(401);
    expect(replay.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('deduplicates concurrent staff refresh requests using the same cookie', async () => {
    const login = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({ email: 'ops@hired.com', password: testPassword })
      .expect(200);
    const loginCookie = (login.headers['set-cookie'] as unknown as string[])
      .find((cookie) => cookie.startsWith('staff_refresh='))!
      .split(';')[0];

    // simulate real DB latency so both HTTP requests overlap in flight
    const originalRotate = inMemoryRepo.rotateRefreshToken.bind(inMemoryRepo);
    inMemoryRepo.rotateRefreshToken = async (...args) => {
      await new Promise((resolve) => setTimeout(resolve, 40));
      return originalRotate(...args);
    };

    const [first, second] = await Promise.all([
      request(app).post('/api/v1/staff/auth/refresh').set('Cookie', loginCookie),
      request(app).post('/api/v1/staff/auth/refresh').set('Cookie', loginCookie),
    ]);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(first.body.data.accessToken).toBe(second.body.data.accessToken);
  });

  it('sets SameSite=Strict for same-site HTTPS subdomains behind a reverse proxy', async () => {
    const res = await request(app)
      .post('/api/v1/staff/auth/login')
      .set('Origin', 'https://admin.hired.com')
      .set('X-Forwarded-Host', 'api.hired.com')
      .set('X-Forwarded-Proto', 'https')
      .send({ email: 'ops@hired.com', password: testPassword })
      .expect(200);

    const refreshCookie = (res.headers['set-cookie'] as unknown as string[]).find((cookie) =>
      cookie.startsWith('staff_refresh=')
    );
    expect(refreshCookie).toContain('SameSite=Strict');
    expect(refreshCookie).toContain('Secure');
  });

  it('does not accept a refresh token from the staff refresh request body', async () => {
    const login = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({ email: 'ops@hired.com', password: testPassword })
      .expect(200);
    const refreshCookie = (login.headers['set-cookie'] as unknown as string[]).find((cookie) => cookie.startsWith('staff_refresh='));
    const refreshToken = refreshCookie!.split(';')[0].slice('staff_refresh='.length);

    const refresh = await request(app)
      .post('/api/v1/staff/auth/refresh')
      .send({ refreshToken })
      .expect(401);

    expect(refresh.body.error.code).toBe('REFRESH_TOKEN_REQUIRED');
  });

  it('returns the authenticated admin profile from a valid Bearer token', async () => {
    const accessToken = jwt.sign(
      { sub: 'adm_12345678', role: UserRole.SUPER_ADMIN },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' }
    );

    const res = await request(app)
      .get('/api/v1/staff/auth/me')
      .set('Authorization', `Bearer ${accessToken}`)
      .expect(200);

    expect(res.body.data.user.id).toBe('adm_12345678');
    expect(res.body.data.user.email).toBe('ops@hired.com');
    expect(res.body.data.user.name).toBe('Operations Admin');
    expect(res.body.data.user.isSuperAdmin).toBe(true);
    expect(res.body.data.name).toBe('Operations Admin');
  });

  it('changes the signed-in staff member’s password and revokes the old refresh session', async () => {
    const loginPath = '/api/v1/staff/auth/login';
    const credentials = { email: 'ops@hired.com', password: testPassword };
    const login = await request(app).post(loginPath).send(credentials).expect(200);
    const accessToken = login.body.data.accessToken;
    const refreshCookie = (login.headers['set-cookie'] as unknown as string[])
      .find((cookie) => cookie.startsWith('staff_refresh='))!.split(';')[0];
    const resetToken = 'pending-reset-token-for-staff-change';
    await inMemoryRepo.createAdminPasswordResetToken(
      'adm_12345678', resetToken, new Date(Date.now() + 60_000)
    );

    const newPassword = 'UpdatedPassword456!';
    const changed = await request(app)
      .post('/api/v1/staff/auth/change-password')
      .set('Authorization', `Bearer ${accessToken}`)
      .send({ currentPassword: testPassword, newPassword })
      .expect(200);
    expect(changed.body).toMatchObject({ success: true, message: 'Password changed successfully.', data: null });

    await request(app).post('/api/v1/staff/auth/refresh').set('Cookie', refreshCookie).expect(401);
    expect(await inMemoryRepo.resetAdminPassword(resetToken, hashedPassword)).toBe(false);
    await request(app).post(loginPath).send(credentials).expect(401);
    await request(app).post(loginPath).send({ ...credentials, password: newPassword }).expect(200);
  });

  it('rejects password changes without staff auth, with invalid input, or with the wrong current password', async () => {
    const path = '/api/v1/staff/auth/change-password';
    const payload = { currentPassword: testPassword, newPassword: 'UpdatedPassword456!' };
    const userId = 'adm_12345678';
    const staff = jwt.sign({ sub: userId, role: UserRole.SUPER_ADMIN }, jwtSecret);
    const driver = jwt.sign({ sub: userId, role: UserRole.DRIVER }, jwtSecret);

    await request(app).post(path).send(payload).expect(401);
    await request(app).post(path).auth(driver, { type: 'bearer' }).send(payload).expect(403);
    const submit = (body: object) => request(app).post(path).auth(staff, { type: 'bearer' }).send(body);

    const unknownField = await submit({ ...payload, userId: 'other-user' }).expect(400);
    expect(unknownField.body.error.code).toBe('VALIDATION_ERROR');
    const weak = await submit({ ...payload, newPassword: 'WeakPassword' }).expect(400);
    expect(weak.body.error.code).toBe('VALIDATION_ERROR');
    const wrong = await submit({ ...payload, currentPassword: 'incorrect' }).expect(400);
    expect(wrong.body.error.code).toBe('INVALID_CURRENT_PASSWORD');
    const reused = await submit({ ...payload, newPassword: testPassword }).expect(400);
    expect(reused.body.error.code).toBe('PASSWORD_REUSED');

    await inMemoryRepo.updateStatus(userId, UserStatus.SUSPENDED);
    const suspended = await submit(payload).expect(403);
    expect(suspended.body.error.code).toBe('ACCOUNT_SUSPENDED');
    expect((await inMemoryRepo.findById(userId))?.passwordHash).toBe(hashedPassword);
  });

  it('sets a cross-site compatible admin refresh cookie for HTTPS proxied admin panels', async () => {
    const res = await request(app)
      .post('/api/v1/staff/auth/login')
      .set('Origin', 'http://localhost:5173')
      .set('X-Forwarded-Proto', 'https')
      .send({ email: 'ops@hired.com', password: testPassword })
      .expect(200);

    const refreshCookie = (res.headers['set-cookie'] as unknown as string[]).find((cookie) => cookie.startsWith('staff_refresh='));
    expect(refreshCookie).toContain('SameSite=None');
    expect(refreshCookie).toContain('Secure');
  });

  it('sets SameSite=None for cross-host local panels without HTTPS (localhost vs 127.0.0.1)', async () => {
    // Supertest hosts as 127.0.0.1; Origin on localhost is cross-site without HTTPS.
    const res = await request(app)
      .post('/api/v1/staff/auth/login')
      .set('Origin', 'http://localhost:5173')
      .send({ email: 'ops@hired.com', password: testPassword })
      .expect(200);

    const refreshCookie = (res.headers['set-cookie'] as unknown as string[]).find((cookie) =>
      cookie.startsWith('staff_refresh=')
    );
    expect(refreshCookie).toContain('SameSite=None');
    expect(refreshCookie).toContain('Secure');
  });

  it('Scenario 2: Returns 401 INVALID_CREDENTIALS for incorrect password with standard error envelope', async () => {
    const res = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({
        email: 'ops@hired.com',
        password: 'WrongPassword999!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.error.message).toBe('Invalid email or password.');

    const failedAttempts = await lockoutStore.getFailedAttempts('ops@hired.com');
    expect(failedAttempts).toBe(1);
  });

  it('Scenario 3: Returns 401 INVALID_CREDENTIALS for non-existent admin (prevents enumeration)', async () => {
    const res = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({
        email: 'nonexistent@hired.com',
        password: 'SomePassword123!',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('Scenario 4 (Brute-Force Lockout): Keeps the locked response indistinguishable from invalid credentials', async () => {
    // 5 consecutive failed attempts
    for (let i = 0; i < 5; i++) {
      const res = await request(app)
        .post('/api/v1/staff/auth/login')
        .send({
          email: 'ops@hired.com',
          password: 'IncorrectPassword!',
        });
      expect(res.status).toBe(401);
    }

    // 6th attempt should be blocked by lockout guard
    const lockoutRes = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({
        email: 'ops@hired.com',
        password: testPassword, // Even with correct password
      });

    expect(lockoutRes.status).toBe(401);
    expect(lockoutRes.body.success).toBe(false);
    expect(lockoutRes.body.statusCode).toBe(401);
    expect(lockoutRes.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(lockoutRes.headers['retry-after']).toBeUndefined();
  });

  it('Scenario 5 (Honeypot Bot Trap): Triggers 2500ms tarpit delay and silent 401 when bot fills field', async () => {
    const startTime = Date.now();
    const res = await request(app)
      .post('/api/v1/staff/auth/login')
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

  it('Scenario 6: Treats malformed credentials as an invalid login without field-level details', async () => {
    const res = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({
        email: 'not-an-email',
        password: 'short',
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(401);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    expect(res.body.error.message).toBe('Invalid email or password.');
    expect(res.body.error.details).toBeNull();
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
      .post('/api/v1/staff/auth/login')
      .send({
        email: 'driver@hired.com',
        password: testPassword,
      });

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('Scenario 8: Returns a suspended-account error for suspended admins', async () => {
    await inMemoryRepo.create({
      id: 'adm_suspended_1',
      email: 'suspended.admin@hired.com',
      passwordHash: hashedPassword,
      role: UserRole.SUPER_ADMIN,
      status: UserStatus.SUSPENDED,
    });

    const res = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({
        email: 'suspended.admin@hired.com',
        password: testPassword,
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
    expect(res.body.error.message).toBe('Account suspended. Please contact operations.');
  });

  it('returns the suspended-account error when an admin has been deactivated', async () => {
    await inMemoryRepo.create({
      id: 'adm_deactivated_1',
      email: 'deactivated.admin@hired.com',
      passwordHash: hashedPassword,
      role: UserRole.ADMIN,
      status: UserStatus.DEACTIVATED,
    });

    const res = await request(app)
      .post('/api/v1/staff/auth/login')
      .send({
        email: 'deactivated.admin@hired.com',
        password: testPassword,
      });

    expect(res.status).toBe(403);
    expect(res.body.success).toBe(false);
    expect(res.body.statusCode).toBe(403);
    expect(res.body.error.code).toBe('ACCOUNT_SUSPENDED');
    expect(res.body.error.message).toBe('Account has been deactivated. Please contact operations.');
  });
});
