import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../../shared/database/prisma.js';

export interface ActiveCompanyDeviceRecord {
  id: string;
  companyId: string;
  fcmToken: string;
  platform: string;
}

export interface ICompanyDeviceRepository {
  upsertDevice(companyId: string, fcmToken: string, platform?: string): Promise<void>;
  findActiveDevicesByCompanyId(companyId: string): Promise<ActiveCompanyDeviceRecord[]>;
  deactivateDevice(fcmToken: string, companyId?: string): Promise<void>;
  deactivateByTokens(tokens: string[]): Promise<void>;
}

export class PrismaCompanyDeviceRepository implements ICompanyDeviceRepository {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  async upsertDevice(companyId: string, fcmToken: string, platform = 'WEB'): Promise<void> {
    const normalizedPlatform = platform.trim().toUpperCase().slice(0, 32) || 'WEB';
    await this.db.companyDevice.upsert({
      where: { fcmToken },
      create: {
        companyId,
        fcmToken,
        platform: normalizedPlatform,
        isActive: true,
        lastSeen: new Date(),
      },
      update: {
        companyId,
        platform: normalizedPlatform,
        isActive: true,
        lastSeen: new Date(),
      },
    });
  }

  async findActiveDevicesByCompanyId(companyId: string): Promise<ActiveCompanyDeviceRecord[]> {
    return this.db.companyDevice.findMany({
      where: { companyId, isActive: true },
      select: {
        id: true,
        companyId: true,
        fcmToken: true,
        platform: true,
      },
    });
  }

  async deactivateDevice(fcmToken: string, companyId?: string): Promise<void> {
    await this.db.companyDevice.updateMany({
      where: companyId ? { fcmToken, companyId } : { fcmToken },
      data: { isActive: false },
    });
  }

  async deactivateByTokens(tokens: string[]): Promise<void> {
    if (tokens.length === 0) return;
    await this.db.companyDevice.updateMany({
      where: { fcmToken: { in: tokens } },
      data: { isActive: false },
    });
  }
}
