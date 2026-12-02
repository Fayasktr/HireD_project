/**
 * ==============================================================================
 * Company Auth Service (facade)
 * Password login, first-time activation, refresh rotation, profile.
 * Password-reset use cases delegate to CompanyPasswordResetService.
 * ==============================================================================
 */

import {
  AccountSuspendedError,
  EmailAlreadyExistsError,
  InvalidCredentialsError,
  NotFoundError,
  UnauthorizedError,
} from '../../../shared/errors/app.error.js';
import { IEmailService, emailUtil } from '../../../shared/utils/email.util.js';
import {
  argon2PasswordHasher,
  IPasswordHasher,
} from '../../../shared/security/password-hasher.js';
import {
  CompanyAuthResult,
  CompanyLoginInput,
  CompanyLoginMethod,
  CompanyLoginResult,
  CompanyProfileDto,
  CompanyPublicDto,
  CompanySetupPasswordInput,
  ForgotPasswordInput,
  ICompanyAuthRepository,
  ICompanyAuthService,
  ICompanyPasswordResetService,
  ICompanyTokenService,
  ResetPasswordInput,
  UpdateCompanyProfileInput,
  VerifyResetTokenResult,
} from '../types/company-auth.types.js';
import { companyTokenService } from './company-token.service.js';
import { CompanyPasswordResetService } from './company-password-reset.service.js';

export class CompanyAuthService implements ICompanyAuthService {
  private readonly passwordResetService: ICompanyPasswordResetService;

  public async changePassword(companyId: string, input: { currentPassword: string; newPassword: string; confirmPassword: string }): Promise<void> {
    const company = await this.repository.findCompanyById(companyId);
    if (!company || !company.isActive || company.isSuspended || !(await this.passwordHasher.verify(company.passwordHash, input.currentPassword))) {
      throw new InvalidCredentialsError('Current password is incorrect.');
    }
    if (await this.passwordHasher.verify(company.passwordHash, input.newPassword)) {
      throw new InvalidCredentialsError('New password must differ from the current password.');
    }
    const hash = await this.passwordHasher.hash(input.newPassword);
    if (!(await this.repository.changePassword(companyId, company.passwordHash, hash))) {
      throw new InvalidCredentialsError('Password could not be changed. Please try again.');
    }
  }

  constructor(
    private readonly repository: ICompanyAuthRepository,
    private readonly tokenService: ICompanyTokenService = companyTokenService,
    emailService: IEmailService = emailUtil,
    private readonly passwordHasher: IPasswordHasher = argon2PasswordHasher,
    passwordResetService?: ICompanyPasswordResetService
  ) {
    this.passwordResetService =
      passwordResetService ??
      new CompanyPasswordResetService(repository, emailService, passwordHasher);
  }

  private async verifyLoginPassword(hash: string, password: string): Promise<boolean> {
    if (await this.passwordHasher.verify(hash, password)) return true;

    const trimmedPassword = password.trim();
    return password !== trimmedPassword && this.passwordHasher.verify(hash, trimmedPassword);
  }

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

    if (!(await this.verifyLoginPassword(company.passwordHash, input.password))) {
      throw new InvalidCredentialsError('Invalid email or password.');
    }

    if (company.isSuspended) {
      throw new AccountSuspendedError('Account suspended. Please contact operations.');
    }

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

    if (!company.isActive) {
      throw new AccountSuspendedError('Account suspended. Please contact operations.');
    }

