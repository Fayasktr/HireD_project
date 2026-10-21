/**
 * ==============================================================================
 * In-Memory Test Double for IAdminDriversRepository
 * File: tests/helpers/in-memory-admin-drivers.repository.ts
 *
 * Implements Liskov Substitution Principle (LSP) for fast, isolated testing.
 * ==============================================================================
 */

import { randomUUID } from 'node:crypto';
import {
  AdminDriverEntity,
  CreateDriverPersistenceInput,
  IAdminDriversRepository,
} from '../../src/modules/admin-drivers/types/admin-drivers.types.js';
import { DuplicateError } from '../../src/shared/errors/app.error.js';

export class InMemoryAdminDriversRepository implements IAdminDriversRepository {
  public drivers = new Map<string, AdminDriverEntity>();

  public async findByPhone(phone: string): Promise<AdminDriverEntity | null> {
    for (const driver of this.drivers.values()) {
      if (driver.phone === phone) {
        return driver;
      }
    }
    return null;
  }

  public async findByEmail(email: string): Promise<AdminDriverEntity | null> {
    const target = email.toLowerCase().trim();
    for (const driver of this.drivers.values()) {
      if (driver.email && driver.email.toLowerCase() === target) {
        return driver;
      }
    }
    return null;
  }

  public async findByDriverCode(driverCode: string): Promise<AdminDriverEntity | null> {
    for (const driver of this.drivers.values()) {
      if (driver.driverCode === driverCode) {
        return driver;
      }
    }
    return null;
  }

  public async createDriver(data: CreateDriverPersistenceInput): Promise<AdminDriverEntity> {
    for (const driver of this.drivers.values()) {
      if (driver.phone === data.phone) {
        throw new DuplicateError('Driver', 'phone', data.phone);
      }
      if (data.email && driver.email && driver.email.toLowerCase() === data.email.toLowerCase()) {
        throw new DuplicateError('Driver', 'email', data.email);
      }
      if (driver.driverCode === data.driverCode) {
        throw new DuplicateError('Driver', 'driverCode', data.driverCode);
      }
    }

    const id = randomUUID();
    const entity = new AdminDriverEntity({
      id,
      driverCode: data.driverCode,
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      passwordHash: data.passwordHash,
      status: data.status,
      district: data.district,
      pincode: data.pincode,
      locality: data.locality,
      vehicleType: data.vehicleType,
      vehicleNumber: data.vehicleNumber,
      vehicleModel: data.vehicleModel,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.drivers.set(id, entity);
    return entity;
  }
}
