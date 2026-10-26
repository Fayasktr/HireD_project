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

export { completePassbookUploadSchema, documentTypeSchema, passbookUploadUrlSchema };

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

export const updateLocationSchema = z.object({
  district: z.string().trim().min(1).max(100),
  pincode: z.string().trim().regex(/^\d{6}$/, 'Pincode must contain exactly 6 digits'),
  locality: z.string().trim().min(1).max(150).optional(),
});

const vehicleCapabilitiesSchema = z.object({
  vehicleTypes: z.array(z.enum(DRIVER_VEHICLE_CAPABILITIES)).min(1).transform((values) => [...new Set(values)]),
  fuelTypes: z.array(z.enum(DRIVER_FUEL_CAPABILITIES)).min(1).transform((values) => [...new Set(values)]),
  gearTypes: z.array(z.enum(DRIVER_GEAR_CAPABILITIES)).min(1).transform((values) => [...new Set(values)]),
});

export const updateVehicleSchema = vehicleCapabilitiesSchema;
export const patchVehicleSchema = vehicleCapabilitiesSchema.partial().refine(
  (values) => Object.values(values).some((value) => value !== undefined),
  'Provide at least one vehicle capability field',
);

export const updateBankAccountSchema = z.object({
  accountHolderName: z.string().trim().min(1).max(150),
  accountNumber: z.string().trim().regex(/^\d{9,18}$/, 'Account number must contain 9 to 18 digits'),
  ifscCode: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC code must be valid'),
  passbookObjectKey: z.string().min(1).max(512),
});