    const accessToken = await this.tokenService.issueAccessToken(company.id, company.companyName);
    const { token: refreshToken, expiresAt } = await this.tokenService.issueRefreshToken(company.id);

    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);
    await this.repository.saveRefreshToken(company.id, tokenHash, expiresAt, ip, ua);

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
    if (company.isSuspended) {
      throw new AccountSuspendedError('Account suspended. Please contact operations.');
    }

    if (!(await this.verifyLoginPassword(company.passwordHash, input.currentPassword))) {
      throw new InvalidCredentialsError('Current password is incorrect.');
    }

    const newPasswordHash = await this.passwordHasher.hash(input.newPassword);

    const updatedCompany = await this.repository.updatePasswordAndActivate(companyId, newPasswordHash);

    await this.repository.revokeAllCompanyRefreshTokens(companyId);

    const accessToken = await this.tokenService.issueAccessToken(
      updatedCompany.id,
      updatedCompany.companyName
    );
    const { token: refreshToken, expiresAt } = await this.tokenService.issueRefreshToken(
      updatedCompany.id
    );

    const tokenHash = this.tokenService.hashRefreshToken(refreshToken);
    await this.repository.saveRefreshToken(updatedCompany.id, tokenHash, expiresAt, ip, ua);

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

  public async refreshToken(
    oldRefreshToken: string,
    ip?: string,
    ua?: string
  ): Promise<{ accessToken: string; newRefreshToken: string }> {
    const companyId = await this.tokenService.verifyRefreshToken(oldRefreshToken);
    const tokenHash = this.tokenService.hashRefreshToken(oldRefreshToken);

    const stored = await this.repository.findRefreshToken(tokenHash);

    if (!stored || stored.isRevoked || stored.expiresAt < new Date()) {
      if (stored && stored.isRevoked) {
        await this.repository.revokeAllCompanyRefreshTokens(companyId);
      }
      throw new UnauthorizedError('Invalid, expired, or revoked refresh token');
    }

    await this.repository.revokeRefreshToken(tokenHash);

    const company = await this.repository.findCompanyById(companyId);
    if (!company || !company.isActive || company.isSuspended || company.mustChangePassword) {
      throw new UnauthorizedError('Company account is inactive or requires setup');
    }

    const accessToken = await this.tokenService.issueAccessToken(company.id, company.companyName);
    const { token: newRefreshToken, expiresAt } = await this.tokenService.issueRefreshToken(company.id);

    const newTokenHash = this.tokenService.hashRefreshToken(newRefreshToken);
    await this.repository.saveRefreshToken(company.id, newTokenHash, expiresAt, ip, ua);

    return { accessToken, newRefreshToken };
  }

  public async logout(refreshToken?: string): Promise<void> {
    if (refreshToken) {
      const tokenHash = this.tokenService.hashRefreshToken(refreshToken);
      await this.repository.revokeRefreshToken(tokenHash);
    }
  }

  public async getProfile(companyId: string): Promise<CompanyProfileDto> {
    const company = await this.repository.findCompanyById(companyId);
    if (!company) {
      throw new NotFoundError('Company', companyId);
    }
    if (company.isSuspended) {
      throw new AccountSuspendedError('Account suspended. Please contact operations.');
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

  public async updateProfile(
    companyId: string,
    input: UpdateCompanyProfileInput
  ): Promise<CompanyPublicDto> {
    const company = await this.repository.findCompanyById(companyId);
    if (!company) {
      throw new NotFoundError('Company', companyId);
    }
    if (company.isSuspended) {
      throw new AccountSuspendedError('Account suspended. Please contact operations.');
    }

    const normalizedEmail = input.contactEmail.toLowerCase().trim();
    if (normalizedEmail !== company.contactEmail.toLowerCase()) {
      const existingByEmail = await this.repository.findCompanyByEmail(normalizedEmail);
      if (existingByEmail && existingByEmail.id !== companyId) {
        throw new EmailAlreadyExistsError('A company with this email address already exists.');
      }
    }

    const updated = await this.repository.updateContactProfile(companyId, {
      contactPerson: input.contactPerson.trim(),
      contactPhone: input.contactPhone.trim(),
      contactEmail: normalizedEmail,
    });
    return updated.toJSON();
  }

  public requestPasswordReset(
    input: ForgotPasswordInput,
    ip?: string,
    ua?: string
  ): Promise<{ message: string }> {
    return this.passwordResetService.requestPasswordReset(input, ip, ua);
  }

  public verifyResetToken(rawToken: string): Promise<VerifyResetTokenResult> {
    return this.passwordResetService.verifyResetToken(rawToken);
  }

  public resetPassword(
    input: ResetPasswordInput,
    ip?: string,
    ua?: string
  ): Promise<{ message: string }> {
    return this.passwordResetService.resetPassword(input, ip, ua);
  }
}
