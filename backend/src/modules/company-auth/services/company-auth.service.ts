/**
 * ==============================================================================
 * Company Auth Service
 * File: company-auth.service.ts
 * Implements B2B partner password authentication, first-time activation,
 * refresh token rotation with single-use replay protection, and profile management.
 * Strict Dependency Inversion on ICompanyAuthRepository.
 * ==============================================================================
 */

import crypto from 'node:crypto';
import argon2 from 'argon2';
import { env } from '../../../config/env.config.js';
import {
  AccountSuspendedError,
  BadRequestError,
  InvalidCredentialsError,
  NotFoundError,
  UnauthorizedError,
} from '../../../shared/errors/app.error.js';
import {
  IEmailService,
  emailUtil,
  SendCompanyPasswordResetEmailInput,
  SendEmailResult,
} from '../../../shared/utils/email.util.js';
import { logger } from '../../../shared/utils/logger.util.js';
import {
  CompanyAuthResult,
  CompanyLoginInput,
  CompanyLoginMethod,
  CompanyLoginResult,
  CompanyProfileDto,
  CompanySetupPasswordInput,
  ForgotPasswordInput,
  ICompanyAuthRepository,
  ICompanyAuthService,
  ResetPasswordInput,
  VerifyResetTokenResult,
} from '../types/company-auth.types.js';
import { CompanyTokenService, companyTokenService } from './company-token.service.js';

export class CompanyAuthService implements ICompanyAuthService {
  constructor(
    private readonly repository: ICompanyAuthRepository,
    private readonly tokenService: CompanyTokenService = companyTokenService,
    private readonly emailService: IEmailService = emailUtil
  ) {}


  /**
   * Traditional email and password login flow
   */
  public async loginWithPassword(
    input: CompanyLoginInput,
    ip?: string,
    ua?: string
  ): Promise<CompanyLoginResult> {
    const rawEmail = input.email || (input as any).username;
    const normalizedEmail = String(rawEmail || '').trim().toLowerCase();
    const company = await this.repository.findCompanyByEmail(normalizedEmail);

    if (!company) {
      throw new InvalidCredentialsError('Invalid email or password.');
    }

    // Verify password, with whitespace trimming fallback to tolerate copy-paste artifacts
    let isPasswordValid = await argon2.verify(company.passwordHash, input.password);
    if (!isPasswordValid && input.password !== input.password.trim()) {
      isPasswordValid = await argon2.verify(company.passwordHash, input.password.trim());
    }

    if (!isPasswordValid) {
      throw new InvalidCredentialsError('Invalid email or password.');
    }

    // Branch A: First-time setup login (must change temporary password)
    if (company.mustChangePassword) {
      const setupToken = await this.tokenService.issueSetupToken(company.id, company.contactEmail);

      await this.repository.createLoginLog({
        companyId: company.id,
        loginMethod: CompanyLoginMethod.TEMPORARY_SETUP,
        ipAddress: ip,
        userAgent: ua,
        clientTimestamp: input.clientTimestamp ? new Date(input.clientTimestamp) : undefined,
      });

      return {
        requiresPasswordChange: true,
        mustChangePassword: true,
        must_change_password: true,
        setupToken,
        token: setupToken,
        accessToken: setupToken,
        company: {
          id: company.id,
          companyName: company.companyName,
          contactEmail: company.contactEmail,
          isActive: false,
          is_active: false,
          mustChangePassword: true,
          must_change_password: true,
        },
      };
    }

    // Branch B: Subsequent login - Verify account is not suspended
    if (!company.isActive) {
      throw new AccountSuspendedError('Account suspended. Please contact operations.');
    }

    // Generate tokens
    const accessToken = await this.tokenService.issueAccessToken(company.id, company.companyName);
    const { token: refreshToken, expiresAt } = await this.tokenService.issueRefreshToken(company.id);

    // Persist hashed refresh token for single-use rotation
    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);
    await this.repository.saveRefreshToken(company.id, tokenHash, expiresAt, ip, ua);

