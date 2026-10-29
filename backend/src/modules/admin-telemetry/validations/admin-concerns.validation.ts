/**
 * ==============================================================================
 * Admin Concerns Validation Schemas
 * File: admin-concerns.validation.ts (Full Dot Notation per agent.md)
 * Strict boundary validation for concerns queries, IDs, and payloads
 * ==============================================================================
 */

import { z } from 'zod';

export const concernsQuerySchema = z
  .object({
    status: z
      .enum(['ALL', 'PENDING_REVIEW', 'APPROVED', 'REJECTED', 'CLOSED_BY_ADMIN'])
      .optional()
      .default('ALL'),
    type: z.enum(['ALL', 'PRE_TRIP', 'EMERGENCY']).optional().default('ALL'),
    search: z.string().trim().max(100).optional(),
    page: z
      .union([z.string().regex(/^\d+$/).transform(Number), z.number()])
      .refine((n) => n >= 1, { message: 'Page must be greater than or equal to 1' })
      .optional()
      .default(1),
    limit: z
      .union([z.string().regex(/^\d+$/).transform(Number), z.number()])
      .refine((n) => n >= 1 && n <= 100, {
        message: 'Limit must be between 1 and 100',
      })
      .optional()
      .default(10),
  })
  .strict();

export const concernIdParamSchema = z
  .object({
    id: z.string().uuid({ message: 'Concern ID must be a valid RFC 4122 UUID' }),
  })
  .strict();

export const approveConcernBodySchema = z
  .object({
    remark: z.string().trim().max(2000).optional(),
  })
  .strict();

export const rejectConcernBodySchema = z
  .object({
    reason: z
      .string()
      .trim()
      .min(1, { message: 'Rejection reason is required' })
      .max(2000, { message: 'Rejection reason must not exceed 2000 characters' }),
  })
  .strict();

export type ConcernsQuerySchemaInput = z.infer<typeof concernsQuerySchema>;
export type ConcernIdParamSchemaInput = z.infer<typeof concernIdParamSchema>;
export type ApproveConcernBodySchemaInput = z.infer<typeof approveConcernBodySchema>;
export type RejectConcernBodySchemaInput = z.infer<typeof rejectConcernBodySchema>;

