import { PrismaClient } from '@prisma/client';

export interface DriverDeviceToken {
  id: string;
  fcmToken: string;
}

export interface IDriverDeviceRepository {
  findActiveTokens(driverId: string): Promise<DriverDeviceToken[]>;
  deleteByFcmToken(fcmToken: string): Promise<void>;
  pruneStaleDevices(cutoff: Date): Promise<number>;
}

export class PrismaDriverDeviceRepository implements IDriverDeviceRepository {
  constructor(private readonly prisma: PrismaClient) {}
  private get db(): any { return this.prisma as any; }

  async findActiveTokens(driverId: string): Promise<DriverDeviceToken[]> {
    return this.db.driverDevice.findMany({
      where: { driverId, isActive: true },
      select: { id: true, fcmToken: true },
    });
  }

  async deleteByFcmToken(fcmToken: string): Promise<void> {
    await this.db.driverDevice.deleteMany({ where: { fcmToken } });
  }

  async pruneStaleDevices(cutoff: Date): Promise<number> {
    const result = await this.db.driverDevice.deleteMany({
      where: { lastSeenAt: { lt: cutoff } },
    });
    return result.count;
  }
}
