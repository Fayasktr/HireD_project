/**
 * ==============================================================================
 * Admin Vehicle Replacement Zod Validation Schemas (ADM-021 / US-051)
 * File: admin-vehicle-replacement.validation.ts (Full Dot Notation per agent.md)
 * Strictly enforces boundary validation and fail-closed validation policies with .strict()
 * ==============================================================================
 */

import { z } from 'zod';

/**
 * Zod schema for Trip ID route parameter
 */
export const replaceVehicleParamSchema = z
  .object({
    id: z
      .string({ required_error: 'Trip ID is required' })
      .uuid({ message: 'Trip ID must be a valid RFC 4122 UUID' }),
  })
  .strict();

export type ReplaceVehicleParamInput = z.infer<typeof replaceVehicleParamSchema>;

/**
 * Zod schema for PATCH /api/v1/admin/trips/:id/replace-vehicle payload
 */
export const replaceVehicleBodySchema = z
  .object({
    newVehicleId: z
      .string({ required_error: 'newVehicleId is required' })
      .uuid({ message: 'newVehicleId must be a valid RFC 4122 UUID' }),
    reason: z
      .string({ required_error: 'reason is required' })
      .trim()
      .min(10, { message: 'reason must be at least 10 characters' })
      .max(500, { message: 'reason must not exceed 500 characters' }),
    strandedLatitude: z
      .number({ invalid_type_error: 'strandedLatitude must be a number' })
      .min(-90, { message: 'strandedLatitude must be between -90 and 90' })
      .max(90, { message: 'strandedLatitude must be between -90 and 90' })
      .optional()
      .nullable(),
    strandedLongitude: z
      .number({ invalid_type_error: 'strandedLongitude must be a number' })
      .min(-180, { message: 'strandedLongitude must be between -180 and 180' })
      .max(180, { message: 'strandedLongitude must be between -180 and 180' })
      .optional()
      .nullable(),
  })
  .strict();

export type ReplaceVehicleBodyInput = z.infer<typeof replaceVehicleBodySchema>;
