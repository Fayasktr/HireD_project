import argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { firebaseAuth } from '../../config/firebase.config.js';
import { ConflictError } from '../../shared/errors/app.error.js';
import { IDriverAuthRepository } from './driver-auth.repository.js';
import { DriverRegistrationResult, RegisterDriverDto } from './driver-auth.types.js';

export interface IDriverAuthService { register(dto: RegisterDriverDto): Promise<DriverRegistrationResult>; }
export class DriverAuthService implements IDriverAuthService {
  constructor(private readonly repository: IDriverAuthRepository) { }
  async register(dto: RegisterDriverDto): Promise<DriverRegistrationResult> {
    // Firebase confirms that the phone OTP was completed.
    const firebaseUser = await firebaseAuth.verifyIdToken(dto.firebaseIdToken);
    if (firebaseUser.phone_number !== dto.phone.trim()) throw new ConflictError('Firebase phone number does not match the registered phone');
    // Normalize contact details before checking for duplicates.
    const email = dto.email.toLowerCase().trim(); const phone = dto.phone.trim();
    if (await this.repository.findByEmailOrPhone(email, phone)) throw new ConflictError('A driver with this email or phone already exists');
    // Argon2id protects passwords against modern cracking hardware.
    const passwordHash = await argon2.hash(dto.password, { type: argon2.argon2id });
    const driver = await this.repository.createDriver({ ...dto, email, phone, passwordHash, driverCode: `DRV-${randomUUID().slice(0, 8).toUpperCase()}` });
    return { driverId: driver.id, status: 'PENDING', nextStep: 'UPLOAD_DOCUMENTS' };
  }
}
