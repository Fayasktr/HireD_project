/**
 * ==============================================================================
 * Admin Telemetry Zod Validation Schemas (ADM-020 / US-047)
 * File: admin-telemetry.validation.ts (Full Dot Notation per agent.md)
 * Strictly enforces boundary validation and fail-closed validation policies
 * ==============================================================================
 */

import { z } from 'zod';

const booleanQuerySchema = z.preprocess((val) => {
  if (typeof val === 'string') {
    const lower = val.toLowerCase().trim();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return val;
}, z.boolean());

const isoDateQuerySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format');

/**
 * Zod schema for GET /api/v1/admin/trips/live query parameters
 */
export const liveTripsQuerySchema = z
  .object({
    status: z
      .preprocess((value) => (value === 'ALL' ? 'ALL_ACTIVE' : value), z
      .enum(['ONGOING', 'ASSIGNED', 'ALL_ACTIVE'], {
        errorMap: () => ({ message: "Status must be 'ONGOING', 'ASSIGNED', or 'ALL_ACTIVE'" }),
      }))
      .optional()
      .default('ONGOING'),
    companyId: z
      .string()
      .uuid({ message: 'companyId must be a valid RFC 4122 UUID' })
      .optional(),
    driverId: z
      .string()
      .uuid({ message: 'driverId must be a valid RFC 4122 UUID' })
      .optional(),
    search: z
      .string()
      .trim()
      .max(100, { message: 'Search query must not exceed 100 characters' })
      .optional(),
    hasConcern: z
      .preprocess((val) => {
        if (typeof val === 'string') {
          const lower = val.toLowerCase().trim();
          if (lower === 'true' || lower === '1') return true;
          if (lower === 'false' || lower === '0') return false;
        }
        return val;
      }, z.boolean({ invalid_type_error: 'hasConcern must be a boolean' }).optional())
      .optional(),
    entityType: z.enum(['B2B', 'B2C']).optional(),
    category: z.enum(['DELIVERY', 'RETURN', 'VEHICLE_CHANGE', 'OTHER_WORKS', 'B2C']).optional(),
    b2cType: z.enum(['ONE_WAY', 'ROUND_TRIP']).optional(),
    regionId: z.string().uuid({ message: 'regionId must be a valid RFC 4122 UUID' }).optional(),
    date: isoDateQuerySchema.optional(),
    fromDate: isoDateQuerySchema.optional(),
    toDate: isoDateQuerySchema.optional(),
    includeCompleted: booleanQuerySchema.optional(),
    isBackdated: booleanQuerySchema.optional(),
    hasDiscrepancy: booleanQuerySchema.optional(),
    isDiscrepancyHeld: booleanQuerySchema.optional(),
    page: z
      .preprocess((val) => {
        if (typeof val === 'string' && val.trim() !== '') {
          const num = Number(val);
          return isNaN(num) ? val : num;
        }
        return val === undefined ? 1 : val;
      }, z.number({ invalid_type_error: 'page must be a number' }).int({ message: 'page must be an integer' }).min(1, { message: 'page must be at least 1' }).default(1))
      .default(1),
    limit: z
      .preprocess((val) => {
        if (typeof val === 'string' && val.trim() !== '') {
          const num = Number(val);
          return isNaN(num) ? val : num;
        }
        return val === undefined ? 50 : val;
      }, z.number({ invalid_type_error: 'limit must be a number' }).int({ message: 'limit must be an integer' }).min(1, { message: 'limit must be at least 1' }).max(100, { message: 'limit cannot exceed 100' }).default(50))
      .default(50),
    sortBy: z
      .enum(['scheduledAt', 'startedAt', 'etaMinutes', 'createdAt'], {
        errorMap: () => ({ message: "sortBy must be one of 'scheduledAt', 'startedAt', 'etaMinutes', 'createdAt'" }),
      })
      .optional()
      .default('scheduledAt'),
    sortOrder: z
      .enum(['asc', 'desc'], {
        errorMap: () => ({ message: "sortOrder must be 'asc' or 'desc'" }),
      })
      .optional()
      .default('desc'),
  })
  .strict();

const normalizeTripsListStatus = (value: unknown) => {
  if (value === 'ALL') return 'ALL_ACTIVE';
  if (value === 'STARTED') return 'ONGOING';
  if (value === 'COMPLETED') return 'CLOSED';
  return value;
};

// trips management list schema supporting ALL, STARTED/ONGOING, COMPLETED/CLOSED, ASSIGNED, UNASSIGNED, CANCELLED
export const tripsListQuerySchema = liveTripsQuerySchema
  .extend({
    delayed: booleanQuerySchema.optional(),
    status: z
      .preprocess(
        normalizeTripsListStatus,
        z.enum(['ONGOING', 'ASSIGNED', 'ALL_ACTIVE', 'CLOSED', 'UNASSIGNED', 'CANCELLED'], {
          errorMap: () => ({
            message: "Status must be 'ONGOING', 'ASSIGNED', 'ALL_ACTIVE', 'CLOSED', 'UNASSIGNED', or 'CANCELLED'",
          }),
        })
      )
      .optional()
      .default('ALL_ACTIVE'),
  })
  .strict();

/**
 * Zod schema for Trip ID route parameters
 */
export const tripIdParamSchema = z
  .object({
    id: z.string().uuid({ message: 'Trip ID must be a valid RFC 4122 UUID' }),
  })
  .strict();
