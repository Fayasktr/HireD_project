/**
 * ==============================================================================
 * Admin Orders Input Validation Schemas
 * File: admin-orders.validation.ts
 *
 * Implements strict Zod validation schemas for ADM-012 (US-032).
 * Enforces defensive boundary validation with .strict() per GEMINI.md.
 * ==============================================================================
 */

import { z } from 'zod';
import { OrderSource } from '../types/admin-orders.types.js';

/**
 * Zod validation schema for POST /api/v1/admin/orders
 */
export const createAdminOrderSchema = z
  .object({
    companyId: z
      .string({ required_error: 'companyId is required' })
      .uuid('companyId must be a valid UUID'),
    source: z
      .nativeEnum(OrderSource)
      .optional()
      .default(OrderSource.PHONE_WHATSAPP),
    pickupAddress: z
      .string({ required_error: 'pickupAddress is required' })
      .trim()
      .min(5, 'pickupAddress must be at least 5 characters')
      .max(500, 'pickupAddress must not exceed 500 characters'),
    pickupLatitude: z
      .number({ required_error: 'pickupLatitude is required' })
      .min(-90, 'pickupLatitude must be >= -90')
      .max(90, 'pickupLatitude must be <= 90'),
    pickupLongitude: z
      .number({ required_error: 'pickupLongitude is required' })
      .min(-180, 'pickupLongitude must be >= -180')
      .max(180, 'pickupLongitude must be <= 180'),
    dropAddress: z
      .string({ required_error: 'dropAddress is required' })
      .trim()
      .min(5, 'dropAddress must be at least 5 characters')
      .max(500, 'dropAddress must not exceed 500 characters'),
    dropLatitude: z
      .number({ required_error: 'dropLatitude is required' })
      .min(-90, 'dropLatitude must be >= -90')
      .max(90, 'dropLatitude must be <= 90'),
    dropLongitude: z
      .number({ required_error: 'dropLongitude is required' })
      .min(-180, 'dropLongitude must be >= -180')
      .max(180, 'dropLongitude must be <= 180'),
    scheduledAt: z.coerce
      .date({ required_error: 'scheduledAt is required' })
      .refine((d) => !isNaN(d.getTime()), {
        message: 'Invalid scheduledAt ISO datetime',
      }),
    vehicleNeeded: z
      .string({ required_error: 'vehicleNeeded is required' })
      .trim()
      .min(2, 'vehicleNeeded must be at least 2 characters')
      .max(100, 'vehicleNeeded must not exceed 100 characters'),
    automatic: z.boolean().optional().default(false),
    isElectric: z.boolean().optional().default(false),
    contactName: z
      .string({ required_error: 'contactName is required' })
      .trim()
      .min(2, 'contactName must be at least 2 characters')
      .max(150, 'contactName must not exceed 150 characters'),
    contactPhone: z
      .string({ required_error: 'contactPhone is required' })
      .trim()
      .min(7, 'contactPhone must be at least 7 characters')
      .max(30, 'contactPhone must not exceed 30 characters'),
    notes: z
      .string()
      .trim()
      .max(2000, 'notes must not exceed 2000 characters')
      .optional()
      .nullable(),
    tripType: z.string().trim().optional().default('POINT_TO_POINT'),
    amount: z
      .number()
      .min(100.0, 'amount must be at least 100.00')
      .max(1000000.0, 'amount must not exceed 1,000,000.00')
      .optional()
      .nullable(),
  })
  .strict();

export type CreateAdminOrderInput = z.infer<typeof createAdminOrderSchema>;
