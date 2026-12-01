import { randomUUID } from 'node:crypto';
import { DriverDevicePlatform } from '@prisma/client';
import { ConflictError, ForbiddenError, NotFoundError, UnauthorizedError } from '../../../shared/errors/app.error.js';
import { IPasswordHasher, argon2PasswordHasher } from '../../../shared/security/index.js';
import { DriverRecord, IDriverAuthRepository, REGISTRATION_CONTACT_CONFLICT } from '@modules/driver-auth/repositories/driver-auth.repository.js';
import { DriverLoginDto, DriverLogoutDto, DriverProfile, DriverRegistrationResult, DriverSessionResult, RefreshDriverTokenDto, RegisterDeviceTokenDto, RegisterDriverDto, ResetDriverPasswordDto, VerifyDriverPasswordResetOtpDto, VerifyOtpDto } from '../types/driver-auth.types.js';
import { OnboardingTokenIssuer, onboardingTokenService } from '../../driver-onboarding/services/onboarding-token.service.js';
import { DriverTokenService, driverTokenService } from './driver-token.service.js';
import { DriverPasswordResetService, IDriverPasswordResetService } from './driver-password-reset.service.js';
import { DriverRefreshTokenIssuer, DriverSessionIssuer, DriverSessionService } from './driver-session.service.js';
import { createPhoneOtpVerifier, IPhoneOtpVerifier } from './phone-otp.verifier.js';

