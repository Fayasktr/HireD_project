import { z } from 'zod';
import { B2cTripType, TripCategory, TripEntityType, TripStatus } from '@prisma/client';

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

const booleanQueryParam = z
  .union([z.boolean(), z.enum(['true', 'false', '1', '0'])])
  .transform((val) => val === true || val === 'true' || val === '1');

export const dashboardBaseQuerySchema = z
  .object({
    regionId: z.string().uuid('Invalid regionId format').optional(),
    date: z.string().regex(dateRegex, 'Date must be in YYYY-MM-DD format').optional(),
  })
  .strict();

export const dashboardTripsQuerySchema = z
  .object({
    regionId: z.string().uuid('Invalid regionId format').optional(),
    date: z.string().regex(dateRegex, 'Date must be in YYYY-MM-DD format').optional(),
    entityType: z.nativeEnum(TripEntityType).optional(),
    category: z.nativeEnum(TripCategory).optional(),
    b2cType: z.nativeEnum(B2cTripType).optional(),
    status: z.nativeEnum(TripStatus).optional(),
    includeCompleted: booleanQueryParam.optional().default(false),
    delayedOnly: booleanQueryParam.optional().default(false),
    discrepancyOnly: booleanQueryParam.optional().default(false),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
  })
  .strict();
