import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { twilioClient } from '../../config/twilio.config.js';
import { env } from '../../config/env.config.js';
import { ConflictError, ForbiddenError, UnauthorizedError } from '../../shared/errors/app.error.js';
import { DriverRecord, IDriverAuthRepository } from './driver-auth.repository.js';
import { DriverLoginDto, DriverRegistrationResult, DriverSessionResult, RefreshDriverTokenDto, RegisterDriverDto, VerifyOtpDto } from './driver-auth.types.js';
import { OnboardingTokenIssuer, onboardingTokenService } from '../driver-onboarding/onboarding-token.service.js';
import { DriverTokenService, driverTokenService } from './driver-token.service.js';

export interface IDriverAuthService {
  sendOtp(phone: string): Promise<void>;
  verifyOtp(dto: VerifyOtpDto): Promise<void>;
  register(dto: RegisterDriverDto): Promise<DriverRegistrationResult>;
  login(dto: DriverLoginDto, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult>;
  refresh(dto: RefreshDriverTokenDto, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult>;
  logout(dto: RefreshDriverTokenDto): Promise<void>;
}
export class DriverAuthService implements IDriverAuthService {
  constructor(
    private readonly repository: IDriverAuthRepository,
    private readonly tokenIssuer: OnboardingTokenIssuer = onboardingTokenService,
    private readonly tokenService: DriverTokenService = driverTokenService,
  ) { }
  async sendOtp(phone: string): Promise<void> {
    const normalizedPhone = phone.trim();
    // Registration OTPs must not be sent to an already registered driver.
    if (await this.repository.findByPhone(normalizedPhone)) {
      throw new ConflictError('A driver with this phone already exists');
    }

    // dev mock otp
    if (env.NODE_ENV === 'development') return;

    await twilioClient.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID).verifications.create({ to: normalizedPhone, channel: 'sms' });
  }
  async verifyOtp(dto: VerifyOtpDto): Promise<void> {
    if (env.NODE_ENV === 'development' && dto.otp === '123456') return;

    const check = await twilioClient.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID).verificationChecks.create({ to: dto.phone.trim(), code: dto.otp });
    if (check.status !== 'approved') throw new ConflictError('Invalid or expired phone OTP');
  }
  async register(dto: RegisterDriverDto): Promise<DriverRegistrationResult> {
    // Twilio confirms that the OTP is correct.
    const check = await twilioClient.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID).verificationChecks.create({ to: dto.phone.trim(), code: dto.otp });
    if (check.status !== 'approved') throw new ConflictError('Invalid or expired phone OTP');
    if (!(env.NODE_ENV === 'development' && dto.otp === '123456')) {
      const check = await twilioClient.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID).verificationChecks.create({ to: dto.phone.trim(), code: dto.otp });
      if (check.status !== 'approved') throw new ConflictError('Invalid or expired phone OTP');
    }
    // Normalize contact details before checking for duplicates.
    const email = dto.email.toLowerCase().trim(); const phone = dto.phone.trim();
    if (await this.repository.findByEmailOrPhone(email, phone)) throw new ConflictError('A driver with this email or phone already exists');
    // Argon2id protects passwords against modern cracking hardware.
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const driver = await this.repository.createDriver({ ...dto, email, phone, passwordHash, driverCode: `DRV-${randomUUID().slice(0, 8).toUpperCase()}` });
    return { driverId: driver.id, status: 'PENDING', nextStep: 'VEHICLE', onboardingToken: await this.tokenIssuer.issue(driver.id) };
  }
  async login(dto: DriverLoginDto, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult> {
    const driver = await this.repository.findByEmail(dto.email.toLowerCase().trim());
    if (!driver || !(await argon2.verify(driver.passwordHash, dto.password))) throw new UnauthorizedError('Invalid email or password');
    if (driver.status === 'SUSPENDED') throw new ForbiddenError('Driver account is suspended');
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
    return this.issueSession({ ...persistedToken.driver, passwordHash: '' }, ipAddress, userAgent);
  }
  async logout(dto: RefreshDriverTokenDto): Promise<void> {
    await this.repository.revokeRefreshToken(this.tokenService.hashRefreshToken(dto.refreshToken));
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
}
