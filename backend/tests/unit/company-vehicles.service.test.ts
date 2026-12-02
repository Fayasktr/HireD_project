import { describe, expect, it, vi } from 'vitest';
import type { ICompanyVehiclesRepository } from '../../src/modules/company-vehicles/repositories/company-vehicles.repository.js';
import { CompanyVehiclesService } from '../../src/modules/company-vehicles/services/company-vehicles.service.js';

describe('CompanyVehiclesService', () => {
  it('rejects deletion when the vehicle has an assigned or ongoing trip', async () => {
    const softDelete = vi.fn().mockResolvedValue('active_trip');
    const repository = { softDelete } as unknown as ICompanyVehiclesRepository;
    const service = new CompanyVehiclesService(repository);

    await expect(service.delete('company-id', 'vehicle-id'))
      .rejects.toThrow('Vehicle cannot be deleted while it has an assigned or ongoing trip');
    expect(softDelete).toHaveBeenCalledWith('company-id', 'vehicle-id');
  });

  it('still permits deleting a vehicle without an active trip', async () => {
    const softDelete = vi.fn().mockResolvedValue('deleted');
    const repository = { softDelete } as unknown as ICompanyVehiclesRepository;
    const service = new CompanyVehiclesService(repository);

    await expect(service.delete('company-id', 'vehicle-id')).resolves.toBeUndefined();
  });
});
