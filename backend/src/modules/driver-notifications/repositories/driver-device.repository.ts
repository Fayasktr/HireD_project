import { PrismaClient } from '@prisma/client';

export interface DriverDeviceToken {
  id: string;
  fcmToken: string;
}

export interface ActiveDriverRecipient {
  id: string;
  name: string;
  email: string | null;
  phone: string;
  deviceCount: number;
}

export interface IDriverDeviceRepository {
  findActiveTokens(driverId: string): Promise<DriverDeviceToken[]>;
  findActiveDriverRecipients(): Promise<ActiveDriverRecipient[]>;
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

  async findActiveDriverRecipients(): Promise<ActiveDriverRecipient[]> {
    const drivers = await this.db.driver.findMany({
      where: { status: 'ACTIVE' },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        devices: { where: { isActive: true }, select: { id: true } },
      },
      orderBy: { fullName: 'asc' },
    });
    return drivers.map((driver: any) => ({
      id: driver.id,
      name: driver.fullName,
      email: driver.email,
      phone: driver.phone,
      deviceCount: driver.devices.length,
    }));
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
