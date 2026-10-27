import {
  BadRequestError,
  ConflictError,
  NotFoundError,
  UnauthorizedError,
} from '../../../shared/errors/app.error.js';
import { argon2PasswordHasher, IPasswordHasher } from '../../../shared/security/index.js';
import { IPhoneOtpVerifier, createPhoneOtpVerifier } from '../../driver-auth/services/phone-otp.verifier.js';
import { IDriverAccountSecurityRepository } from '../repositories/driver-account-security.repository.js';
import { createEmailOtpVerifier, IEmailOtpVerifier } from './email-otp.verifier.js';

export interface IDriverAccountSecurityService {
  sendEmailOtp(driverId: string, email: string): Promise<void>;
  verifyEmailOtp(driverId: string, email: string, otp: string): Promise<void>;
  sendPhoneOtp(driverId: string, phone: string): Promise<void>;
  verifyPhoneOtp(driverId: string, phone: string, otp: string): Promise<void>;
  changePassword(driverId: string, currentPassword: string, newPassword: string): Promise<void>;
}

export class DriverAccountSecurityService implements IDriverAccountSecurityService {
  constructor(
    private readonly repository: IDriverAccountSecurityRepository,
    private readonly phoneOtp: IPhoneOtpVerifier = createPhoneOtpVerifier(),
    private readonly emailOtp: IEmailOtpVerifier = createEmailOtpVerifier(),
    private readonly passwordHasher: IPasswordHasher = argon2PasswordHasher,
  ) {}

  async sendEmailOtp(driverId: string, email: string): Promise<void> {
    const account = await this.requireAccount(driverId);
    const normalized = email.trim().toLowerCase();
    const current = account.email?.trim().toLowerCase() ?? null;
    const isSame = Boolean(current && current === normalized);

    if (isSame && account.emailVerified) {
      throw new BadRequestError('Email is already verified.');
    }

    if (!isSame) {
      const ownerId = await this.repository.findUserIdByEmail(normalized);
      if (ownerId && ownerId !== account.userId) {
        throw new ConflictError('A driver with this email already exists');
      }
    }

    await this.emailOtp.send(driverId, normalized);
  }

  async verifyEmailOtp(driverId: string, email: string, otp: string): Promise<void> {
    const account = await this.requireAccount(driverId);
    const normalized = email.trim().toLowerCase();
    await this.emailOtp.check(driverId, normalized, otp.trim());
    const ownerId = await this.repository.findUserIdByEmail(normalized);
    if (ownerId && ownerId !== account.userId) {
      throw new ConflictError('A driver with this email already exists');
    }
    // Sets email + emailVerifiedAt (even when the address is unchanged).
    await this.repository.updateUserEmail(account.userId, normalized);
  }

  async sendPhoneOtp(driverId: string, phone: string): Promise<void> {
    const account = await this.requireAccount(driverId);
    const normalized = phone.trim();
    if ((account.phone ?? '').trim() === normalized) {
      throw new BadRequestError('Enter a different phone number to update.');
    }
    const ownerId = await this.repository.findUserIdByPhone(normalized);
    if (ownerId && ownerId !== account.userId) {
      throw new ConflictError('A driver with this phone already exists');
    }
    await this.phoneOtp.send(normalized);
  }

  async verifyPhoneOtp(driverId: string, phone: string, otp: string): Promise<void> {
    const account = await this.requireAccount(driverId);
    const normalized = phone.trim();
    await this.phoneOtp.check(normalized, otp.trim());
    const ownerId = await this.repository.findUserIdByPhone(normalized);
    if (ownerId && ownerId !== account.userId) {
      throw new ConflictError('A driver with this phone already exists');
    }
    await this.repository.updateUserPhone(account.userId, normalized);
  }

  async changePassword(
    driverId: string,
    currentPassword: string,
    newPassword: string,
  ): Promise<void> {
    const account = await this.requireAccount(driverId);
    const matches = await this.passwordHasher.verify(account.passwordHash, currentPassword);
    if (!matches) {
      throw new UnauthorizedError('Current password is incorrect');
    }
    if (currentPassword === newPassword) {
      throw new BadRequestError('New password must be different from your current password.');
    }
    const passwordHash = await this.passwordHasher.hash(newPassword);
    await this.repository.updatePasswordHash(account.userId, passwordHash);
  }

  private async requireAccount(driverId: string) {
    const account = await this.repository.findAccountByDriverId(driverId);
    if (!account) throw new NotFoundError('Driver', driverId);
    return account;
  }
}
