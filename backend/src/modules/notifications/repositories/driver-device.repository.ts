import { DriverDevicePlatform, PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../../shared/database/prisma.js';

export interface ActiveDriverDeviceRecord {
  id: string;
  driverId: string;
  fcmToken: string;
  platform: DriverDevicePlatform;
}

export interface IDriverDeviceRepository {
  findActiveDevicesByDriverId(driverId: string): Promise<ActiveDriverDeviceRecord[]>;
  findActiveDevicesByDriverIds(driverIds: string[]): Promise<ActiveDriverDeviceRecord[]>;
  deactivateDevice(fcmToken: string): Promise<void>;
  deactivateByTokens(tokens: string[]): Promise<void>;
}

export class PrismaDriverDeviceRepository implements IDriverDeviceRepository {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async findActiveDevicesByDriverId(driverId: string): Promise<ActiveDriverDeviceRecord[]> {
    return this.db.driverDevice.findMany({
      where: { driverId, isActive: true },
      select: {
        id: true,
        driverId: true,
        fcmToken: true,
        platform: true,
      },
    });
  }

  async findActiveDevicesByDriverIds(driverIds: string[]): Promise<ActiveDriverDeviceRecord[]> {
    if (driverIds.length === 0) return [];
    return this.db.driverDevice.findMany({
      where: { driverId: { in: driverIds }, isActive: true },
      select: {
        id: true,
        driverId: true,
        fcmToken: true,
        platform: true,
      },
    });
  }

  async deactivateDevice(fcmToken: string): Promise<void> {
    await this.db.driverDevice.updateMany({
      where: { fcmToken },
      data: { isActive: false },
    });
  }

  async deactivateByTokens(tokens: string[]): Promise<void> {
    if (tokens.length === 0) return;
    await this.db.driverDevice.updateMany({
      where: { fcmToken: { in: tokens } },
      data: { isActive: false },
    });
  }
}
