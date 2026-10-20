import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { twilioClient } from '../../../config/twilio.config.js';
import { env } from '../../../config/env.config.js';
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from '../../../shared/errors/app.error.js';
import { DriverRecord, IDriverAuthRepository } from '../repositories/driver-auth.repository.js';
import { DriverDeviceRegistrationDto, DriverLoginDto, DriverProfile, DriverRegistrationResult, DriverSessionResult, LogoutDriverDto, RefreshDriverTokenDto, RegisterDriverDto, ResetDriverPasswordDto, VerifyDriverPasswordResetOtpDto, VerifyOtpDto } from '../types/driver-auth.types.js';
import { OnboardingTokenIssuer, onboardingTokenService } from '../../driver-onboarding/services/onboarding-token.service.js';
import { DriverTokenService, driverTokenService } from './driver-token.service.js';
import { DriverPasswordResetTokenService, driverPasswordResetTokenService } from './driver-password-reset-token.service.js';

export interface IDriverAuthService {
  sendOtp(phone: string): Promise<void>;
  verifyOtp(dto: VerifyOtpDto): Promise<void>;
  sendPasswordResetOtp(phone: string): Promise<void>;
  verifyPasswordResetOtp(dto: VerifyDriverPasswordResetOtpDto): Promise<{ resetToken: string }>;
  resetPassword(dto: ResetDriverPasswordDto): Promise<void>;
  register(dto: RegisterDriverDto): Promise<DriverRegistrationResult>;
  login(dto: DriverLoginDto, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult>;
  refresh(dto: RefreshDriverTokenDto, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult>;
  logout(dto: LogoutDriverDto): Promise<void>;
  getProfile(driverId: string): Promise<DriverProfile>;
}
export class DriverAuthService implements IDriverAuthService {
  constructor(
    private readonly repository: IDriverAuthRepository,
    private readonly tokenIssuer: OnboardingTokenIssuer = onboardingTokenService,
    private readonly tokenService: DriverTokenService = driverTokenService,
    private readonly passwordResetTokenService: DriverPasswordResetTokenService = driverPasswordResetTokenService,
  ) { }
  async sendOtp(phone: string): Promise<void> {
    const normalizedPhone = phone.trim();
    // Registration OTPs must not be sent to an already registered driver.
    if (await this.repository.findByPhone(normalizedPhone)) {
      throw new ConflictError('A driver with this phone already exists');
    }

    // Local development uses the fixed OTP below and must never contact Twilio.
    if (env.NODE_ENV === 'development') return;

    await twilioClient.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID).verifications.create({ to: normalizedPhone, channel: 'sms' });
  }
  async verifyOtp(dto: VerifyOtpDto): Promise<void> {
    if (env.NODE_ENV === 'development') {
      if (dto.otp !== '123456') throw new ConflictError('Invalid development phone OTP');
      return;
    }

    const check = await twilioClient.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID).verificationChecks.create({ to: dto.phone.trim(), code: dto.otp });
    if (check.status !== 'approved') throw new ConflictError('Invalid or expired phone OTP');
  }
  async sendPasswordResetOtp(phone: string): Promise<void> {
    const normalizedPhone = phone.trim();
    // Deliberately return success for unknown phones so this endpoint cannot
    // be used to discover which phone numbers belong to drivers.
    if (!await this.repository.findByPhone(normalizedPhone)) return;
    if (env.NODE_ENV === 'development') return;
    await twilioClient.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID).verifications.create({ to: normalizedPhone, channel: 'sms' });
  }
  async verifyPasswordResetOtp(dto: VerifyDriverPasswordResetOtpDto): Promise<{ resetToken: string }> {
    const phone = dto.phone.trim();
    const driver = await this.repository.findByPhone(phone);
    if (!driver) throw new UnauthorizedError('Invalid or expired phone OTP');
    if (driver.status === 'SUSPENDED') throw new ForbiddenError('Driver account is suspended');
    await this.verifyOtp({ phone, otp: dto.otp });
    return { resetToken: await this.passwordResetTokenService.issue(driver.id, driver.passwordHash) };
  }
  async resetPassword(dto: ResetDriverPasswordDto): Promise<void> {
    const verified = await this.passwordResetTokenService.verify(dto.resetToken);
    const driver = await this.repository.findById(verified.driverId);
    if (!driver || !this.passwordResetTokenService.matchesPasswordHash(verified.passwordHash, driver.passwordHash)) {
      throw new UnauthorizedError('Invalid or expired password reset token');
    }
    if (driver.status === 'SUSPENDED') throw new ForbiddenError('Driver account is suspended');
    const passwordHash = await argon2.hash(dto.newPassword, { type: argon2.argon2id });
    await this.repository.updatePassword(driver.id, passwordHash);
    // A password reset ends every pre-existing session, including a stolen one.
    await this.repository.revokeAllRefreshTokens(driver.id);
  }
  async register(dto: RegisterDriverDto): Promise<DriverRegistrationResult> {
    await this.verifyOtp({ phone: dto.phone, otp: dto.otp });
    // Normalize contact details before checking for duplicates.
    const email = dto.email.toLowerCase().trim(); const phone = dto.phone.trim();
    if (await this.repository.findByEmailOrPhone(email, phone)) throw new ConflictError('A driver with this email or phone already exists');
    // Argon2id protects passwords against modern cracking hardware.
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const driver = await this.repository.createDriver({ ...dto, email, phone, passwordHash, driverCode: `DRV-${randomUUID().slice(0, 8).toUpperCase()}` });
    await this.upsertDevice(driver.id, dto);
    return { driverId: driver.id, status: 'PENDING', nextStep: 'VEHICLE', onboardingToken: await this.tokenIssuer.issue(driver.id) };
  }
  async login(dto: DriverLoginDto, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult> {
    const driver = await this.repository.findByEmail(dto.email.toLowerCase().trim());
    if (!driver || !(await argon2.verify(driver.passwordHash, dto.password))) throw new UnauthorizedError('Invalid email or password');
    if (driver.status === 'SUSPENDED') throw new ForbiddenError('Driver account is suspended');
    await this.upsertDevice(driver.id, dto);
    return this.issueSession(driver, ipAddress, userAgent);
  }
  async refresh(dto: RefreshDriverTokenDto, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult> {
    const driverId = await this.tokenService.verifyRefreshToken(dto.refreshToken);
    const tokenHash = this.tokenService.hashRefreshToken(dto.refreshToken);
    const persistedToken = await this.repository.findRefreshToken(tokenHash);
    if (!persistedToken || persistedToken.driverId !== driverId || persistedToken.isRevoked || persistedToken.expiresAt <= new Date()) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }
    if (persistedToken.driver.status === 'SUSPENDED') throw new ForbiddenError('Driver account is suspended');
    if (!(await this.repository.revokeRefreshToken(tokenHash))) throw new UnauthorizedError('Invalid or expired refresh token');
    await this.upsertDevice(driverId, dto);
    return this.issueSession({ ...persistedToken.driver, passwordHash: '' }, ipAddress, userAgent);
  }
  async logout(dto: LogoutDriverDto): Promise<void> {
    if (dto.fcmToken) {
      const driverId = await this.tokenService.verifyRefreshToken(dto.refreshToken);
      await this.repository.deactivateDriverDevice(driverId, dto.fcmToken);
    }
    await this.repository.revokeRefreshToken(this.tokenService.hashRefreshToken(dto.refreshToken));
  }
  async getProfile(driverId: string): Promise<DriverProfile> {
    const driver = await this.repository.findProfileById(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    if (driver.status === 'SUSPENDED') throw new ForbiddenError('Driver account is suspended');
    return driver;
  }
  private async issueSession(driver: DriverRecord, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult> {
    const accessToken = await this.tokenService.issueAccessToken(driver.id, driver.status);
    const refresh = await this.tokenService.issueRefreshToken(driver.id);
    await this.repository.createRefreshToken(driver.id, this.tokenService.hashRefreshToken(refresh.token), refresh.expiresAt, ipAddress, userAgent);
    const pendingOnboarding = driver.status === 'PENDING_ONBOARDING' || driver.status === 'PENDING_REVIEW';
    return {
      driver: { id: driver.id, phone: driver.phone, status: driver.status },
      accessToken,
      refreshToken: refresh.token,
      ...(pendingOnboarding ? { onboardingToken: await this.tokenIssuer.issue(driver.id) } : {}),
    };
  }
  private async upsertDevice(driverId: string, dto: DriverDeviceRegistrationDto): Promise<void> {
    if (dto.fcmToken && dto.platform) await this.repository.upsertDriverDevice(driverId, dto.fcmToken, dto.platform);
  }
}
