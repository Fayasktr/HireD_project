import { ConflictError, NotFoundError } from '../../../shared/errors/app.error.js';
import {
  DriverVehicleCapabilities,
  PatchDriverVehicleDto,
} from '../../driver-onboarding/types/driver-onboarding.types.js';
import { IDriverVehicleCapabilitiesRepository } from '../repositories/driver-vehicle-capabilities.repository.js';

/** Post-login vehicle capability reads and partial updates (access-token flows). */
export interface IDriverVehicleCapabilitiesService {
  get(driverId: string): Promise<DriverVehicleCapabilities>;
  patch(driverId: string, dto: PatchDriverVehicleDto): Promise<void>;
}

export class DriverVehicleCapabilitiesService implements IDriverVehicleCapabilitiesService {
  constructor(private readonly repository: IDriverVehicleCapabilitiesRepository) {}

  async get(driverId: string): Promise<DriverVehicleCapabilities> {
    const driver = await this.requireActiveDriver(driverId);
    return {
      vehicleTypes: driver.vehicleTypes,
      fuelTypes: driver.fuelTypes,
      gearTypes: driver.gearTypes,
    };
  }

  async patch(driverId: string, dto: PatchDriverVehicleDto): Promise<void> {
    await this.requireActiveDriver(driverId);
    await this.repository.patchCapabilities(driverId, dto);
  }

  private async requireActiveDriver(driverId: string) {
    const driver = await this.repository.findCapabilitiesById(driverId);
    if (!driver) throw new NotFoundError('Driver', driverId);
    if (driver.status !== 'ACTIVE') {
      throw new ConflictError(
        'Vehicle capabilities can only be viewed or updated after your account is approved.',
      );
    }
    return driver;
  }
}
