import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../../shared/database/prisma';

export interface ActiveAdminDeviceRecord {
  id: string;
  userId: string;
  fcmToken: string;
  platform: string;
}

export interface IAdminDeviceRepository {
  upsertDevice(userId: string, fcmToken: string, platform?: string): Promise<void>;
  findActiveDevicesByUserId(userId: string): Promise<ActiveAdminDeviceRecord[]>;
  deactivateDevice(fcmToken: string, userId?: string): Promise<void>;
  deactivateByTokens(tokens: string[]): Promise<void>;
}

export class PrismaAdminDeviceRepository implements IAdminDeviceRepository {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async upsertDevice(userId: string, fcmToken: string, platform = 'WEB'): Promise<void> {
    const normalizedPlatform = platform.trim().toUpperCase().slice(0, 32) || 'WEB';
    await this.db.adminDevice.upsert({
      where: { fcmToken },
      create: {
        userId,
        fcmToken,
        platform: normalizedPlatform,
        isActive: true,
        lastSeen: new Date(),
      },
      update: {
        userId,
        platform: normalizedPlatform,
        isActive: true,
        lastSeen: new Date(),
      },
    });
  }

  async findActiveDevicesByUserId(userId: string): Promise<ActiveAdminDeviceRecord[]> {
    return this.db.adminDevice.findMany({
      where: { userId, isActive: true },
      select: {
        id: true,
        userId: true,
        fcmToken: true,
        platform: true,
      },
    });
  }

  async deactivateDevice(fcmToken: string, userId?: string): Promise<void> {
    await this.db.adminDevice.updateMany({
      where: userId ? { fcmToken, userId } : { fcmToken },
      data: { isActive: false },
    });
  }

  async deactivateByTokens(tokens: string[]): Promise<void> {
    if (tokens.length === 0) return;
    await this.db.adminDevice.updateMany({
      where: { fcmToken: { in: tokens } },
      data: { isActive: false },
    });
  }
}
