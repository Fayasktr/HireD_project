import { z } from 'zod';
import { VEHICLE_CATEGORIES, VEHICLE_FUEL_TYPES, VEHICLE_TRANSMISSIONS } from '../types/company-vehicles.types.js';

const indianRegistrationNumber = /^[A-Z]{2}-\d{1,2}-[A-Z]{1,3}-\d{1,4}$/;
const vehicleCategorySchema = z.enum(VEHICLE_CATEGORIES, {
  errorMap: () => ({ message: 'Choose a vehicle type: car, pickup, van, or traveller.' }),
});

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
    vehicleType: vehicleCategorySchema,
    isAvailable: z.boolean({ required_error: 'Vehicle availability is required' }),
  })
  .strict();

export const vehicleIdParamSchema = z.object({ id: z.string().uuid('Vehicle ID must be a valid UUID') });

export const updateCompanyVehicleSchema = z
  .object({
    makeAndModel: z.string().trim().min(2, 'Make and model is required').max(150).optional(),
    registrationNumber: z.string().trim().toUpperCase().regex(indianRegistrationNumber, 'Registration number must be a valid Indian registration number').optional(),
    transmission: z.enum(VEHICLE_TRANSMISSIONS).optional(),
    fuelType: z.enum(VEHICLE_FUEL_TYPES).optional(),
    vehicleType: vehicleCategorySchema.optional(),
    isAvailable: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, 'At least one vehicle field must be supplied');

export const listCompanyVehiclesSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  isAvailable: z.enum(['true', 'false']).transform((value) => value === 'true').optional(),
  vehicleType: vehicleCategorySchema.optional(),
  transmission: z.enum(VEHICLE_TRANSMISSIONS).optional(),
  fuelType: z.enum(VEHICLE_FUEL_TYPES).optional(),
  search: z.string().trim().min(1).max(150).optional(),
}).strict();
