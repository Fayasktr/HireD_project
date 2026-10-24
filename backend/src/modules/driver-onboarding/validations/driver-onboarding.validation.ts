import { z } from 'zod';
import { DRIVER_DOCUMENT_SIDES, DRIVER_DOCUMENT_TYPES, DRIVER_VEHICLE_TYPES } from '../types/driver-onboarding.types.js';

const driverVehicleTypeSchema = z.enum(DRIVER_VEHICLE_TYPES, {
  errorMap: () => ({ message: 'Choose a vehicle type: CAR, PICKUP, VAN, or TRAVELLER.' }),
});

export const documentTypeSchema = z.enum(DRIVER_DOCUMENT_TYPES);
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

export const updateVehicleSchema = z.object({
  vehicleType: driverVehicleTypeSchema,
  vehicleNumber: z.string().trim().toUpperCase().regex(/^[A-Z]{2}-?\d{1,2}-?[A-Z]{1,3}-?\d{1,4}$/, 'Vehicle number must be a valid Indian registration number'),
  vehicleModel: z.string().trim().min(1).max(150).optional(),
});

export const updateBankAccountSchema = z.object({
  accountHolderName: z.string().trim().min(1).max(150),
  accountNumber: z.string().trim().regex(/^\d{9,18}$/, 'Account number must contain 9 to 18 digits'),
  ifscCode: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC code must be valid'),
  passbookObjectKey: z.string().min(1).max(512),
});

export const passbookUploadUrlSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png']),
});

export const completePassbookUploadSchema = z.object({
  objectKey: z.string().min(1).max(512),
  originalFileName: z.string().trim().min(1).max(255),
  contentType: z.enum(['image/jpeg', 'image/png']),
});