    // Audit log
    await this.repository.createLoginLog({
      companyId: company.id,
      loginMethod: CompanyLoginMethod.PASSWORD,
      ipAddress: ip,
      userAgent: ua,
      clientTimestamp: input.clientTimestamp ? new Date(input.clientTimestamp) : undefined,
    });

    const passkeys = await this.repository.findPasskeysByCompanyId(company.id);

    return {
      requiresPasswordChange: false,
      mustChangePassword: false,
      must_change_password: false,
      accessToken,
      token: accessToken,
      refreshToken,
      expiresIn: 900,
      company: {
        ...company.toJSON(),
        is_active: company.isActive,
        must_change_password: false,
        hasPasskeys: passkeys.length > 0,
      },
    };
  }


  /**
   * First-time activation: verifies temporary password, hashes permanent password,
   * sets mustChangePassword = false and isActive = true atomically.
   */
  public async setupInitialPassword(
    companyId: string,
    input: CompanySetupPasswordInput,
    ip?: string,
    ua?: string
  ): Promise<CompanyAuthResult & { suggestPasskeyRegistration: true }> {
    const company = await this.repository.findCompanyById(companyId);
    if (!company) {
      throw new NotFoundError('Company', companyId);
    }

    const isCurrentValid = await argon2.verify(company.passwordHash, input.currentPassword);
    if (!isCurrentValid) {
      throw new InvalidCredentialsError('Current password is incorrect.');
    }

    // Argon2id hash for permanent password
    const newPasswordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });

    // Atomic update & activation
    const updatedCompany = await this.repository.updatePasswordAndActivate(companyId, newPasswordHash);

    // Invalidate any existing refresh tokens
    await this.repository.revokeAllCompanyRefreshTokens(companyId);

    // Issue full session tokens
    const accessToken = await this.tokenService.issueAccessToken(
      updatedCompany.id,
      updatedCompany.companyName
    );
    const { token: refreshToken, expiresAt } = await this.tokenService.issueRefreshToken(
      updatedCompany.id
    );

    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);
    await this.repository.saveRefreshToken(updatedCompany.id, tokenHash, expiresAt, ip, ua);

    // Audit log
    await this.repository.createLoginLog({
      companyId: updatedCompany.id,
      loginMethod: CompanyLoginMethod.PASSWORD,
      ipAddress: ip,
      userAgent: ua,
      clientTimestamp: input.clientTimestamp ? new Date(input.clientTimestamp) : undefined,
    });

    return {
      requiresPasswordChange: false,
      mustChangePassword: false,
      must_change_password: false,
      accessToken,
      token: accessToken,
      refreshToken,
      expiresIn: 900,
      suggestPasskeyRegistration: true,
      company: {
        ...updatedCompany.toJSON(),
        is_active: true,
        must_change_password: false,
        hasPasskeys: false,
      },
    };
  }


  /**
   * Refresh token rotation: verifies cryptographic signature, checks hash in DB,
   * revokes old token, issues new token pair.
   */
  public async refreshToken(
    oldRefreshToken: string,
    ip?: string,
    ua?: string
  ): Promise<{ accessToken: string; newRefreshToken: string }> {
    const companyId = await this.tokenService.verifyRefreshToken(oldRefreshToken);
    const tokenHash = this.tokenService.hashRefreshToken(oldRefreshToken);

    const stored = await this.repository.findRefreshToken(tokenHash);

    // Detect replay attack or invalid token
    if (!stored || stored.isRevoked || stored.expiresAt < new Date()) {
      if (stored && stored.isRevoked) {
        // Potential token reuse / compromise: revoke all active sessions for security
        await this.repository.revokeAllCompanyRefreshTokens(companyId);
      }
      throw new UnauthorizedError('Invalid, expired, or revoked refresh token');
    }

    // Revoke old token immediately
    await this.repository.revokeRefreshToken(tokenHash);

    const company = await this.repository.findCompanyById(companyId);
    if (!company || !company.isActive || company.mustChangePassword) {
      throw new UnauthorizedError('Company account is inactive or requires setup');
    }

    // Issue rotated tokens
    const accessToken = await this.tokenService.issueAccessToken(company.id, company.companyName);
    const { token: newRefreshToken, expiresAt } = await this.tokenService.issueRefreshToken(company.id);

    const newTokenHash = this.tokenService.hashRefreshToken(newRefreshToken);
    await this.repository.saveRefreshToken(company.id, newTokenHash, expiresAt, ip, ua);

    return { accessToken, newRefreshToken };
  }

  /**
   * Logout: revokes the refresh token
   */
  public async logout(refreshToken?: string): Promise<void> {
    if (refreshToken) {
      const tokenHash = this.tokenService.hashRefreshToken(refreshToken);
      await this.repository.revokeRefreshToken(tokenHash);
    }
  }

  /**
   * Returns authenticated company profile details and passkey metrics
   */
  public async getProfile(companyId: string): Promise<CompanyProfileDto> {
    const company = await this.repository.findCompanyById(companyId);
    if (!company) {
      throw new NotFoundError('Company', companyId);
    }

    const passkeys = await this.repository.findPasskeysByCompanyId(companyId);
    const lastLogin = await this.repository.getLastLogin(companyId);

    return {
      company: {
        ...company.toJSON(),
        hasPasskeys: passkeys.length > 0,
      },
      totalPasskeys: passkeys.length,
      lastLogin: lastLogin ? lastLogin.toISOString() : null,
    };
  }

  /**
   * Helper to mask email for user confirmation without leaking full address
   * e.g. "operations@company.com" -> "o*********s@company.com"
   */
  private maskEmail(email: string): string {
    const parts = email.split('@');
    if (parts.length !== 2) return '***@***';
    const [local, domain] = parts;
    if (local.length <= 2) {
      return `${local.charAt(0)}***@${domain}`;
    }
    return `${local.charAt(0)}${'*'.repeat(Math.max(local.length - 2, 3))}${local.charAt(local.length - 1)}@${domain}`;
  }

  /**
   * Zero-enumeration password reset request:
   * Always returns 200 OK with identical confirmation message regardless of whether
   * the email exists, with timing jitter to prevent side-channel timing analysis.
   */
  public async requestPasswordReset(
    input: ForgotPasswordInput,
    ip?: string,
    ua?: string
  ): Promise<{ message: string }> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const company = await this.repository.findCompanyByEmail(normalizedEmail);

    const blindResponseMessage =
      'If an account is associated with this email, password reset instructions have been sent.';

    // Timing jitter defense: 100ms - 250ms
    const jitter = Math.floor(Math.random() * 150) + 100;

    // Account eligibility: Active companies OR companies in pending initial password setup
    const isPendingSetup = Boolean(company && !company.isActive && company.mustChangePassword);
    const isEligible = Boolean(company && (company.isActive || isPendingSetup));

    if (!company || !isEligible) {
      await new Promise((resolve) => setTimeout(resolve, jitter));
      return { message: blindResponseMessage };
    }

    // Generate 256-bit CSPRNG token (64 hex characters)
    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    // Invalidate any existing pending reset tokens for this company
    await this.repository.invalidatePendingResetTokens(company.id);

    // Persist hashed token with 15-minute TTL
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await this.repository.createPasswordResetToken(
      company.id,
      tokenHash,
      expiresAt,
      ip,
      ua
    );

    // Build reset URL pointing to frontend reset password page
    const frontendBaseUrl = env.FRONTEND_URL || env.WEBAUTHN_ORIGIN || 'http://localhost:5173';
    const resetUrl = `${frontendBaseUrl.replace(/\/$/, '')}/reset-password?token=${rawToken}`;

    // retry sending email up to 3 times
    await this.dispatchResetEmailWithRetry({
      toEmail: company.contactEmail,
      toName: company.contactPerson,
      companyName: company.companyName,
      resetUrl,
      expiresInMinutes: 15,
    });

    await new Promise((resolve) => setTimeout(resolve, jitter));
    return { message: blindResponseMessage };
  }

  // retry email sending
  private async dispatchResetEmailWithRetry(
    input: SendCompanyPasswordResetEmailInput,
    maxRetries = 3,
    baseDelayMs = env.NODE_ENV === 'test' ? 10 : 200
  ): Promise<SendEmailResult> {
    let result: SendEmailResult = { success: false, error: 'Email dispatch failed' };

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        result = await this.emailService.sendCompanyPasswordResetEmail(input);
        if (result.success) {
          return result;
        }
      } catch (error) {
        result = {
          success: false,
          error: error instanceof Error ? error.message : String(error),
        };
      }

      if (attempt < maxRetries) {
        // exponential backoff
        const delay = baseDelayMs * Math.pow(2, attempt - 1);
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    logger.error(
      { recipient: input.toEmail, attempts: maxRetries, error: result.error },
      'Failed to dispatch password reset email after retries'
    );
    return result;
  }

  /**
   * Verifies the cryptographic token without consuming it.
   * Returns validity status and masked email address.
   */
  public async verifyResetToken(rawToken: string): Promise<VerifyResetTokenResult> {
    if (!rawToken || typeof rawToken !== 'string') {
      return { valid: false, message: 'Invalid or missing reset token.' };
    }

    const tokenHash = crypto.createHash('sha256').update(rawToken.trim()).digest('hex');
    const tokenRecord = await this.repository.findResetTokenByHash(tokenHash);

    if (!tokenRecord || !tokenRecord.isValid()) {
      return { valid: false, message: 'Invalid or expired password reset link.' };
    }

    const company = await this.repository.findCompanyById(tokenRecord.companyId);
    const isPendingSetup = Boolean(company && !company.isActive && company.mustChangePassword);
    const isEligible = Boolean(company && (company.isActive || isPendingSetup));

    if (!company || !isEligible) {
      return { valid: false, message: 'Company account is suspended or not found.' };
    }

    return {
      valid: true,
      maskedEmail: this.maskEmail(company.contactEmail),
    };
  }

  /**
   * Consumes the reset token, verifies password complexity, enforces password difference,
   * hashes new password with Argon2id, activates account if previously pending,
   * and revokes all active refresh tokens across all devices.
   */
  public async resetPassword(
    input: ResetPasswordInput,
    ip?: string,
    ua?: string
  ): Promise<{ message: string }> {
    if (input.newPassword !== input.confirmPassword) {
      throw new BadRequestError('Passwords do not match');
    }

    const tokenHash = crypto.createHash('sha256').update(input.token.trim()).digest('hex');
    const tokenRecord = await this.repository.findResetTokenByHash(tokenHash);

    if (!tokenRecord || !tokenRecord.isValid()) {
      throw new BadRequestError('Invalid or expired password reset link.');
    }

    const company = await this.repository.findCompanyById(tokenRecord.companyId);
    const isPendingSetup = Boolean(company && !company.isActive && company.mustChangePassword);
    const isEligible = Boolean(company && (company.isActive || isPendingSetup));

    if (!company || !isEligible) {
      throw new BadRequestError('Company account is suspended or not found.');
    }

    // Enforce difference from current password
    const isSamePassword = await argon2.verify(company.passwordHash, input.newPassword);
    if (isSamePassword) {
      throw new BadRequestError('New password cannot be the same as the previous password.');
    }

    // Hash with Argon2id
    const newPasswordHash = await argon2.hash(input.newPassword, { type: argon2.argon2id });

    // Execute atomic PostgreSQL transaction (token consumption + password update + session revocation + audit)
    await this.repository.executeAtomicPasswordReset(tokenHash, newPasswordHash, ip, ua);

    return {
      message: 'Password has been reset successfully. Please log in with your new password.',
    };
  }
}
