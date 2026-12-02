import { z } from 'zod';
import {
  DRIVER_DOCUMENT_SIDES,
  DRIVER_FUEL_CAPABILITIES,
  DRIVER_GEAR_CAPABILITIES,
  DRIVER_VEHICLE_CAPABILITIES,
} from '../types/driver-onboarding.types.js';
import {
  completePassbookUploadSchema,
  documentTypeSchema,
  passbookUploadUrlSchema,
} from '../../../shared/driver-documents/index.js';
import { upsertDriverAddressSchema } from '../../../shared/driver-address/index.js';

export { completePassbookUploadSchema, documentTypeSchema, passbookUploadUrlSchema, upsertDriverAddressSchema };

const documentSideSchema = z.enum(DRIVER_DOCUMENT_SIDES);
export const uploadUrlSchema = z.object({
  side: documentSideSchema.optional(),
  contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
});
export const completeUploadSchema = z.object({
  side: documentSideSchema.optional(),
  objectKey: z.string().min(1).max(512),
  originalFileName: z.string().trim().min(1).max(255),
  contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024),
});

const vehicleTypesSchema = z.array(z.enum(DRIVER_VEHICLE_CAPABILITIES)).min(1, 'At least one vehicle type is required').transform((values) => [...new Set(values)]);
const fuelTypesSchema = z.array(z.enum(DRIVER_FUEL_CAPABILITIES)).min(1, 'At least one fuel type is required').transform((values) => [...new Set(values)]);
const gearTypesSchema = z.array(z.enum(DRIVER_GEAR_CAPABILITIES)).min(1, 'At least one gear type is required').transform((values) => [...new Set(values)]);

const regionIdsSchema = z
  .array(z.string().uuid('Invalid region ID format'))
  .min(1, 'Select at least one interested region')
  .max(20, 'Too many regions selected')
  .transform((values) => [...new Set(values)]);

export const updateLocationSchema = z.object({
  zone: z.string().trim().min(1, 'Zone is required').max(100).optional(),
  regionId: z.string().uuid('Invalid region ID format').optional(),
  regionIds: regionIdsSchema.optional(),
  vehicleTypes: vehicleTypesSchema.optional(),
  fuelTypes: fuelTypesSchema.optional(),
  gearTypes: gearTypesSchema.optional(),
  // omit legacy pincode before persistence
  pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must be a valid 6-digit code').optional(),
}).strict().refine(
  (values) => Boolean(values.regionId || (values.regionIds && values.regionIds.length > 0)),
  {
    message: 'Select at least one operating region',
    path: ['regionIds'],
  },
).transform(({ pincode: _pincode, ...location }) => location);

export const patchLocationSchema = z.object({
  zone: z.string().trim().min(1).max(100).optional(),
  regionId: z.string().uuid('Invalid region ID format').optional(),
  regionIds: regionIdsSchema.optional(),
}).strict().refine(
  (values) => Object.values(values).some((value) => value !== undefined),
  'Provide at least one location field to update',
);

const vehicleCapabilitiesSchema = z.object({
  vehicleTypes: vehicleTypesSchema,
  fuelTypes: fuelTypesSchema,
  gearTypes: gearTypesSchema,
});

export const updateVehicleSchema = vehicleCapabilitiesSchema.extend({
  zone: z.string().trim().min(1).max(100).optional(),
}).strict();

export const patchVehicleSchema = vehicleCapabilitiesSchema.partial().strict().refine(
  (values) => Object.values(values).some((value) => value !== undefined),
  'Provide at least one vehicle capability field',
);

export const updateOperationalDetailsSchema = z.object({
  zone: z.string().trim().min(1, 'Zone is required').max(100),
  vehicleTypes: vehicleTypesSchema,
  fuelTypes: fuelTypesSchema,
  gearTypes: gearTypesSchema,
}).strict();

export const patchOperationalDetailsSchema = z.object({
  zone: z.string().trim().min(1).max(100).optional(),
  vehicleTypes: vehicleTypesSchema.optional(),
  fuelTypes: fuelTypesSchema.optional(),
  gearTypes: gearTypesSchema.optional(),
}).strict().refine(
  (values) => Object.values(values).some((value) => value !== undefined),
  'Provide at least one operational detail field to update',
);

export const updateBankAccountSchema = z.object({
  accountHolderName: z.string().trim().min(1).max(150),
  accountNumber: z.string().trim().regex(/^\d{9,18}$/, 'Account number must contain 9 to 18 digits'),
  ifscCode: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC code must be valid'),
  passbookObjectKey: z.string().min(1).max(512),
});
