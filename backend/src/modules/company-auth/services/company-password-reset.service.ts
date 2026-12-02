/**
 * Company password-reset use cases: request, verify token, consume reset.
 */

import crypto from 'node:crypto';
import { env } from '../../../config/env.config.js';
import {
  BadRequestError,
  PasswordReusedError,
} from '../../../shared/errors/app.error.js';
import {
  IEmailService,
  emailUtil,
  SendCompanyPasswordResetEmailInput,
  SendEmailResult,
} from '../../../shared/utils/email.util.js';
import { logger } from '../../../shared/utils/logger.util.js';
import {
  argon2PasswordHasher,
  IPasswordHasher,
} from '../../../shared/security/password-hasher.js';
import {
  CompanyEntity,
  ForgotPasswordInput,
  ICompanyAccountRepository,
  ICompanyPasswordResetRepository,
  ICompanyPasswordResetService,
  ResetPasswordInput,
  VerifyResetTokenResult,
} from '../types/company-auth.types.js';

type CompanyPasswordResetPorts = ICompanyAccountRepository & ICompanyPasswordResetRepository;

export class CompanyPasswordResetService implements ICompanyPasswordResetService {
  constructor(
    private readonly repository: CompanyPasswordResetPorts,
    private readonly emailService: IEmailService = emailUtil,
    private readonly passwordHasher: IPasswordHasher = argon2PasswordHasher
  ) {}

  private maskEmail(email: string): string {
    const parts = email.split('@');
    if (parts.length !== 2) return '***@***';
    const [local, domain] = parts;
    if (local.length <= 2) {
      return `${local.charAt(0)}***@${domain}`;
    }
    return `${local.charAt(0)}${'*'.repeat(Math.max(local.length - 2, 3))}${local.charAt(local.length - 1)}@${domain}`;
  }

  private isEligibleForReset(company: CompanyEntity | null): boolean {
    if (!company || company.isSuspended) return false;
    const isPendingSetup = !company.isActive && company.mustChangePassword;
    return company.isActive || isPendingSetup;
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

    const jitter = Math.floor(Math.random() * 150) + 100;

    if (!this.isEligibleForReset(company)) {
      await new Promise((resolve) => setTimeout(resolve, jitter));
      return { message: blindResponseMessage };
    }

    const rawToken = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    await this.repository.invalidatePendingResetTokens(company!.id);

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await this.repository.createPasswordResetToken(
      company!.id,
      tokenHash,
      expiresAt,
      ip,
      ua
    );

    const frontendBaseUrl = env.FRONTEND_URL || env.WEBAUTHN_ORIGIN || 'http://localhost:5173';
    const resetUrl = `${frontendBaseUrl.replace(/\/$/, '')}/reset-password?token=${rawToken}`;

    await this.dispatchResetEmailWithRetry({
      toEmail: company!.contactEmail,
      toName: company!.contactPerson,
      companyName: company!.companyName,
      resetUrl,
      expiresInMinutes: 15,
    });

    await new Promise((resolve) => setTimeout(resolve, jitter));
    return { message: blindResponseMessage };
  }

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

    if (!this.isEligibleForReset(company)) {
      return { valid: false, message: 'Company account is suspended or not found.' };
    }

    return {
      valid: true,
      maskedEmail: this.maskEmail(company!.contactEmail),
    };
  }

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

    if (!this.isEligibleForReset(company)) {
      throw new BadRequestError('Company account is suspended or not found.');
    }

    const isSamePassword = await this.passwordHasher.verify(company!.passwordHash, input.newPassword);
    if (isSamePassword) {
      throw new PasswordReusedError();
    }

    const newPasswordHash = await this.passwordHasher.hash(input.newPassword);

    // Service owns activation policy; repository runs the atomic unit of work.
    await this.repository.executeAtomicPasswordReset({
      tokenHash,
      newPasswordHash,
      mustChangePassword: false,
      isActive: true,
      ip,
      ua,
    });

    return {
      message: 'Password has been reset successfully. Please log in with your new password.',
    };
  }
}
