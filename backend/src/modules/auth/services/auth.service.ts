/**
 * ==============================================================================
 * Auth Service: Domain Business Logic & Security Invariants (S in MVCS)
 * Strict Dependency Inversion: Depends exclusively on IAuthRepository abstraction
 * Implements US-001 Admin Secure Login with Argon2id, Lockout, and JWT
 * ==============================================================================
 */

import { randomUUID, createHash } from 'node:crypto';
import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { IAuthRepository } from '../repositories/auth.repository.js';
import {
  UserEntity,
  UserRole,
  LoginDto,
  TokenPairDto,
  CreateUserDto,
  AdminLoginInput,
  AdminAuthResult,
  JwtTokenPayload,
  InvalidCredentialsError,
  AccountLockedError,
  AccountSuspendedError,
} from '../types/auth.types.js';

export interface IAuthService {
  loginAdmin(input: AdminLoginInput, ip?: string, userAgent?: string): Promise<AdminAuthResult>;
  register(dto: CreateUserDto): Promise<UserEntity>;
  login(dto: LoginDto, ip?: string, userAgent?: string): Promise<{ user: UserEntity; tokens: TokenPairDto }>;
  refreshToken(token: string): Promise<TokenPairDto>;
  logout(token: string): Promise<boolean>;
  getProfile(userId: string): Promise<UserEntity>;
}

export class AuthService implements IAuthService {
  private readonly jwtSecret: string;
  private readonly jwtExpirySeconds: number = 900; // 15 minutes
  private readonly refreshExpiryDays: number = 7; // 7 days

  constructor(
    public readonly authRepository: IAuthRepository,
    jwtSecret?: string
  ) {
    this.jwtSecret = jwtSecret || process.env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';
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
    const normalizedEmail = input.email.toLowerCase().trim();

    // 1. Anti-Brute-Force Check
    const lockoutStatus = await this.authRepository.isLocked(normalizedEmail);
    if (lockoutStatus.locked) {
      throw new AccountLockedError(lockoutStatus.retryAfterSeconds);
    }

    // 2. Retrieve User Entity
    const user = await this.authRepository.findByEmail(normalizedEmail);
    if (!user) {
      await this.authRepository.recordFailedAttempt(normalizedEmail);
      throw new InvalidCredentialsError();
    }

    // 3. Authorization Role Boundary & Status Check
    if (!user.isAdminRole()) {
      await this.authRepository.recordFailedAttempt(normalizedEmail);
      throw new InvalidCredentialsError();
    }

    if (!user.isActive()) {
      if (user.isSuspended()) {
        throw new AccountSuspendedError();
      }
      throw new InvalidCredentialsError('Account is not currently active.');
    }

    // 4. Password Hash Verification
    let isPasswordMatch = false;
    try {
      isPasswordMatch = await argon2.verify(user.passwordHash, input.password);
    } catch {
      // Legacy or malformed hashes are not valid Argon2id credentials.
      isPasswordMatch = false;
    }
    if (!isPasswordMatch) {
      await this.authRepository.recordFailedAttempt(normalizedEmail);
      throw new InvalidCredentialsError();
    }

    // 5. Reset Failed Attempt Counter
    await this.authRepository.resetFailedAttempts(normalizedEmail);

    // 6. JWT Access Token Generation (HS256)
    const tokenPayload: JwtTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      isSuperAdmin: user.role === UserRole.SUPER_ADMIN,
    };

    const accessToken = jwt.sign(tokenPayload, this.jwtSecret, {
      expiresIn: this.jwtExpirySeconds,
      algorithm: 'HS256',
    });

    // 7. Refresh Token Generation & Storage
    const rawRefreshToken = randomUUID();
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
        name: user.email.split('@')[0],
        role: user.role,
        isSuperAdmin: user.role === UserRole.SUPER_ADMIN,
      },
    };
  }

  public async register(dto: CreateUserDto): Promise<UserEntity> {
    const existing = await this.authRepository.findByEmail(dto.email);
    if (existing) {
      throw new Error(`User with email ${dto.email} already exists`);
    }
    return this.authRepository.create(dto);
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

  public async refreshToken(token: string): Promise<TokenPairDto> {
    const tokenHash = this.hashToken(token);
    const stored = await this.authRepository.findRefreshToken(tokenHash);

    if (!stored || !stored.isValid()) {
      throw new InvalidCredentialsError('Invalid or expired refresh token.');
    }

    const user = await this.authRepository.findById(stored.userId);
    if (!user || !user.isActive()) {
      throw new InvalidCredentialsError('User session is no longer active.');
    }

    // Rotate refresh token (revoke current, issue new)
    await this.authRepository.revokeRefreshToken(tokenHash);

    const tokenPayload: JwtTokenPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      isSuperAdmin: user.role === UserRole.SUPER_ADMIN,
    };

    const newAccessToken = jwt.sign(tokenPayload, this.jwtSecret, {
      expiresIn: this.jwtExpirySeconds,
      algorithm: 'HS256',
    });

    const newRawRefreshToken = randomUUID();
    const newTokenHash = this.hashToken(newRawRefreshToken);
    const expiresAt = new Date(Date.now() + this.refreshExpiryDays * 24 * 60 * 60 * 1000);

    await this.authRepository.createRefreshToken(user.id, newTokenHash, expiresAt);

    return {
      accessToken: newAccessToken,
      refreshToken: newRawRefreshToken,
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
}
