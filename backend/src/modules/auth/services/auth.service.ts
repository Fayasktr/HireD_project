/**
 * ==============================================================================
 * Auth Service: Domain Business Logic & Security Invariants (S in MVCS)
 * Depends on IAuthRepository, IPasswordHasher, IAccessTokenIssuer, ILoginLockoutStore
 * Implements US-001 Admin Secure Login with Argon2id, Lockout, and JWT
 * ==============================================================================
 */

import { randomBytes, createHash } from 'node:crypto';
import { IAuthRepository } from '../repositories/auth.repository.js';
import { IPasswordHasher } from '../../../shared/security/password-hasher.js';
import { Argon2PasswordHasher } from './argon2-password-hasher.js';
import { IAccessTokenIssuer, JwtAccessTokenIssuer } from './access-token-issuer.js';
import { ILoginLockoutStore, InMemoryLoginLockoutStore } from './login-lockout-store.js';
import { env } from '../../../config/env.config.js';
import { IEmailService, emailUtil } from '../../../shared/utils/email.util.js';
import { logger } from '../../../shared/utils/logger.util.js';
import { BadRequestError, ConflictError, PasswordReusedError } from '@shared/errors/app.error.js';
import type { AdminChangePasswordInput } from '@modules/auth/validations/auth.validation.js';
import {
  UserEntity,
  UserRole,
  UserStatus,
  LoginDto,
  TokenPairDto,
  CreateUserDto,
  AdminLoginInput,
  AdminAuthResult,
  JwtTokenPayload,
  InvalidCredentialsError,
  AccountLockedError,
  AccountSuspendedError,
  DomainError,
  UnauthorizedError,
} from '../types/auth.types.js';

export interface IAuthService {
  loginAdmin(input: AdminLoginInput, ip?: string, userAgent?: string): Promise<AdminAuthResult>;
  register(dto: CreateUserDto): Promise<UserEntity>;
  login(dto: LoginDto, ip?: string, userAgent?: string): Promise<{ user: UserEntity; tokens: TokenPairDto }>;
  refreshToken(token: string, ip?: string, userAgent?: string): Promise<TokenPairDto>;
  logout(token: string): Promise<boolean>;
  getProfile(userId: string): Promise<UserEntity>;
  forgotPassword(input: { email: string }): Promise<void>;
  setPassword(input: { token: string; newPassword: string }): Promise<void>;
  changePassword(userId: string, input: AdminChangePasswordInput): Promise<void>;
}

export class AuthService implements IAuthService {
  private readonly jwtExpirySeconds: number = 900; // 15 minutes
  private readonly refreshExpiryDays: number = 7; // 7 days
  private readonly passwordHasher: IPasswordHasher;
  private readonly tokenIssuer: IAccessTokenIssuer;
  private readonly lockoutStore: ILoginLockoutStore;
  private readonly inFlightRefreshes = new Map<string, Promise<TokenPairDto>>();

  constructor(
    public readonly authRepository: IAuthRepository,
    jwtSecret?: string,
    passwordHasher: IPasswordHasher = new Argon2PasswordHasher(),
    tokenIssuer?: IAccessTokenIssuer,
    lockoutStore: ILoginLockoutStore = new InMemoryLoginLockoutStore(),
    private readonly emailService: IEmailService = emailUtil
  ) {
    this.passwordHasher = passwordHasher;
    this.tokenIssuer = tokenIssuer ?? new JwtAccessTokenIssuer(jwtSecret, this.jwtExpirySeconds);
    this.lockoutStore = lockoutStore;
  }

  /**
   * Hashes a raw refresh token using SHA-256 for secure database storage
   */
  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  /**
   * US-001: Admin Secure Login Workflow
   * 1. Checks 15-minute sliding window brute-force lockout
   * 2. Retrieves admin user by email
   * 3. Verifies role eligibility and account status
   * 4. Compares password hash via Argon2id
   * 5. Resets failed attempts upon success
   * 6. Generates 15-minute JWT access token & 7-day single-use refresh token session
   */
  public async loginAdmin(
    input: AdminLoginInput,
    ip?: string,
    userAgent?: string
  ): Promise<AdminAuthResult> {
    const credentials = this.normalizeAdminCredentials(input);
    if (!credentials) {
      throw new InvalidCredentialsError();
    }

    const { normalizedEmail, password } = credentials;

    // 1. Anti-Brute-Force Check
    const lockoutStatus = await this.lockoutStore.isLocked(normalizedEmail);
    if (lockoutStatus.locked) {
      throw new AccountLockedError(lockoutStatus.retryAfterSeconds);
    }

    // 2. Retrieve User Entity
    const user = await this.authRepository.findByEmail(normalizedEmail);
    if (!user) {
      await this.lockoutStore.recordFailedAttempt(normalizedEmail);
      throw new InvalidCredentialsError();
    }

    // 3. Authorization Role Boundary & Status Check
    if (!user.isAdminRole()) {
      await this.lockoutStore.recordFailedAttempt(normalizedEmail);
      throw new InvalidCredentialsError();
    }

    if (!user.isActive()) {
      // Administrator deactivation is persisted as DEACTIVATED by the admin
      // management flow; both it and an explicit suspension must be surfaced
      // as an unavailable-account response rather than invalid credentials.
      if (user.isSuspended() || user.status === UserStatus.DEACTIVATED) {
        throw new AccountSuspendedError(
          user.status === UserStatus.DEACTIVATED
            ? 'Account has been deactivated. Please contact operations.'
            : undefined
        );
      }
      throw new InvalidCredentialsError('Account is not currently active.');
    }

    // 4. Password Hash Verification
    const isPasswordMatch = await this.passwordHasher.verify(user.passwordHash, password);
    if (!isPasswordMatch) {
      await this.lockoutStore.recordFailedAttempt(normalizedEmail);
      throw new InvalidCredentialsError();
    }

    // 5. Reset Failed Attempt Counter
    await this.lockoutStore.resetFailedAttempts(normalizedEmail);

    // 6. JWT Access Token Generation (HS256)
    const tokenPayload: JwtTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      isSuperAdmin: user.role === UserRole.SUPER_ADMIN,
      regionIds: user.regionIds,
      canViewPrices: user.canViewPrices,
    };

