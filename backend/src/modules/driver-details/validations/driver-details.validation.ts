import { z } from 'zod';
import { DRIVER_DOCUMENT_SIDES } from '../../../shared/driver-documents/index.js';
import { upsertDriverAddressSchema } from '../../../shared/driver-address/index.js';
import { driverPhoneSchema } from '../../driver-auth/validations/driver-auth.validation.js';

export { upsertDriverAddressSchema };

export const updateBankDetailsSchema = z.object({
  accountHolderName: z.string().trim().min(1).max(150),
  accountNumber: z.string().trim().regex(/^\d{9,18}$/, 'Account number must contain 9 to 18 digits'),
  ifscCode: z.string().trim().toUpperCase().regex(/^[A-Z]{4}0[A-Z0-9]{6}$/, 'IFSC code must be valid'),
});

const documentSideSchema = z.enum(DRIVER_DOCUMENT_SIDES);

export const documentUploadUrlSchema = z.object({
  side: documentSideSchema.optional(),
  contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
});

export const completeDocumentUploadSchema = z.object({
  side: documentSideSchema.optional(),
  objectKey: z.string().min(1).max(512),
  originalFileName: z.string().trim().min(1).max(255),
  contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024),
});

export const requestProfilePictureUploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
});

export const completeProfilePictureUploadSchema = z.object({
  objectKey: z.string().trim().regex(/^driver-profile-images\/[0-9a-f-]{36}\/[0-9a-f-]{36}$/i, 'Profile picture object key is invalid'),
});

export const sendEmailUpdateOtpSchema = z.object({
  email: z.string().trim().email(),
});

export const verifyEmailUpdateOtpSchema = z.object({
  email: z.string().trim().email(),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
});

export const sendPhoneUpdateOtpSchema = z.object({
  phone: driverPhoneSchema,
});

export const verifyPhoneUpdateOtpSchema = z.object({
  phone: driverPhoneSchema,
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
});

export const changeDriverPasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8).max(128),
});
