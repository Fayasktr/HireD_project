import { describe, expect, it, vi } from 'vitest';
import { ConflictError, NotFoundError } from '../src/shared/errors/app.error.js';
import { IDriverVehicleCapabilitiesRepository } from '../src/modules/driver-details/repositories/driver-vehicle-capabilities.repository.js';
import { DriverVehicleCapabilitiesService } from '../src/modules/driver-details/services/driver-vehicle-capabilities.service.js';

function makeRepository(
  overrides: Partial<IDriverVehicleCapabilitiesRepository> = {},
): IDriverVehicleCapabilitiesRepository {
  return {
    findCapabilitiesById: vi.fn().mockResolvedValue({
      id: 'driver-1',
      status: 'ACTIVE',
      vehicleTypes: ['CAR'],
      fuelTypes: ['FUEL'],
      gearTypes: ['MANUAL'],
    }),
    patchCapabilities: vi.fn(),
    ...overrides,
  };
}

describe('DriverVehicleCapabilitiesService', () => {
  it('returns capabilities for an active driver', async () => {
    const service = new DriverVehicleCapabilitiesService(makeRepository());
    await expect(service.get('driver-1')).resolves.toEqual({
      vehicleTypes: ['CAR'],
      fuelTypes: ['FUEL'],
      gearTypes: ['MANUAL'],
    });
  });

  it('patches capabilities for an active driver', async () => {
    const repository = makeRepository();
    const service = new DriverVehicleCapabilitiesService(repository);

    await service.patch('driver-1', { fuelTypes: ['ELECTRIC'] });

    expect(repository.patchCapabilities).toHaveBeenCalledWith('driver-1', {
      fuelTypes: ['ELECTRIC'],
    });
  });

  it('rejects get when the driver is not active', async () => {
    const repository = makeRepository({
      findCapabilitiesById: vi.fn().mockResolvedValue({
        id: 'driver-1',
        status: 'PENDING_ONBOARDING',
        vehicleTypes: [],
        fuelTypes: [],
        gearTypes: [],
      }),
    });
    const service = new DriverVehicleCapabilitiesService(repository);

    await expect(service.get('driver-1')).rejects.toBeInstanceOf(ConflictError);
  });

  it('rejects patch when the driver is not found', async () => {
    const repository = makeRepository({
      findCapabilitiesById: vi.fn().mockResolvedValue(null),
    });
    const service = new DriverVehicleCapabilitiesService(repository);

    await expect(service.patch('missing', { fuelTypes: ['FUEL'] })).rejects.toBeInstanceOf(
      NotFoundError,
    );
  });
});
