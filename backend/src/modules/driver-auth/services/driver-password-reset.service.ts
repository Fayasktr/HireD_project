import { ForbiddenError, UnauthorizedError } from '../../../shared/errors/app.error.js';
import { IPasswordHasher, argon2PasswordHasher } from '../../../shared/security/index.js';
import { IDriverAuthRepository } from '../repositories/driver-auth.repository.js';
import { ResetDriverPasswordDto, VerifyDriverPasswordResetOtpDto } from '../types/driver-auth.types.js';
import { DriverPasswordResetTokenService, driverPasswordResetTokenService } from './driver-password-reset-token.service.js';
import { createPhoneOtpVerifier, IPhoneOtpVerifier } from './phone-otp.verifier.js';

export interface IDriverPasswordResetService {
  sendOtp(phone: string): Promise<void>;
  verifyOtp(dto: VerifyDriverPasswordResetOtpDto): Promise<{ resetToken: string }>;
  resetPassword(dto: ResetDriverPasswordDto): Promise<void>;
}

export class DriverPasswordResetService implements IDriverPasswordResetService {
  constructor(
    private readonly repository: IDriverAuthRepository,
    private readonly otpVerifier: IPhoneOtpVerifier = createPhoneOtpVerifier(),
    private readonly passwordHasher: IPasswordHasher = argon2PasswordHasher,
    private readonly passwordResetTokenService: DriverPasswordResetTokenService = driverPasswordResetTokenService,
  ) {}

  async sendOtp(phone: string): Promise<void> {
    const normalizedPhone = phone.trim();
    // Deliberately return success for unknown phones so this endpoint cannot
    // be used to discover which phone numbers belong to drivers.
    if (!await this.repository.findByPhone(normalizedPhone)) return;
    await this.otpVerifier.send(normalizedPhone);
  }

  async verifyOtp(dto: VerifyDriverPasswordResetOtpDto): Promise<{ resetToken: string }> {
    const phone = dto.phone.trim();
    const driver = await this.repository.findByPhone(phone);
    if (!driver) throw new UnauthorizedError('Invalid or expired phone OTP');
    if (driver.status === 'SUSPENDED') throw new ForbiddenError('Driver account is suspended');
    await this.otpVerifier.check(phone, dto.otp);
    return { resetToken: await this.passwordResetTokenService.issue(driver.id, driver.passwordHash) };
  }

  async resetPassword(dto: ResetDriverPasswordDto): Promise<void> {
    const verified = await this.passwordResetTokenService.verify(dto.resetToken);
    const driver = await this.repository.findById(verified.driverId);
    if (!driver || !this.passwordResetTokenService.matchesPasswordHash(verified.passwordHash, driver.passwordHash)) {
      throw new UnauthorizedError('Invalid or expired password reset token');
    }
    if (driver.status === 'SUSPENDED') throw new ForbiddenError('Driver account is suspended');
    const passwordHash = await this.passwordHasher.hash(dto.newPassword);
    await this.repository.updatePassword(driver.id, passwordHash);
    // A password reset ends every pre-existing session, including a stolen one.
    await this.repository.revokeAllRefreshTokens(driver.id);
  }
}
