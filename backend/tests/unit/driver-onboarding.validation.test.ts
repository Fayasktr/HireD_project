import { describe, expect, it } from 'vitest';
import { patchVehicleSchema, updateVehicleSchema } from '../../src/modules/driver-onboarding/validations/driver-onboarding.validation.js';

const validCapabilities = {
  vehicleTypes: ['CAR', 'TRAVELLER'],
  fuelTypes: ['ELECTRIC', 'FUEL'],
  gearTypes: ['MANUAL', 'AUTOMATIC'],
};

describe('driver onboarding vehicle validation', () => {
  it('accepts the supported capability constants', () => {
    expect(updateVehicleSchema.safeParse(validCapabilities).success).toBe(true);
  });

  it.each(['vehicleTypes', 'fuelTypes', 'gearTypes'] as const)('rejects an empty %s array', (field) => {
    expect(updateVehicleSchema.safeParse({ ...validCapabilities, [field]: [] }).success).toBe(false);
  });

  it.each([
    ['vehicleTypes', ['SUV']],
    ['vehicleTypes', ['LORRY']],
    ['vehicleTypes', ['BUS']],
    ['fuelTypes', ['DIESEL']],
    ['gearTypes', ['CVT']],
  ] as const)('rejects unknown %s values', (field, value) => {
    expect(updateVehicleSchema.safeParse({ ...validCapabilities, [field]: value }).success).toBe(false);
  });

  it('rejects the removed legacy request shape', () => {
    expect(updateVehicleSchema.safeParse({
      vehicleType: 'SUV_XL',
      vehicleNumber: 'KL-07-AB-1234',
      vehicleModel: 'Toyota Innova Crysta',
    }).success).toBe(false);
  });

  it('deduplicates repeated selections', () => {
    const result = updateVehicleSchema.parse({
      vehicleTypes: ['CAR', 'CAR'],
      fuelTypes: ['FUEL', 'FUEL'],
      gearTypes: ['MANUAL', 'MANUAL'],
    });

    expect(result).toEqual({ vehicleTypes: ['CAR'], fuelTypes: ['FUEL'], gearTypes: ['MANUAL'] });
  });

  it('accepts a partial capability update and rejects an empty request', () => {
    expect(patchVehicleSchema.parse({ fuelTypes: ['FUEL', 'FUEL'] })).toEqual({ fuelTypes: ['FUEL'] });
    expect(patchVehicleSchema.safeParse({}).success).toBe(false);
  });

  it('rejects an empty array in a partial capability update', () => {
    expect(patchVehicleSchema.safeParse({ gearTypes: [] }).success).toBe(false);
  });
});
