/**
 * ==============================================================================
 * Admin Drivers Service: Business Logic Layer (S in MVCS)
 * File: src/modules/admin-drivers/services/admin-drivers.service.ts
 *
 * Enforces business invariants: phone/email uniqueness, temporary password generation,
 * Argon2id hashing, collision-resistant code generation, and PENDING_ONBOARDING status.
 * Adheres strictly to Section 4.5 of adm-007-walk-in-driver-blueprint.md.
 * ==============================================================================
 */

import crypto from 'node:crypto';
import argon2 from 'argon2';
import {
  AdminDriverEntity,
  CreateAdminDriverDto,
  CreateAdminDriverResult,
  DriverStatus,
  IAdminDriversRepository,
  IAdminDriversService,
} from '../types/admin-drivers.types.js';
import { DuplicateError, ConflictError } from '../../../shared/errors/app.error.js';
import { logger } from '../../../shared/utils/logger.util.js';

export class AdminDriversService implements IAdminDriversService {
  constructor(private readonly repository: IAdminDriversRepository) {}

  /**
   * Generates a cryptographically strong temporary password.
   * Format: Drv@<8HexChars>! (contains uppercase, lowercase, numbers, special chars)
   */
  public generateTemporaryPassword(): string {
    const randomHex = crypto.randomBytes(4).toString('hex').toUpperCase();
    return `Drv@${randomHex}!`;
  }

  /**
   * Generates collision-resistant driverCode: DRV-YYYYMMDD-XXXX (max 5 retries)
   */
  public async generateDriverCode(): Promise<string> {
    const now = new Date();
    const yyyy = now.getUTCFullYear();
    const mm = String(now.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(now.getUTCDate()).padStart(2, '0');
    const datePrefix = `${yyyy}${mm}${dd}`;

    const maxAttempts = 5;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const randomSuffix = crypto.randomBytes(2).toString('hex').toUpperCase();
      const candidateCode = `DRV-${datePrefix}-${randomSuffix}`;

      const existing = await this.repository.findByDriverCode(candidateCode);
      if (!existing) {
        return candidateCode;
      }

      logger.warn(
        { candidateCode, attempt },
        'Collision detected during driverCode generation. Retrying candidate code...'
      );
    }

    throw new ConflictError(
      'Unable to generate unique driverCode after maximum attempts. Please try again.'
    );
  }

  /**
   * Registers walk-in driver and returns sanitized entity alongside temporary password
   */
  public async registerDriver(dto: CreateAdminDriverDto): Promise<CreateAdminDriverResult> {
    const normalizedPhone = dto.phone.trim();
    const normalizedEmail = dto.email ? dto.email.trim().toLowerCase() : null;

    // 1. Phone Uniqueness Check (Invariant 1)
    const existingPhone = await this.repository.findByPhone(normalizedPhone);
    if (existingPhone) {
      throw new DuplicateError('Driver', 'phone', normalizedPhone);
    }

    // 2. Email Uniqueness Check (Invariant 2)
    if (normalizedEmail) {
      const existingEmail = await this.repository.findByEmail(normalizedEmail);
      if (existingEmail) {
        throw new DuplicateError('Driver', 'email', normalizedEmail);
      }
    }

    // 3. Collision-resistant driverCode generation (Invariant 3)
    const driverCode = await this.generateDriverCode();

    // 4. Generate temporary password & hash with Argon2id (Invariant 4)
    const temporaryPassword = this.generateTemporaryPassword();
    const passwordHash = await argon2.hash(temporaryPassword, {
      type: argon2.argon2id,
    });

    // 5. Persist driver with PENDING_ONBOARDING status (Invariant 5)
    const driverEntity: AdminDriverEntity = await this.repository.createDriver({
      driverCode,
      fullName: dto.fullName.trim(),
      email: normalizedEmail,
      phone: normalizedPhone,
      passwordHash,
      status: DriverStatus.PENDING_ONBOARDING,
      district: dto.district?.trim() || null,
      pincode: dto.pincode?.trim() || null,
      locality: dto.locality?.trim() || null,
      vehicleType: dto.vehicleType?.trim() || null,
      vehicleNumber: dto.vehicleNumber?.trim() || null,
      vehicleModel: dto.vehicleModel?.trim() || null,
    });

    logger.info(
      {
        driverId: driverEntity.id,
        driverCode: driverEntity.driverCode,
        phone: driverEntity.phone,
        status: driverEntity.status,
      },
      'Walk-in driver manually registered by administrator'
    );

    return {
      driver: driverEntity.toJSON(),
      temporaryPassword,
    };
  }
}
