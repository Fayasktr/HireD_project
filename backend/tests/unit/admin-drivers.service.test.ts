import { describe, it, expect, beforeEach, vi } from 'vitest';
import argon2 from 'argon2';
import { AdminDriversService } from '../../src/modules/admin-drivers/services/admin-drivers.service.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import { DriverStatus, AdminDriverEntity } from '../../src/modules/admin-drivers/types/admin-drivers.types.js';
import { DuplicateError, ConflictError } from '../../src/shared/errors/app.error.js';

describe('AdminDriversService Unit Tests', () => {
  let repository: InMemoryAdminDriversRepository;
  let service: AdminDriversService;

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    service = new AdminDriversService(repository);
  });

  describe('Driver Registration Happy Path', () => {
    it('should successfully register a driver with minimal required fields', async () => {
      const dto = {
        fullName: 'Ramesh Patel',
        phone: '+919876543210',
      };

      const result = await service.registerDriver(dto);

      expect(result).toBeDefined();
      expect(result.temporaryPassword).toMatch(/^Drv@[0-9A-F]{8}!$/);
      expect(result.driver).toBeDefined();
      expect(result.driver.id).toBeDefined();
      expect(result.driver.fullName).toBe('Ramesh Patel');
      expect(result.driver.phone).toBe('+919876543210');
      expect(result.driver.email).toBeNull();
      expect(result.driver.status).toBe(DriverStatus.PENDING_ONBOARDING);
      expect(result.driver.driverCode).toMatch(/^DRV-\d{8}-[0-9A-F]{4}$/);

      // Verify passwordHash is NOT leaked in the returned DTO
      expect((result.driver as any).passwordHash).toBeUndefined();

      // Verify the persisted record in repository has valid Argon2id hash
      const persisted = await repository.findByPhone('+919876543210');
      expect(persisted).not.toBeNull();
      expect(persisted!.status).toBe(DriverStatus.PENDING_ONBOARDING);
      const isPasswordValid = await argon2.verify(
        persisted!.passwordHash,
        result.temporaryPassword
      );
      expect(isPasswordValid).toBe(true);
    });

    it('should successfully register a driver with all fields and normalize casing/trimming', async () => {
      const dto = {
        fullName: '  Priya Sharma  ',
        phone: '  +919123456789  ',
        email: '  Priya.Sharma@Example.COM  ',
        district: '  Ernakulam  ',
        pincode: '  682001  ',
        locality: '  Kaloor  ',
        vehicleType: '  Hatchback  ',
        vehicleNumber: '  KL07CD5678  ',
        vehicleModel: '  Hyundai i20  ',
      };

      const result = await service.registerDriver(dto);

      expect(result.driver.fullName).toBe('Priya Sharma');
      expect(result.driver.phone).toBe('+919123456789');
      expect(result.driver.email).toBe('priya.sharma@example.com');
      expect(result.driver.district).toBe('Ernakulam');
      expect(result.driver.pincode).toBe('682001');
      expect(result.driver.locality).toBe('Kaloor');
      expect(result.driver.vehicleType).toBe('Hatchback');
      expect(result.driver.vehicleNumber).toBe('KL07CD5678');
      expect(result.driver.vehicleModel).toBe('Hyundai i20');
      expect(result.driver.status).toBe(DriverStatus.PENDING_ONBOARDING);
    });
  });

  describe('Uniqueness Invariants Enforcement', () => {
    it('should throw DuplicateError if phone number already exists', async () => {
      await repository.createDriver({
        driverCode: 'DRV-20261021-AAAA',
        fullName: 'Existing Driver',
        phone: '+919876543210',
        email: null,
        passwordHash: 'dummy-hash',
        status: DriverStatus.ACTIVE,
        district: null,
        pincode: null,
        locality: null,
        vehicleType: null,
        vehicleNumber: null,
        vehicleModel: null,
      });

      const dto = {
        fullName: 'Duplicate Driver',
        phone: '+919876543210',
      };

      await expect(service.registerDriver(dto)).rejects.toThrow(DuplicateError);
      await expect(service.registerDriver(dto)).rejects.toThrow(
        "Driver with phone '+919876543210' already exists"
      );
    });

    it('should throw DuplicateError if email already exists', async () => {
      await repository.createDriver({
        driverCode: 'DRV-20261021-BBBB',
        fullName: 'Existing Driver',
        phone: '+919888888888',
        email: 'duplicate@domain.com',
        passwordHash: 'dummy-hash',
        status: DriverStatus.ACTIVE,
        district: null,
        pincode: null,
        locality: null,
        vehicleType: null,
        vehicleNumber: null,
        vehicleModel: null,
      });

      const dto = {
        fullName: 'Duplicate Email Driver',
        phone: '+919777777777',
        email: 'DUPLICATE@DOMAIN.COM', // casing variation
      };

      await expect(service.registerDriver(dto)).rejects.toThrow(DuplicateError);
      await expect(service.registerDriver(dto)).rejects.toThrow(
        "Driver with email 'duplicate@domain.com' already exists"
      );
    });
  });

  describe('Collision-Resistant Driver Code Generation', () => {
    it('should retry and generate a unique driverCode when initial candidates collide', async () => {
      let callCount = 0;
      const originalFindByDriverCode = repository.findByDriverCode.bind(repository);

      vi.spyOn(repository, 'findByDriverCode').mockImplementation(async (code: string) => {
        callCount++;
        if (callCount < 3) {
          // Simulate collision on first 2 attempts
          return new AdminDriverEntity({
            id: 'collided-id',
            driverCode: code,
            fullName: 'Collision Driver',
            email: null,
            phone: '+919000000000',
            passwordHash: 'hash',
            status: DriverStatus.ACTIVE,
            district: null,
            pincode: null,
            locality: null,
            vehicleType: null,
            vehicleNumber: null,
            vehicleModel: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          });
        }
        return originalFindByDriverCode(code);
      });

      const code = await service.generateDriverCode();

      expect(callCount).toBe(3);
      expect(code).toMatch(/^DRV-\d{8}-[0-9A-F]{4}$/);
    });

    it('should throw ConflictError if 5 consecutive driverCode candidates collide', async () => {
      vi.spyOn(repository, 'findByDriverCode').mockResolvedValue(
        new AdminDriverEntity({
          id: 'collided-id',
          driverCode: 'DRV-COLLIDED',
          fullName: 'Collision Driver',
          email: null,
          phone: '+919000000000',
          passwordHash: 'hash',
          status: DriverStatus.ACTIVE,
          district: null,
          pincode: null,
          locality: null,
          vehicleType: null,
          vehicleNumber: null,
          vehicleModel: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );

      await expect(service.generateDriverCode()).rejects.toThrow(ConflictError);
      await expect(service.generateDriverCode()).rejects.toThrow(
        'Unable to generate unique driverCode after maximum attempts'
      );
    });
  });

  describe('Temporary Password Generation Invariants', () => {
    it('should generate distinct passwords meeting complexity criteria', () => {
      const pwd1 = service.generateTemporaryPassword();
      const pwd2 = service.generateTemporaryPassword();

      expect(pwd1).not.toBe(pwd2);
      expect(pwd1.startsWith('Drv@')).toBe(true);
      expect(pwd1.endsWith('!')).toBe(true);
      expect(pwd1.length).toBe(13); // Drv@ (4) + 8 hex + ! (1) = 13
    });
  });
});
