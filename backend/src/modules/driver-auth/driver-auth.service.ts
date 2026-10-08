import argon2 from 'argon2';
import { randomInt, randomUUID } from 'node:crypto';
import { ConflictError } from '../../shared/errors/app.error.js';
import { IDriverAuthRepository } from './driver-auth.repository.js';
import { DriverRegistrationResult, RegisterDriverDto } from './driver-auth.types.js';

export interface IDriverAuthService { register(dto: RegisterDriverDto): Promise<DriverRegistrationResult>; }
export class DriverAuthService implements IDriverAuthService {
  constructor(private readonly repository: IDriverAuthRepository) { }
  async register(dto: RegisterDriverDto): Promise<DriverRegistrationResult> {
    // Normalize contact details before checking for duplicates.
    const email = dto.email.toLowerCase().trim(); const phone = dto.phone.trim();
    if (await this.repository.findByEmailOrPhone(email, phone)) throw new ConflictError('A driver with this email or phone already exists');
    // Argon2id protects passwords against modern cracking hardware.
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const driver = await this.repository.createDriver({ ...dto, email, phone, passwordHash, driverCode: `DRV-${randomUUID().slice(0, 8).toUpperCase()}` });
    // Store only a hash of the OTP. The plain code is sent by the SMS layer.
    const otp = randomInt(100000, 1000000).toString();
    await this.repository.createOtp(driver.id, await argon2.hash(otp, { type: argon2.argon2id }), new Date(Date.now() + 5 * 60 * 1000));
    return { driverId: driver.id, status: 'PENDING', nextStep: 'VERIFY_OTP' };
  }
}
