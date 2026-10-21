/**
 * ==============================================================================
 * Prisma Admin Drivers Repository Adapter
 * File: src/modules/admin-drivers/repositories/admin-drivers.repository.ts
 *
 * Implements IAdminDriversRepository for PostgreSQL via Prisma ORM.
 * Strictly encapsulates all database access and Prisma queries.
 * ==============================================================================
 */

import { PrismaClient } from '@prisma/client';
import {
  AdminDriverEntity,
  CreateDriverPersistenceInput,
  DriverStatus,
  IAdminDriversRepository,
} from '../types/admin-drivers.types.js';
import { DuplicateError } from '../../../shared/errors/app.error.js';

export class PrismaAdminDriversRepository implements IAdminDriversRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private get db(): any {
    return this.prisma as any;
  }

  private mapToEntity(record: any): AdminDriverEntity {
    return new AdminDriverEntity({
      id: record.id,
      driverCode: record.driverCode,
      fullName: record.fullName,
      email: record.email,
      phone: record.phone,
      passwordHash: record.passwordHash,
      district: record.district,
      pincode: record.pincode,
      locality: record.locality,
      vehicleType: record.vehicleType,
      vehicleNumber: record.vehicleNumber,
      vehicleModel: record.vehicleModel,
      status: record.status as DriverStatus,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  public async findByPhone(phone: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findUnique({
      where: { phone },
    });
    return record ? this.mapToEntity(record) : null;
  }

  public async findByEmail(email: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findUnique({
      where: { email },
    });
    return record ? this.mapToEntity(record) : null;
  }

  public async findByDriverCode(driverCode: string): Promise<AdminDriverEntity | null> {
    const record = await this.db.driver.findUnique({
      where: { driverCode },
    });
    return record ? this.mapToEntity(record) : null;
  }

  public async createDriver(data: CreateDriverPersistenceInput): Promise<AdminDriverEntity> {
    try {
      const record = await this.db.driver.create({
        data: {
          driverCode: data.driverCode,
          fullName: data.fullName,
          email: data.email,
          phone: data.phone,
          passwordHash: data.passwordHash,
          district: data.district,
          pincode: data.pincode,
          locality: data.locality,
          vehicleType: data.vehicleType,
          vehicleNumber: data.vehicleNumber,
          vehicleModel: data.vehicleModel,
          status: data.status,
        },
      });

      return this.mapToEntity(record);
    } catch (error: any) {
      if (error?.code === 'P2002') {
        const target = Array.isArray(error.meta?.target) ? error.meta.target.join(', ') : 'field';
        throw new DuplicateError('Driver', target, 'unique constraint violated');
      }
      throw error;
    }
  }
}
