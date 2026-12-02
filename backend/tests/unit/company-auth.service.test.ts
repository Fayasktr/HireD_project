/**
 * ==============================================================================
 * Unit Tests: Company Auth Service & Security Invariants
 * File: backend/tests/unit/company-auth.service.test.ts
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import argon2 from 'argon2';
import crypto, { randomUUID } from 'node:crypto';
import {
  CompanyAuthService,
  CompanyLoginMethod,
  ICompanyAuthRepository,
  CompanyEntity,
  CompanyPasskeyEntity,
  CompanyPasswordResetTokenEntity,
  CreateCompanyLoginLogRepoInput,
  CreateCompanyPasskeyRepoInput,
  CompanyTokenService,
} from '../../src/modules/company-auth/index.js';
import {
  AccountSuspendedError,
  BadRequestError,
  InvalidCredentialsError,
  NotFoundError,
  UnauthorizedError,
} from '../../src/shared/errors/app.error.js';
import {
  IEmailService,
  SendCompanyPasswordResetEmailInput,
  SendCompanyWelcomeEmailInput,
  SendEmailOptions,
  SendEmailResult,
} from '../../src/shared/utils/email.util.js';

class MockEmailService implements IEmailService {
  public sentResetEmails: SendCompanyPasswordResetEmailInput[] = [];
  public sentWelcomeEmails: SendCompanyWelcomeEmailInput[] = [];

  public async sendEmail(_options: SendEmailOptions): Promise<SendEmailResult> {
    return { success: true, messageId: 'mock-msg-id' };
  }
  public async sendCompanyWelcomeEmail(input: SendCompanyWelcomeEmailInput): Promise<SendEmailResult> {
    this.sentWelcomeEmails.push(input);
    return { success: true, messageId: 'mock-welcome-id' };
  }
  public async sendCompanyPasswordResetEmail(input: SendCompanyPasswordResetEmailInput): Promise<SendEmailResult> {
    this.sentResetEmails.push(input);
    return { success: true, messageId: 'mock-reset-id' };
  }
  public async sendOrderRejectionEmail(): Promise<SendEmailResult> {
    return { success: true, messageId: 'mock-reject-id' };
  }
}

class InMemoryCompanyAuthRepository implements ICompanyAuthRepository {
  public companies = new Map<string, CompanyEntity>();
  public passkeys = new Map<string, CompanyPasskeyEntity>();
  public resetTokens = new Map<string, CompanyPasswordResetTokenEntity>();
  public refreshTokens = new Map<
    string,
    { companyId: string; isRevoked: boolean; expiresAt: Date; ip?: string; ua?: string }
  >();
  public loginLogs: CreateCompanyLoginLogRepoInput[] = [];

  public async changePassword(companyId: string, oldHash: string, newHash: string): Promise<boolean> {
    const existing = this.companies.get(companyId);
    if (!existing || existing.passwordHash !== oldHash) return false;
    await this.updatePasswordAndActivate(companyId, newHash);
    return true;
  }


  public async findCompanyByEmail(email: string): Promise<CompanyEntity | null> {
    const normalized = email.toLowerCase().trim();
    for (const c of this.companies.values()) {
      if (c.contactEmail === normalized) return c;
    }
    return null;
  }

  public async findCompanyById(id: string): Promise<CompanyEntity | null> {
    return this.companies.get(id) ?? null;
  }

  public async updatePasswordAndActivate(
    companyId: string,
    newPasswordHash: string
  ): Promise<CompanyEntity> {
    const existing = this.companies.get(companyId);
    if (!existing) throw new NotFoundError('Company', companyId);

    const updated = new CompanyEntity({
      id: existing.id,
      companyName: existing.companyName,
      contactPerson: existing.contactPerson,
      contactEmail: existing.contactEmail,
      contactPhone: existing.contactPhone,
      address: existing.address,
      notes: existing.notes,
      passwordHash: newPasswordHash,
      driverSplitPercent: existing.driverSplitPercent,
      companySplitPercent: existing.companySplitPercent,
      isActive: true,
      mustChangePassword: false,
      currentChallenge: existing.currentChallenge,
      challengeExpiresAt: existing.challengeExpiresAt,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    });

    this.companies.set(companyId, updated);
    return updated;
  }

  public async updateChallenge(
    companyId: string,
    challenge: string | null,
    expiresAt: Date | null
  ): Promise<void> {
    const existing = this.companies.get(companyId);
    if (!existing) return;
    const updated = new CompanyEntity({
      id: existing.id,
      companyName: existing.companyName,
      contactPerson: existing.contactPerson,
      contactEmail: existing.contactEmail,
      contactPhone: existing.contactPhone,
      address: existing.address,
      notes: existing.notes,
      passwordHash: existing.passwordHash,
      driverSplitPercent: existing.driverSplitPercent,
      companySplitPercent: existing.companySplitPercent,
      isActive: existing.isActive,
      mustChangePassword: existing.mustChangePassword,
      currentChallenge: challenge,
      challengeExpiresAt: expiresAt,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    });
    this.companies.set(companyId, updated);
  }

  public async findPasskeysByCompanyId(companyId: string): Promise<CompanyPasskeyEntity[]> {
    const list: CompanyPasskeyEntity[] = [];
    for (const p of this.passkeys.values()) {
      if (p.companyId === companyId) list.push(p);
    }
    return list;
  }

  public async findPasskeyByCredentialId(credentialId: string): Promise<CompanyPasskeyEntity | null> {
    for (const p of this.passkeys.values()) {
      if (p.credentialId === credentialId) return p;
    }
    return null;
  }

  public async createPasskey(input: CreateCompanyPasskeyRepoInput): Promise<CompanyPasskeyEntity> {
    const id = randomUUID();
    const entity = new CompanyPasskeyEntity({
      id,
      companyId: input.companyId,
      credentialId: input.credentialId,
      publicKey: input.publicKey,
      counter: input.counter,
      deviceName: input.deviceName,
      deviceType: input.deviceType,
      backedUp: input.backedUp,
      transports: input.transports,
      createdAt: new Date(),
      lastUsedAt: null,
    });
    this.passkeys.set(id, entity);
    return entity;
  }

  public async updatePasskeyCounter(passkeyId: string, counter: bigint): Promise<void> {
    const existing = this.passkeys.get(passkeyId);
    if (!existing) return;
    const updated = new CompanyPasskeyEntity({
      id: existing.id,
      companyId: existing.companyId,
      credentialId: existing.credentialId,
      publicKey: existing.publicKey,
      counter,
      deviceName: existing.deviceName,
      deviceType: existing.deviceType,
      backedUp: existing.backedUp,
      transports: existing.transports,
      createdAt: existing.createdAt,
      lastUsedAt: new Date(),
    });
    this.passkeys.set(passkeyId, updated);
  }

  public async deletePasskey(passkeyId: string, companyId: string): Promise<boolean> {
    const existing = this.passkeys.get(passkeyId);
    if (existing && existing.companyId === companyId) {
      this.passkeys.delete(passkeyId);
      return true;
    }
    return false;
  }

  public async saveRefreshToken(
    companyId: string,
    tokenHash: string,
    expiresAt: Date,
    ip?: string,
    ua?: string
  ): Promise<void> {
    this.refreshTokens.set(tokenHash, {
      companyId,
      isRevoked: false,
      expiresAt,
      ip,
      ua,
    });
  }

  public async findRefreshToken(
    tokenHash: string
  ): Promise<{ companyId: string; isRevoked: boolean; expiresAt: Date } | null> {
    const found = this.refreshTokens.get(tokenHash);
    return found ? { companyId: found.companyId, isRevoked: found.isRevoked, expiresAt: found.expiresAt } : null;
  }

  public async revokeRefreshToken(tokenHash: string): Promise<void> {
    const found = this.refreshTokens.get(tokenHash);
    if (found) {
      found.isRevoked = true;
    }
  }

  public async revokeAllCompanyRefreshTokens(companyId: string): Promise<void> {
    for (const entry of this.refreshTokens.values()) {
      if (entry.companyId === companyId) {
        entry.isRevoked = true;
      }
    }
  }

  public async createLoginLog(log: CreateCompanyLoginLogRepoInput): Promise<void> {
    this.loginLogs.push(log);
  }

  public async getLastLogin(companyId: string): Promise<Date | null> {
    const logs = this.loginLogs.filter((l) => l.companyId === companyId);
    return logs.length > 0 ? new Date() : null;
  }

  public async createPasswordResetToken(
    companyId: string,
    tokenHash: string,
    expiresAt: Date,
    ip?: string,
    ua?: string
  ): Promise<CompanyPasswordResetTokenEntity> {
    const entity = new CompanyPasswordResetTokenEntity({
      id: randomUUID(),
      companyId,
      tokenHash,
      isUsed: false,
      expiresAt,
      ipAddress: ip ?? null,
      userAgent: ua ?? null,
      createdAt: new Date(),
      usedAt: null,
    });
    this.resetTokens.set(tokenHash, entity);
    return entity;
  }

  public async findResetTokenByHash(tokenHash: string): Promise<CompanyPasswordResetTokenEntity | null> {
    return this.resetTokens.get(tokenHash) ?? null;
  }

  public async invalidatePendingResetTokens(companyId: string): Promise<void> {
    for (const [hash, entity] of this.resetTokens.entries()) {
      if (entity.companyId === companyId && !entity.isUsed) {
        this.resetTokens.set(
          hash,
          new CompanyPasswordResetTokenEntity({
            id: entity.id,
            companyId: entity.companyId,
            tokenHash: entity.tokenHash,
            isUsed: true,
            expiresAt: entity.expiresAt,
            ipAddress: entity.ipAddress,
            userAgent: entity.userAgent,
            createdAt: entity.createdAt,
            usedAt: entity.usedAt,
          })
        );
      }
    }
  }

  public async executeAtomicPasswordReset(input: {
    tokenHash: string;
    newPasswordHash: string;
    mustChangePassword: boolean;
    isActive: boolean;
    ip?: string;
    ua?: string;
  }): Promise<CompanyEntity> {
    const tokenRecord = this.resetTokens.get(input.tokenHash);
    if (!tokenRecord || tokenRecord.isUsed || tokenRecord.expiresAt < new Date()) {
      throw new BadRequestError('Invalid or expired password reset link');
    }

    this.resetTokens.set(
      input.tokenHash,
      new CompanyPasswordResetTokenEntity({
        id: tokenRecord.id,
        companyId: tokenRecord.companyId,
        tokenHash: tokenRecord.tokenHash,
        isUsed: true,
        expiresAt: tokenRecord.expiresAt,
        ipAddress: tokenRecord.ipAddress,
        userAgent: tokenRecord.userAgent,
        createdAt: tokenRecord.createdAt,
        usedAt: new Date(),
      })
    );

    await this.invalidatePendingResetTokens(tokenRecord.companyId);

    const existing = this.companies.get(tokenRecord.companyId);
    if (!existing) throw new NotFoundError('Company', tokenRecord.companyId);

    const updated = new CompanyEntity({
      id: existing.id,
      companyName: existing.companyName,
      contactPerson: existing.contactPerson,
      contactEmail: existing.contactEmail,
      contactPhone: existing.contactPhone,
      address: existing.address,
      notes: existing.notes,
      passwordHash: input.newPasswordHash,
      driverSplitPercent: existing.driverSplitPercent,
      companySplitPercent: existing.companySplitPercent,
      isActive: input.isActive,
      mustChangePassword: input.mustChangePassword,
      currentChallenge: existing.currentChallenge,
      challengeExpiresAt: existing.challengeExpiresAt,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
    });
    this.companies.set(existing.id, updated);

    await this.revokeAllCompanyRefreshTokens(existing.id);

    await this.createLoginLog({
      companyId: existing.id,
      loginMethod: CompanyLoginMethod.PASSWORD_RESET,
      ipAddress: input.ip,
      userAgent: input.ua,
    });

    return updated;
  }
}

describe('CompanyAuthService Unit Tests', () => {
  let repository: InMemoryCompanyAuthRepository;
  let tokenService: CompanyTokenService;
  let mockEmailService: MockEmailService;
  let service: CompanyAuthService;

  const tempPassword = 'AcmeLogistics@1234';
  let tempHash: string;
  let companyId: string;

  beforeEach(async () => {
    vi.restoreAllMocks();
    repository = new InMemoryCompanyAuthRepository();
    tokenService = new CompanyTokenService();
    mockEmailService = new MockEmailService();
    service = new CompanyAuthService(repository, tokenService, mockEmailService);


    tempHash = await argon2.hash(tempPassword, { type: argon2.argon2id });
    companyId = randomUUID();

    const company = new CompanyEntity({
      id: companyId,
      companyName: 'Acme Freight Hub',
      contactPerson: 'Rahul Nair',
      contactEmail: 'partner@acmefreight.com',
      contactPhone: '+919847112233',
      address: 'Industrial Area, Kochi, Kerala',
      notes: null,
      passwordHash: tempHash,
      driverSplitPercent: 70,
      companySplitPercent: 30,
      isActive: false,
      mustChangePassword: true,
      currentChallenge: null,
      challengeExpiresAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    repository.companies.set(companyId, company);
  });

  describe('Password Login & First-Time Activation Flow', () => {
    it('returns requiresPasswordChange=true and setupToken when mustChangePassword is true', async () => {
      const result = await service.loginWithPassword({
        email: 'partner@acmefreight.com',
        password: tempPassword,
      });

      expect(result.requiresPasswordChange).toBe(true);
      if (result.requiresPasswordChange) {
        expect(result.setupToken).toBeDefined();
        expect(result.company.id).toBe(companyId);
        expect(result.company.contactEmail).toBe('partner@acmefreight.com');
      }

      // Verify audit log
      expect(repository.loginLogs.length).toBe(1);
      expect(repository.loginLogs[0].loginMethod).toBe(CompanyLoginMethod.TEMPORARY_SETUP);
    });

    it('rejects login with invalid email or password with InvalidCredentialsError', async () => {
      await expect(
        service.loginWithPassword({
          email: 'unknown@acmefreight.com',
          password: tempPassword,
        })
      ).rejects.toThrow(InvalidCredentialsError);

      await expect(
        service.loginWithPassword({
          email: 'partner@acmefreight.com',
          password: 'WrongPassword@999',
        })
      ).rejects.toThrow(InvalidCredentialsError);
    });

    it('accepts the same copied temporary password at login and initial setup', async () => {
      const currentPassword = ` ${tempPassword} `;
      const newPassword = 'SecurePermanentPassword@2026!';

      const login = await service.loginWithPassword({
        email: 'partner@acmefreight.com',
        password: currentPassword,
      });
      expect(login.requiresPasswordChange).toBe(true);

      const result = await service.setupInitialPassword(companyId, {
        currentPassword,
        newPassword,
        confirmPassword: newPassword,
      });
      expect(result.company.isActive).toBe(true);
      expect(result.company.mustChangePassword).toBe(false);
    });

    it('rejects password login when account is suspended (isActive=false and mustChangePassword=false)', async () => {
      const suspended = new CompanyEntity({
        id: companyId,
        companyName: 'Acme Freight Hub',
        contactPerson: 'Rahul Nair',
        contactEmail: 'partner@acmefreight.com',
        contactPhone: '+919847112233',
        address: 'Industrial Area, Kochi, Kerala',
        notes: null,
        passwordHash: tempHash,
        driverSplitPercent: 70,
        companySplitPercent: 30,
        isActive: false,
        mustChangePassword: false,
        currentChallenge: null,
        challengeExpiresAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.companies.set(companyId, suspended);

      await expect(
        service.loginWithPassword({
          email: 'partner@acmefreight.com',
          password: tempPassword,
        })
      ).rejects.toThrow(AccountSuspendedError);
    });

    it('completes first-time password setup, activates account, and returns full session', async () => {
      const newPassword = 'SecurePermanentPassword@2026!';

      const result = await service.setupInitialPassword(companyId, {
        currentPassword: tempPassword,
        newPassword,
        confirmPassword: newPassword,
      });

      expect(result.requiresPasswordChange).toBe(false);
      expect(result.accessToken).toBeDefined();
      expect(result.refreshToken).toBeDefined();
      expect(result.suggestPasskeyRegistration).toBe(true);
      expect(result.company.isActive).toBe(true);
      expect(result.company.mustChangePassword).toBe(false);

      // Verify DB record updated
      const updated = await repository.findCompanyById(companyId);
      expect(updated?.isActive).toBe(true);
      expect(updated?.mustChangePassword).toBe(false);

      // Verify new permanent password works
      const canVerify = await argon2.verify(updated!.passwordHash, newPassword);
      expect(canVerify).toBe(true);

      // Subsequent login now issues active tokens
      const loginResult = await service.loginWithPassword({
        email: 'partner@acmefreight.com',
        password: newPassword,
      });

      expect(loginResult.requiresPasswordChange).toBe(false);
      if (!loginResult.requiresPasswordChange) {
        expect(loginResult.accessToken).toBeDefined();
        expect(loginResult.refreshToken).toBeDefined();
      }
    });

    it('rejects setupInitialPassword if current password does not match', async () => {
      await expect(
        service.setupInitialPassword(companyId, {
          currentPassword: 'IncorrectCurrentPassword@1',
          newPassword: 'NewValidPassword@2026',
          confirmPassword: 'NewValidPassword@2026',
        })
      ).rejects.toThrow(InvalidCredentialsError);
    });
  });

  describe('Refresh Token Rotation & Security', () => {
    it('successfully rotates refresh token and revokes the old one', async () => {
      // First activate account
      await service.setupInitialPassword(companyId, {
        currentPassword: tempPassword,
        newPassword: 'PermanentPassword@2026',
        confirmPassword: 'PermanentPassword@2026',
      });

      const login = (await service.loginWithPassword({
        email: 'partner@acmefreight.com',
        password: 'PermanentPassword@2026',
      })) as any;

      const oldRefresh = login.refreshToken;
      const rotated = await service.refreshToken(oldRefresh);

      expect(rotated.accessToken).toBeDefined();
      expect(rotated.newRefreshToken).toBeDefined();
      expect(rotated.newRefreshToken).not.toBe(oldRefresh);

      // Attempting to reuse old refresh token should be rejected
      await expect(service.refreshToken(oldRefresh)).rejects.toThrow(UnauthorizedError);
    });

    it('revokes refresh token upon logout', async () => {
      await service.setupInitialPassword(companyId, {
        currentPassword: tempPassword,
        newPassword: 'PermanentPassword@2026',
        confirmPassword: 'PermanentPassword@2026',
      });

      const login = (await service.loginWithPassword({
        email: 'partner@acmefreight.com',
        password: 'PermanentPassword@2026',
      })) as any;

      await service.logout(login.refreshToken);

      await expect(service.refreshToken(login.refreshToken)).rejects.toThrow(UnauthorizedError);
    });
  });

  describe('Company Profile', () => {
    it('retrieves company profile with passkey counts', async () => {
      const profile = await service.getProfile(companyId);
      expect(profile.company.id).toBe(companyId);
      expect(profile.company.companyName).toBe('Acme Freight Hub');
      expect(profile.totalPasskeys).toBe(0);
    });
  });

  describe('Password Reset Lifecycle', () => {
    it('returns blind 200 response without dispatching email when email does not exist (zero-enumeration)', async () => {
      const result = await service.requestPasswordReset({
        email: 'unknown-entity@notfound.com',
      });

      expect(result.message).toContain('If an account is associated with this email');
      expect(mockEmailService.sentResetEmails.length).toBe(0);
      expect(repository.resetTokens.size).toBe(0);
    });

    it('returns blind 200 response without dispatching email when company is suspended (deactivated by admin)', async () => {
      const company = repository.companies.get(companyId)!;
      repository.companies.set(
        companyId,
        new CompanyEntity({
          ...company.toJSON(),
          passwordHash: company.passwordHash,
          isActive: false,
          mustChangePassword: false,
          currentChallenge: null,
          challengeExpiresAt: null,
          createdAt: company.createdAt,
          updatedAt: company.updatedAt,
        })
      );

      const result = await service.requestPasswordReset({
        email: 'partner@acmefreight.com',
      });

      expect(result.message).toContain('If an account is associated with this email');
      expect(mockEmailService.sentResetEmails.length).toBe(0);
      expect(repository.resetTokens.size).toBe(0);
    });

    it('dispatches reset email when company is in pending setup state (isActive: false, mustChangePassword: true)', async () => {
      const result = await service.requestPasswordReset({
        email: 'partner@acmefreight.com',
      });

      expect(result.message).toContain('If an account is associated with this email');
      expect(mockEmailService.sentResetEmails.length).toBe(1);
      expect(repository.resetTokens.size).toBe(1);
    });

    it('dispatches reset email with raw token and stores SHA-256 hash when company is active', async () => {
      await service.setupInitialPassword(companyId, {
        currentPassword: tempPassword,
        newPassword: 'PermanentPassword@2026',
        confirmPassword: 'PermanentPassword@2026',
      });

      const result = await service.requestPasswordReset({
        email: 'partner@acmefreight.com',
      });

      expect(result.message).toContain('If an account is associated with this email');
      expect(mockEmailService.sentResetEmails.length).toBe(1);

      const sentEmail = mockEmailService.sentResetEmails[0];
      expect(sentEmail.toEmail).toBe('partner@acmefreight.com');
      expect(sentEmail.companyName).toBe('Acme Freight Hub');
      expect(sentEmail.resetUrl).toContain('token=');

      const url = new URL(sentEmail.resetUrl);
      expect(url.origin).toBe('http://localhost:5173');
      const rawToken = url.searchParams.get('token');
      expect(rawToken).toBeDefined();
      expect(rawToken?.length).toBe(64);

      const tokenHash = crypto.createHash('sha256').update(rawToken!).digest('hex');
      const storedToken = await repository.findResetTokenByHash(tokenHash);
      expect(storedToken).toBeDefined();
      expect(storedToken?.companyId).toBe(companyId);
      expect(storedToken?.isUsed).toBe(false);
      expect(repository.resetTokens.has(rawToken!)).toBe(false);
    });

    it('retries email dispatch up to 3 times on failure and succeeds when a retry succeeds', async () => {
      await service.setupInitialPassword(companyId, {
        currentPassword: tempPassword,
        newPassword: 'PermanentPassword@2026',
        confirmPassword: 'PermanentPassword@2026',
      });

      let attempts = 0;
      vi.spyOn(mockEmailService, 'sendCompanyPasswordResetEmail').mockImplementation(async (input) => {
        attempts++;
        if (attempts < 2) {
          return { success: false, error: 'Temporary Brevo network error' };
        }
        mockEmailService.sentResetEmails.push(input);
        return { success: true, messageId: 'retry-success-id' };
      });

      const result = await service.requestPasswordReset({ email: 'partner@acmefreight.com' });
      expect(result.message).toContain('If an account is associated with this email');
      expect(attempts).toBe(2);
      expect(mockEmailService.sentResetEmails.length).toBe(1);
    });

    it('retries email dispatch 3 times on failure and does not throw', async () => {
      await service.setupInitialPassword(companyId, {
        currentPassword: tempPassword,
        newPassword: 'PermanentPassword@2026',
        confirmPassword: 'PermanentPassword@2026',
      });

      let attempts = 0;
      vi.spyOn(mockEmailService, 'sendCompanyPasswordResetEmail').mockImplementation(async () => {
        attempts++;
        return { success: false, error: 'Brevo outage' };
      });

      const result = await service.requestPasswordReset({ email: 'partner@acmefreight.com' });
      expect(result.message).toContain('If an account is associated with this email');
      expect(attempts).toBe(3);
    });

    it('invalidates prior pending reset tokens when a new reset is requested', async () => {
      await service.setupInitialPassword(companyId, {
        currentPassword: tempPassword,
        newPassword: 'PermanentPassword@2026',
        confirmPassword: 'PermanentPassword@2026',
      });

      await service.requestPasswordReset({ email: 'partner@acmefreight.com' });
      const firstRawToken = new URL(mockEmailService.sentResetEmails[0].resetUrl).searchParams.get('token')!;

      await service.requestPasswordReset({ email: 'partner@acmefreight.com' });
      const secondRawToken = new URL(mockEmailService.sentResetEmails[1].resetUrl).searchParams.get('token')!;

      const verifyFirst = await service.verifyResetToken(firstRawToken);
      expect(verifyFirst.valid).toBe(false);

      const verifySecond = await service.verifyResetToken(secondRawToken);
      expect(verifySecond.valid).toBe(true);
      expect(verifySecond.maskedEmail).toBe('p*****r@acmefreight.com');
    });

    it('rejects verification for expired or malformed reset tokens', async () => {
      const badVerify = await service.verifyResetToken('non-existent-token-hex');
      expect(badVerify.valid).toBe(false);

      const emptyVerify = await service.verifyResetToken('');
      expect(emptyVerify.valid).toBe(false);
    });

    it('rejects password reset if passwords do not match', async () => {
      await expect(
        service.resetPassword({
          token: 'some-token',
          newPassword: 'NewPassword@2026',
          confirmPassword: 'DifferentPassword@2026',
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('rejects password reset if new password is identical to existing password', async () => {
      await service.setupInitialPassword(companyId, {
        currentPassword: tempPassword,
        newPassword: 'PermanentPassword@2026',
        confirmPassword: 'PermanentPassword@2026',
      });

      await service.requestPasswordReset({ email: 'partner@acmefreight.com' });
      const rawToken = new URL(mockEmailService.sentResetEmails[0].resetUrl).searchParams.get('token')!;

      await expect(
        service.resetPassword({
          token: rawToken,
          newPassword: 'PermanentPassword@2026',
          confirmPassword: 'PermanentPassword@2026',
        })
      ).rejects.toThrow('New password cannot be the same as the previous password.');
    });

    it('successfully executes atomic password reset and revokes all active sessions', async () => {
      await service.setupInitialPassword(companyId, {
        currentPassword: tempPassword,
        newPassword: 'InitialPassword@2026',
        confirmPassword: 'InitialPassword@2026',
      });

      const login = (await service.loginWithPassword({
        email: 'partner@acmefreight.com',
        password: 'InitialPassword@2026',
      })) as any;
      expect(login.refreshToken).toBeDefined();

      await service.requestPasswordReset({ email: 'partner@acmefreight.com' });
      const rawToken = new URL(mockEmailService.sentResetEmails[0].resetUrl).searchParams.get('token')!;

      const resetResult = await service.resetPassword({
        token: rawToken,
        newPassword: 'UpdatedPassword@2026',
        confirmPassword: 'UpdatedPassword@2026',
      });

      expect(resetResult.message).toContain('Password has been reset successfully');

      const verifyConsumed = await service.verifyResetToken(rawToken);
      expect(verifyConsumed.valid).toBe(false);

      await expect(
        service.resetPassword({
          token: rawToken,
          newPassword: 'AnotherPassword@2026',
          confirmPassword: 'AnotherPassword@2026',
        })
      ).rejects.toThrow('Invalid or expired password reset link');

      await expect(service.refreshToken(login.refreshToken)).rejects.toThrow(UnauthorizedError);

      await expect(
        service.loginWithPassword({
          email: 'partner@acmefreight.com',
          password: 'InitialPassword@2026',
        })
      ).rejects.toThrow(InvalidCredentialsError);

      const newLogin = (await service.loginWithPassword({
        email: 'partner@acmefreight.com',
        password: 'UpdatedPassword@2026',
      })) as any;

      expect(newLogin.requiresPasswordChange).toBe(false);
      expect(newLogin.accessToken).toBeDefined();
    });
  });
});

