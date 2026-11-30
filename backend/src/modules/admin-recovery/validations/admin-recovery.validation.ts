/**
 * ==============================================================================
 * Admin Recovery Domain Validation Schemas
 * File: admin-recovery.validation.ts
 *
 * Implements strict Zod schemas for Admin Trip Recovery & Interruption Lifecycle.
 * Strictly adheres to Commandment 3 (Defensive Programming & Fail-Closed Boundaries).
 * ==============================================================================
 */

import { z } from 'zod';

/**
 * Validates route parameter :id as a RFC 4122 UUID
 */
export const tripIdParamSchema = z
  .object({
    id: z.string({ required_error: 'Trip ID is required' }).uuid({
      message: 'Trip ID must be a valid RFC 4122 UUID',
    }),
  })
  .strict();

export type TripIdParam = z.infer<typeof tripIdParamSchema>;

/**
 * Validates request payload for POST /api/v1/admin/trips/:id/interrupt (ADM-026 / US-062)
 */
export const interruptTripSchema = z
  .object({
    reason: z
      .string({ required_error: 'Interruption reason is required' })
      .trim()
      .min(5, { message: 'Interruption reason must be at least 5 characters long' })
      .max(1000, { message: 'Interruption reason must not exceed 1000 characters' }),
    latitude: z
      .number({ invalid_type_error: 'Stranded latitude must be a valid number' })
      .min(-90, { message: 'Latitude must be between -90 and 90 degrees' })
      .max(90, { message: 'Latitude must be between -90 and 90 degrees' })
      .optional()
      .nullable(),
    longitude: z
      .number({ invalid_type_error: 'Stranded longitude must be a valid number' })
      .min(-180, { message: 'Longitude must be between -180 and 180 degrees' })
      .max(180, { message: 'Longitude must be between -180 and 180 degrees' })
      .optional()
      .nullable(),
    requiresRescueDriver: z
      .boolean({ invalid_type_error: 'requiresRescueDriver must be a boolean' })
      .optional()
      .default(true),
    notes: z
      .string()
      .trim()
      .max(2000, { message: 'Notes must not exceed 2000 characters' })
      .optional()
      .nullable(),
  })
  .strict();

export type InterruptTripInput = z.infer<typeof interruptTripSchema>;

/**
 * Validates request payload for POST /api/v1/admin/trips/:id/fail (ADM-027 / US-063)
 */
export const failTripSchema = z
  .object({
    reason: z
      .string({ required_error: 'Failure reason is required' })
      .trim()
      .min(5, { message: 'Failure reason must be at least 5 characters long' })
      .max(1000, { message: 'Failure reason must not exceed 1000 characters' }),
    cargoStatus: z.enum(['DAMAGED', 'LOST', 'TOTAL_LOSS', 'SALVAGED'], {
      required_error: 'Cargo status is required',
      invalid_type_error: 'Cargo status must be one of: DAMAGED, LOST, TOTAL_LOSS, SALVAGED',
    }),
    notes: z
      .string()
      .trim()
      .max(2000, { message: 'Notes must not exceed 2000 characters' })
      .optional()
      .nullable(),
  })
  .strict();

export type FailTripInput = z.infer<typeof failTripSchema>;

/**
 * Validates request payload for POST /api/v1/admin/trips/:id/cancel (ADM-028 / US-064)
 */
export const cancelTripSchema = z
  .object({
    dispositionCode: z.enum(
      [
        'WEATHER',
        'VEHICLE_ISSUE',
        'CLIENT_REQUEST',
        'ACCIDENT',
        'DRIVER_UNAVAILABLE',
        'OPERATIONAL_HALT',
      ],
      {
        required_error: 'Disposition code is required',
        invalid_type_error:
          'Disposition code must be one of: WEATHER, VEHICLE_ISSUE, CLIENT_REQUEST, ACCIDENT, DRIVER_UNAVAILABLE, OPERATIONAL_HALT',
      }
    ),
    notes: z
      .string()
      .trim()
      .max(2000, { message: 'Notes must not exceed 2000 characters' })
      .optional()
      .nullable(),
  })
  .strict();

export type CancelTripInput = z.infer<typeof cancelTripSchema>;

/**
 * Validates request payload for POST /api/v1/admin/trips/:id/recover (ADM-029 / US-065)
 */
export const recoverTripSchema = z
  .object({
    rescueDriverId: z
      .string({ required_error: 'Rescue driver ID is required' })
      .uuid({ message: 'Rescue driver ID must be a valid RFC 4122 UUID' }),
    notes: z
      .string()
      .trim()
      .max(2000, { message: 'Notes must not exceed 2000 characters' })
      .optional()
      .nullable(),
  })
  .strict();

export type RecoverTripInput = z.infer<typeof recoverTripSchema>;

export const cancelOrderAfterAttemptSchema = z.object({
  reason: z.string().trim().min(5).max(500),
}).strict();
