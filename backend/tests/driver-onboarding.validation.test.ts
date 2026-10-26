import { describe, expect, it } from 'vitest';
import { updateVehicleSchema } from '../src/modules/driver-onboarding/validations/driver-onboarding.validation.js';

describe('Driver onboarding vehicle validation', () => {
  it('rejects the removed legacy request shape', () => {
    const result = updateVehicleSchema.safeParse({
      vehicleType: 'MOTORCYCLE',
      vehicleNumber: 'KL07AB1234',
    });

    expect(result.success).toBe(false);
  });

  it('accepts supported capability arrays', () => {
    expect(updateVehicleSchema.safeParse({
      vehicleTypes: ['CAR', 'PICKUP'],
      fuelTypes: ['FUEL'],
      gearTypes: ['MANUAL'],
    }).success).toBe(true);
  });
});
