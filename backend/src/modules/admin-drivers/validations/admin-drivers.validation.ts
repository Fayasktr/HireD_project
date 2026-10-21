/**
 * ==============================================================================
 * Admin Drivers Validation Schemas
 * File: src/modules/admin-drivers/validations/admin-drivers.validation.ts
 *
 * Strict Zod validation with .strict() enforcing zero unexpected properties
 * ==============================================================================
 */

import { z } from 'zod';

const INDIAN_MOBILE_REGEX = /^\+91[6-9]\d{9}$/;
const PINCODE_REGEX = /^\d{6}$/;

export const createAdminDriverSchema = z
  .object({
    fullName: z
      .string({ required_error: 'Full name is required' })
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(150, 'Full name must not exceed 150 characters'),

    phone: z
      .string({ required_error: 'Phone number is required' })
      .trim()
      .regex(
        INDIAN_MOBILE_REGEX,
        'Phone number must be a valid 10-digit Indian mobile number prefixed with +91 (e.g. +919876543210)'
      ),

    email: z
      .string()
      .trim()
      .email('Invalid email address format')
      .max(255, 'Email must not exceed 255 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim().toLowerCase() : null)),

    district: z
      .string()
      .trim()
      .max(100, 'District must not exceed 100 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),

    pincode: z
      .string()
      .trim()
      .regex(PINCODE_REGEX, 'Pincode must be exactly 6 digits')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),

    locality: z
      .string()
      .trim()
      .max(150, 'Locality must not exceed 150 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),

    vehicleType: z
      .string()
      .trim()
      .max(30, 'Vehicle type must not exceed 30 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),

    vehicleNumber: z
      .string()
      .trim()
      .max(20, 'Vehicle number must not exceed 20 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),

    vehicleModel: z
      .string()
      .trim()
      .max(150, 'Vehicle model must not exceed 150 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
  })
  .strict();

export type CreateAdminDriverInput = z.infer<typeof createAdminDriverSchema>;
