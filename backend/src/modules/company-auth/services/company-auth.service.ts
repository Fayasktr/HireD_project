/**
 * ==============================================================================
 * Company Auth Service
 * File: company-auth.service.ts
 * Implements B2B partner password authentication, first-time activation,
 * refresh token rotation with single-use replay protection, and profile management.
 * Strict Dependency Inversion on ICompanyAuthRepository.
 * ==============================================================================
 */

import argon2 from 'argon2';
import { CompanyLoginMethod } from '@prisma/client';
import {
  AccountSuspendedError,
  InvalidCredentialsError,
  NotFoundError,
  UnauthorizedError,
} from '../../../shared/errors/app.error.js';
import {
  CompanyAuthResult,
  CompanyLoginInput,
  CompanyLoginResult,
  CompanyProfileDto,
  CompanySetupPasswordInput,
  ICompanyAuthRepository,
  ICompanyAuthService,
} from '../types/company-auth.types.js';
import { CompanyTokenService, companyTokenService } from './company-token.service.js';

export class CompanyAuthService implements ICompanyAuthService {
  constructor(
    private readonly repository: ICompanyAuthRepository,
    private readonly tokenService: CompanyTokenService = companyTokenService
  ) {}

  /**
   * Traditional email and password login flow
   */
  public async loginWithPassword(
    input: CompanyLoginInput,
    ip?: string,
    ua?: string
  ): Promise<CompanyLoginResult> {
    const normalizedEmail = input.email.trim().toLowerCase();
    const company = await this.repository.findCompanyByEmail(normalizedEmail);

    if (!company) {
      throw new InvalidCredentialsError('Invalid email or password.');
    }

    const isPasswordValid = await argon2.verify(company.passwordHash, input.password);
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
        setupToken,
        company: {
          id: company.id,
          companyName: company.companyName,
          contactEmail: company.contactEmail,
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
      accessToken,
      refreshToken,
      expiresIn: 900,
      company: {
        ...company.toJSON(),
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
      accessToken,
      refreshToken,
      expiresIn: 900,
      suggestPasskeyRegistration: true,
      company: {
        ...updatedCompany.toJSON(),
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
}
