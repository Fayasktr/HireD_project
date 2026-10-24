import { PrismaClient } from '@prisma/client';
import {
  DriverOnlineStatusRecord,
  DriverOnlineStatusResponse,
  IDriverOnlineStatusRepository,
} from '../types/driver-online-status.types.js';

export class PrismaDriverOnlineStatusRepository implements IDriverOnlineStatusRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(driverId: string): Promise<DriverOnlineStatusRecord | null> {
    return this.prisma.driver.findUnique({
      where: { id: driverId },
      select: { id: true, status: true, isOnline: true },
    });
  }

  async hasOngoingTrip(driverId: string): Promise<boolean> {
    const trip = await this.prisma.trip.findFirst({
      where: { driverId, status: 'ONGOING' },
      select: { id: true },
    });
    return trip !== null;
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
