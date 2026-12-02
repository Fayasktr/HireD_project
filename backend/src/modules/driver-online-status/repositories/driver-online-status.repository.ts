import { PrismaClient } from '@prisma/client';
import {
  DriverOnlineStatusRecord,
  DriverOnlineStatusResponse,
  IDriverOnlineStatusRepository,
} from '../types/driver-online-status.types';

export class PrismaDriverOnlineStatusRepository implements IDriverOnlineStatusRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(driverId: string): Promise<DriverOnlineStatusRecord | null> {
    return this.prisma.driver.findUnique({
      where: { id: driverId },
      select: { id: true, status: true, isOnline: true },
    });
  }

  async findOfflineGuard(driverId: string): Promise<{ hasOngoingTrip: boolean } | null> {
    const [driver] = await this.prisma.$queryRaw<Array<{ hasOngoingTrip: boolean }>>`
      SELECT EXISTS (
        SELECT 1 FROM trips WHERE driver_id = drivers.id AND status = 'ONGOING'
      ) AS "hasOngoingTrip"
      FROM drivers WHERE id = ${driverId}::uuid
    `;
    return driver ?? null;
  }

  async updateOnlineStatus(driverId: string, isOnline: boolean): Promise<DriverOnlineStatusResponse> {
    const updated = await this.prisma.driver.update({
      where: { id: driverId },
      data: { isOnline },
      select: { isOnline: true },
    });
    return { isOnline: updated.isOnline };
  }
}
