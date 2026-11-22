import { z } from 'zod';

const regionNameSchema = z
  .string({ invalid_type_error: 'Region name must be a text value' })
  .trim()
  .min(2, 'Region name must be at least 2 characters')
  .max(120, 'Region name must not exceed 120 characters');

const regionCodeSchema = z
  .string({ invalid_type_error: 'Region code must be a text value' })
  .trim()
  .min(2, 'Region code must be at least 2 characters')
  .max(32, 'Region code must not exceed 32 characters')
  .transform((val) => val.toUpperCase())
  .refine((val) => /^[A-Z0-9_-]+$/.test(val), {
    message: 'Region code must contain only letters, numbers, hyphens, or underscores',
  });

const booleanQuerySchema = z
  .union([z.boolean(), z.enum(['true', 'false'])])
  .transform((val) => (typeof val === 'boolean' ? val : val === 'true'));

export const regionIdParamSchema = z.object({
  id: z.string().uuid('Invalid region ID format'),
});

export const listRegionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().trim().min(1).max(120).optional(),
  isActive: booleanQuerySchema.optional(),
});

export const listPublicRegionsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().min(1).max(120).optional(),
  })
  .strict();

export const createRegionSchema = z
  .object({
    name: regionNameSchema,
    code: regionCodeSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const updateRegionSchema = z
  .object({
    name: regionNameSchema.optional(),
    code: regionCodeSchema.optional(),
    isActive: z.boolean().optional(),
  })
  .strict();