export interface IDriverAuthService {
  sendOtp(phone: string): Promise<void>;
  verifyOtp(dto: VerifyOtpDto): Promise<void>;
  sendPasswordResetOtp(phone: string): Promise<void>;
  verifyPasswordResetOtp(dto: VerifyDriverPasswordResetOtpDto): Promise<{ resetToken: string }>;
  resetPassword(dto: ResetDriverPasswordDto): Promise<void>;
  register(dto: RegisterDriverDto): Promise<DriverRegistrationResult>;
  login(dto: DriverLoginDto, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult>;
  refresh(dto: RefreshDriverTokenDto, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult>;
  logout(dto: DriverLogoutDto): Promise<void>;
  registerDeviceToken(driverId: string, dto: RegisterDeviceTokenDto): Promise<void>;
  getProfile(driverId: string): Promise<DriverProfile>;
}

export class DriverAuthService implements IDriverAuthService {
  private readonly sessionIssuer: DriverSessionIssuer & DriverRefreshTokenIssuer;
  private readonly passwordResetService: IDriverPasswordResetService;

  constructor(
    private readonly repository: IDriverAuthRepository,
    private readonly tokenIssuer: OnboardingTokenIssuer = onboardingTokenService,
    private readonly tokenService: DriverTokenService = driverTokenService,
    private readonly otpVerifier: IPhoneOtpVerifier = createPhoneOtpVerifier(),
    private readonly passwordHasher: IPasswordHasher = argon2PasswordHasher,
    sessionIssuer?: DriverSessionIssuer & DriverRefreshTokenIssuer,
    passwordResetService?: IDriverPasswordResetService,
  ) {
    this.sessionIssuer = sessionIssuer ?? new DriverSessionService(repository, tokenService);
    this.passwordResetService = passwordResetService ?? new DriverPasswordResetService(
      repository,
      this.otpVerifier,
      passwordHasher,
    );
  }

  async sendOtp(phone: string): Promise<void> {
    const normalizedPhone = phone.trim();
    // Registration OTPs must not be sent to an already registered driver.
    if (await this.repository.findByPhone(normalizedPhone)) {
      throw new ConflictError('A driver with this phone already exists');
    }
    await this.otpVerifier.send(normalizedPhone);
  }

  async verifyOtp(dto: VerifyOtpDto): Promise<void> {
    await this.otpVerifier.check(dto.phone.trim(), dto.otp);
  }

  async sendPasswordResetOtp(phone: string): Promise<void> {
    return this.passwordResetService.sendOtp(phone);
  }

  async verifyPasswordResetOtp(dto: VerifyDriverPasswordResetOtpDto): Promise<{ resetToken: string }> {
    return this.passwordResetService.verifyOtp(dto);
  }

  async resetPassword(dto: ResetDriverPasswordDto): Promise<void> {
    return this.passwordResetService.resetPassword(dto);
  }

  async register(dto: RegisterDriverDto): Promise<DriverRegistrationResult> {
    await this.verifyOtp({ phone: dto.phone, otp: dto.otp });
    // Normalize contact details before checking for duplicates.
    const email = dto.email.toLowerCase().trim(); const phone = dto.phone.trim();
    if (await this.repository.isRegistrationContactInUse(email, phone)) {
      throw new ConflictError(REGISTRATION_CONTACT_CONFLICT);
    }
    // Argon2id protects passwords against modern cracking hardware.
    const passwordHash = await this.passwordHasher.hash(dto.password);
    const driver = await this.repository.createDriver({ ...dto, email, phone, passwordHash, driverCode: `DRV-${randomUUID().slice(0, 8).toUpperCase()}` });
    if (dto.fcmToken) {
      const platform = dto.platform?.toUpperCase() === 'IOS' ? DriverDevicePlatform.IOS : DriverDevicePlatform.ANDROID;
      await this.repository.upsertDriverDevice(driver.id, dto.fcmToken, platform);
    }
    const refreshToken = await this.sessionIssuer.issueRefreshToken(driver.id);
    return {
      driverId: driver.id,
      status: 'PENDING',
      nextStep: 'VEHICLE',
      onboardingToken: await this.tokenIssuer.issue(driver.id),
      refreshToken,
    };
  }

  async login(dto: DriverLoginDto, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult> {
    const driver = await this.repository.findByEmail(dto.email.toLowerCase().trim());
    if (!driver || !(await this.passwordHasher.verify(driver.passwordHash, dto.password))) throw new UnauthorizedError('Invalid email or password');
    if (driver.status === 'SUSPENDED') throw new ForbiddenError('Driver account is suspended');
    if (dto.fcmToken) {
      const platform = dto.platform?.toUpperCase() === 'IOS' ? DriverDevicePlatform.IOS : DriverDevicePlatform.ANDROID;
      await this.repository.upsertDriverDevice(driver.id, dto.fcmToken, platform);
    }
    return this.buildSession(driver, ipAddress, userAgent);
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
    return this.buildSession({ ...persistedToken.driver, passwordHash: '' }, ipAddress, userAgent);
  }

  async logout(dto: DriverLogoutDto): Promise<void> {
    await this.repository.revokeRefreshToken(this.tokenService.hashRefreshToken(dto.refreshToken));
    if (dto.fcmToken) {
      await this.repository.deactivateDriverDevice(dto.fcmToken);
    }
  }

  async registerDeviceToken(driverId: string, dto: RegisterDeviceTokenDto): Promise<void> {
    const platform = dto.platform?.toUpperCase() === 'IOS' ? DriverDevicePlatform.IOS : DriverDevicePlatform.ANDROID;
    await this.repository.upsertDriverDevice(driverId, dto.fcmToken, platform);
  }

  async getProfile(driverId: string): Promise<DriverProfile> {
    const driver = await this.repository.findProfileById(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    if (driver.status === 'SUSPENDED') throw new ForbiddenError('Driver account is suspended');
    return driver;
  }

  private async buildSession(driver: DriverRecord, ipAddress?: string, userAgent?: string): Promise<DriverSessionResult> {
    const { accessToken, refreshToken } = await this.sessionIssuer.issue(driver.id, driver.status, ipAddress, userAgent);
    const pendingOnboarding = driver.status === 'PENDING_ONBOARDING' || driver.status === 'PENDING_REVIEW';
    return {
      driver: { id: driver.id, phone: driver.phone, status: driver.status },
      accessToken,
      refreshToken,
      ...(pendingOnboarding ? { onboardingToken: await this.tokenIssuer.issue(driver.id) } : {}),
    };
  }
}
