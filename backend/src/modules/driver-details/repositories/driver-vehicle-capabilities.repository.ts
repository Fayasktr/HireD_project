import { PrismaClient } from '@prisma/client';
import {
  DriverFuelCapability,
  DriverGearCapability,
  DriverVehicleCapability,
  PatchDriverVehicleDto,
} from '@/modules/driver-onboarding/types/driver-onboarding.types.js';

export interface DriverVehicleCapabilitiesRecord {
  id: string;
  status: 'PENDING_ONBOARDING' | 'PENDING_REVIEW' | 'ACTIVE' | 'SUSPENDED';
  vehicleTypes: DriverVehicleCapability[];
  fuelTypes: DriverFuelCapability[];
  gearTypes: DriverGearCapability[];
}

/** Narrow persistence port for logged-in vehicle capability reads/writes. */
export interface IDriverVehicleCapabilitiesRepository {
  findCapabilitiesById(driverId: string): Promise<DriverVehicleCapabilitiesRecord | null>;
  patchCapabilities(driverId: string, dto: PatchDriverVehicleDto): Promise<void>;
}

export class PrismaDriverVehicleCapabilitiesRepository
  implements IDriverVehicleCapabilitiesRepository
{
  constructor(private readonly prisma: PrismaClient) {}

  private get db(): any {
    return this.prisma as any;
  }

  async findCapabilitiesById(driverId: string): Promise<DriverVehicleCapabilitiesRecord | null> {
    return this.db.driver.findUnique({
      where: { id: driverId },
      select: {
        id: true,
        status: true,
        vehicleTypes: true,
        fuelTypes: true,
        gearTypes: true,
      },
    });
  }

  async patchCapabilities(driverId: string, dto: PatchDriverVehicleDto): Promise<void> {
    await this.db.driver.update({
      where: { id: driverId },
      data: dto,
    });
  }
}
