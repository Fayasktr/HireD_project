import { z } from 'zod';
import { VEHICLE_CATEGORIES, VEHICLE_FUEL_TYPES, VEHICLE_TRANSMISSIONS } from '../types/company-vehicles.types.js';

const indianRegistrationNumber = /^[A-Z]{2}-\d{1,2}-[A-Z]{1,3}-\d{1,4}$/;

export const createCompanyVehicleSchema = z
  .object({
    makeAndModel: z.string().trim().min(2, 'Make and model is required').max(150),
    registrationNumber: z
      .string()
      .trim()
      .toUpperCase()
      .regex(indianRegistrationNumber, 'Registration number must be a valid Indian registration number'),
    transmission: z.enum(VEHICLE_TRANSMISSIONS),
    fuelType: z.enum(VEHICLE_FUEL_TYPES),
    vehicleType: z.enum(VEHICLE_CATEGORIES),
    isAvailable: z.boolean({ required_error: 'Vehicle availability is required' }),
  })
  .strict();
