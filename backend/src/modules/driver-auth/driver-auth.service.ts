import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { twilioClient } from '../../config/twilio.config.js';
import { env } from '../../config/env.config.js';
import { ConflictError } from '../../shared/errors/app.error.js';
import { IDriverAuthRepository } from './driver-auth.repository.js';
import { DriverRegistrationResult, RegisterDriverDto, VerifyOtpDto } from './driver-auth.types.js';
import { OnboardingTokenIssuer, onboardingTokenService } from '../driver-onboarding/onboarding-token.service.js';

export interface IDriverAuthService { sendOtp(phone: string): Promise<void>; verifyOtp(dto: VerifyOtpDto): Promise<void>; register(dto: RegisterDriverDto): Promise<DriverRegistrationResult>; }
export class DriverAuthService implements IDriverAuthService {
  constructor(private readonly repository: IDriverAuthRepository, private readonly tokenIssuer: OnboardingTokenIssuer = onboardingTokenService) { }
  async sendOtp(phone: string): Promise<void> {
    // Twilio sends the OTP by SMS.
    await twilioClient.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID).verifications.create({ to: phone.trim(), channel: 'sms' });
  }
  async verifyOtp(dto: VerifyOtpDto): Promise<void> {
    const check = await twilioClient.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID).verificationChecks.create({ to: dto.phone.trim(), code: dto.otp });
    if (check.status !== 'approved') throw new ConflictError('Invalid or expired phone OTP');
  }
  async register(dto: RegisterDriverDto): Promise<DriverRegistrationResult> {
    // Twilio confirms that the OTP is correct.
    const check = await twilioClient.verify.v2.services(env.TWILIO_VERIFY_SERVICE_SID).verificationChecks.create({ to: dto.phone.trim(), code: dto.otp });
    if (check.status !== 'approved') throw new ConflictError('Invalid or expired phone OTP');
    // Normalize contact details before checking for duplicates.
    const email = dto.email.toLowerCase().trim(); const phone = dto.phone.trim();
    if (await this.repository.findByEmailOrPhone(email, phone)) throw new ConflictError('A driver with this email or phone already exists');
    // Argon2id protects passwords against modern cracking hardware.
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const driver = await this.repository.createDriver({ ...dto, email, phone, passwordHash, driverCode: `DRV-${randomUUID().slice(0, 8).toUpperCase()}` });
    return { driverId: driver.id, status: 'PENDING', nextStep: 'UPLOAD_DOCUMENTS', onboardingToken: await this.tokenIssuer.issue(driver.id) };
  }
}
