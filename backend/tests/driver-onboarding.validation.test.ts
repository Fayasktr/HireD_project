import { describe, expect, it } from 'vitest';
import { updateVehicleSchema } from '../src/modules/driver-onboarding/validations/driver-onboarding.validation.js';

describe('Driver onboarding vehicle validation', () => {
  it('gives drivers a clear choice when their vehicle type is unsupported', () => {
    const result = updateVehicleSchema.safeParse({
      vehicleType: 'MOTORCYCLE',
      vehicleNumber: 'KL07AB1234',
    });

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0]?.message).toBe('Choose a vehicle type: CAR, PICKUP, VAN, or TRAVELLER.');
    }
  });
});