    const accessToken = this.tokenIssuer.issue(tokenPayload, this.jwtExpirySeconds);

    // 7. Refresh Token Generation & Storage
    const rawRefreshToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + this.refreshExpiryDays * 24 * 60 * 60 * 1000);

    await this.authRepository.createRefreshToken(
      user.id,
      tokenHash,
      expiresAt,
      ip ?? null,
      userAgent ?? null
    );

    return {
      accessToken,
      refreshToken: rawRefreshToken,
      expiresIn: this.jwtExpirySeconds,
      user: {
        id: user.id,
        email: user.email,
        name: user.fullName || user.email.split('@')[0],
        role: user.role,
        isSuperAdmin: user.role === UserRole.SUPER_ADMIN,
        regionIds: user.regionIds,
        canViewPrices: user.canViewPrices,
        ...(user.role === UserRole.OPERATIONS_EXECUTIVE
          ? { canCreateBackdatedTrips: env.OPS_BACKDATED_TRIP_CREATOR_IDS.includes(user.id) }
          : {}),
        ...(user.role === UserRole.LEAD_HEAD ? { leadHeadApprovals: env.LEAD_HEAD_APPROVALS } : {}),
      },
    };
  }

  /**
   * Keeps malformed login payloads indistinguishable from invalid credentials.
   * Bounds prevent oversized untrusted values from reaching persistence or the
   * password hasher without exposing field-level validation details.
   */
  private normalizeAdminCredentials(input: AdminLoginInput): { normalizedEmail: string; password: string } | null {
    if (!input || typeof input.email !== 'string' || typeof input.password !== 'string') {
      return null;
    }

    const normalizedEmail = input.email.trim().toLowerCase();
    if (!normalizedEmail || normalizedEmail.length > 255 || !input.password || input.password.length > 128) {
      return null;
    }

    return { normalizedEmail, password: input.password };
  }

  public async register(dto: CreateUserDto & { password?: string }): Promise<UserEntity> {
    const existing = await this.authRepository.findByEmail(dto.email);
    if (existing) {
      throw new Error(`User with email ${dto.email} already exists`);
    }

    const passwordHash =
      dto.passwordHash ||
      (typeof dto.password === 'string' ? await this.passwordHasher.hash(dto.password) : undefined);
    if (!passwordHash) {
      throw new Error('Password is required to create a user');
    }

    return this.authRepository.create({ ...dto, passwordHash });
  }

  public async login(
    dto: LoginDto,
    ip?: string,
    userAgent?: string
  ): Promise<{ user: UserEntity; tokens: TokenPairDto }> {
    const res = await this.loginAdmin({ email: dto.email, password: dto.password }, ip, userAgent);
    const user = await this.authRepository.findById(res.user.id);
    if (!user) {
      throw new InvalidCredentialsError();
    }
    return {
      user,
      tokens: {
        accessToken: res.accessToken,
        refreshToken: res.refreshToken,
      },
    };
  }

  public async refreshToken(token: string, ip?: string, userAgent?: string): Promise<TokenPairDto> {
    const tokenHash = this.hashToken(token);
    const existing = this.inFlightRefreshes.get(tokenHash);
    if (existing) return existing;

    const pending = this.executeRefreshToken(tokenHash, ip, userAgent).finally(() => {
      this.inFlightRefreshes.delete(tokenHash);
    });
    this.inFlightRefreshes.set(tokenHash, pending);
    return pending;
  }

  private async executeRefreshToken(tokenHash: string, ip?: string, userAgent?: string): Promise<TokenPairDto> {
    const stored = await this.authRepository.findRefreshToken(tokenHash);

    if (!stored || !stored.isValid()) {
      throw new InvalidCredentialsError('Invalid or expired refresh token.');
    }

    const user = await this.authRepository.findById(stored.userId);
    if (!user || !user.isActive()) {
      throw new InvalidCredentialsError('User session is no longer active.');
    }

    const tokenPayload: JwtTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      isSuperAdmin: user.role === UserRole.SUPER_ADMIN,
      regionIds: user.regionIds,
      canViewPrices: user.canViewPrices,
    };

    const newAccessToken = this.tokenIssuer.issue(tokenPayload, this.jwtExpirySeconds);

    const newRawRefreshToken = randomBytes(32).toString('hex');
    const newTokenHash = this.hashToken(newRawRefreshToken);
    const expiresAt = new Date(Date.now() + this.refreshExpiryDays * 24 * 60 * 60 * 1000);

    if (this.authRepository.rotateRefreshToken) {
      const rotated = await this.authRepository.rotateRefreshToken(
        tokenHash,
        user.id,
        newTokenHash,
        expiresAt,
        ip ?? null,
        userAgent ?? null
      );
      if (!rotated) {
        throw new InvalidCredentialsError('Invalid or expired refresh token.');
      }
    } else {
      await this.authRepository.revokeRefreshToken(tokenHash);
      await this.authRepository.createRefreshToken(user.id, newTokenHash, expiresAt, ip ?? null, userAgent ?? null);
    }

    return {
      accessToken: newAccessToken,
      refreshToken: newRawRefreshToken,
      expiresIn: this.jwtExpirySeconds,
      user: {
        id: user.id,
        email: user.email,
        name: user.fullName || user.email.split('@')[0],
        role: user.role,
        isSuperAdmin: user.role === UserRole.SUPER_ADMIN,
        regionIds: user.regionIds,
        canViewPrices: user.canViewPrices,
        ...(user.role === UserRole.OPERATIONS_EXECUTIVE
          ? { canCreateBackdatedTrips: env.OPS_BACKDATED_TRIP_CREATOR_IDS.includes(user.id) }
          : {}),
        ...(user.role === UserRole.LEAD_HEAD ? { leadHeadApprovals: env.LEAD_HEAD_APPROVALS } : {}),
      },
    };
  }

  public async logout(token: string): Promise<boolean> {
    const tokenHash = this.hashToken(token);
    return this.authRepository.revokeRefreshToken(tokenHash);
  }

  public async getProfile(userId: string): Promise<UserEntity> {
    const user = await this.authRepository.findById(userId);
    if (!user) {
      throw new InvalidCredentialsError('User not found.');
    }
    return user;
  }

  public async forgotPassword(input: { email: string }): Promise<void> {
    const user = await this.authRepository.findByEmail(input.email);
    // Keep the response identical for unknown, inactive, and non-admin accounts.
    if (!user || !user.isAdminRole() || !user.isActive()) {
      return;
    }

    const rawToken = randomBytes(32).toString('hex');
    const tokenHash = this.hashToken(rawToken);
    await this.authRepository.invalidateAdminPasswordResetTokens(user.id);
    await this.authRepository.createAdminPasswordResetToken(
      user.id,
      tokenHash,
      new Date(Date.now() + 15 * 60 * 1000)
    );

    const resetUrl = `${env.FRONTEND_URL.replace(/\/$/, '')}/set-password?token=${rawToken}`;
    try {
      const result = await this.emailService.sendEmail({
        toEmail: user.email,
        toName: user.fullName ?? user.email,
        subject: 'Reset your HireD administrator password',
        textContent: `Use this link to reset your administrator password. The link expires in 15 minutes: ${resetUrl}`,
        htmlContent: `<p>We received a request to reset your HireD administrator password.</p><p><a href="${resetUrl}">Reset your password</a></p><p>This link expires in 15 minutes. If you did not request this, you can ignore this email.</p>`,
      });
      if (!result.success) logger.error({ recipient: user.email, error: result.error }, 'Admin password reset email failed');
    } catch (error) {
      logger.error({ recipient: user.email, error }, 'Admin password reset email failed');
    }
  }

  public async setPassword(input: { token: string; newPassword: string }): Promise<void> {
    if (input.newPassword.length < 8 || !/\d/.test(input.newPassword) || !/[^A-Za-z0-9]/.test(input.newPassword)) {
      throw new BadRequestError('Password must be at least 8 characters and include at least 1 number and 1 symbol.');
    }
    const passwordHash = await this.passwordHasher.hash(input.newPassword);
    const reset = await this.authRepository.resetAdminPassword(this.hashToken(input.token), passwordHash);
    if (!reset) {
      throw new BadRequestError('This password reset link is invalid or has expired. Please request a new link.');
    }
  }

  public async changePassword(userId: string, input: AdminChangePasswordInput): Promise<void> {
    const user = await this.authRepository.findById(userId);
    if (!user?.isStaffRole()) throw new UnauthorizedError();
    if (!user.isActive()) throw new AccountSuspendedError();

    if (!(await this.passwordHasher.verify(user.passwordHash, input.currentPassword))) {
      throw new DomainError('Current password is incorrect.', 'INVALID_CURRENT_PASSWORD');
    }
    if (input.currentPassword === input.newPassword) throw new PasswordReusedError();

    const newHash = await this.passwordHasher.hash(input.newPassword);
    if (!(await this.authRepository.changeAdminPassword(user.id, user.passwordHash, newHash))) {
      throw new ConflictError('Password could not be changed. Please try again.');
    }
  }
}
