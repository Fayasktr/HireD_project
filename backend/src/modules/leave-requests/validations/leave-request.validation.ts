import { z } from 'zod';
import { LeaveRequestStatus } from '@prisma/client';

export const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const isoDateSchema = z
  .string()
  .regex(ISO_DATE_PATTERN, 'Date must use yyyy-MM-dd format')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Date must be a valid calendar day');

export const firstWeekAvailabilitySchema = z
  .object({
    driverId: z.string().uuid('driverId must be a valid UUID'),
    entries: z
      .array(
        z
          .object({
            forDate: isoDateSchema,
            available: z.boolean(),
          })
          .strict(),
      )
      .min(1, 'At least one date entry is required')
      .max(7, 'At most 7 first-week entries are allowed'),
  })
  .strict()
  .superRefine((data, ctx) => {
    const seen = new Set<string>();
    for (const entry of data.entries) {
      if (seen.has(entry.forDate)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['entries'],
          message: `Duplicate date ${entry.forDate} in first-week availability`,
        });
        break;
      }
      seen.add(entry.forDate);
    }
  });

export const listLeaveRequestsQuerySchema = z
  .object({
    status: z.nativeEnum(LeaveRequestStatus).optional(),
    forDate: isoDateSchema.optional(),
    driverId: z.string().uuid('driverId must be a valid UUID').optional(),
    regionId: z.string().uuid('regionId must be a valid UUID').optional(),
    escalatedOnly: z
      .preprocess((val) => {
        if (val === 'true' || val === true) return true;
        if (val === 'false' || val === false) return false;
        return val;
      }, z.boolean())
      .optional(),
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  })
  .strict();

export const leaveRequestIdParamSchema = z
  .object({
    id: z.string().uuid('Invalid leave request ID format'),
  })
  .strict();

export const reviewLeaveRequestSchema = z
  .object({
    action: z.enum(['APPROVE', 'REJECT']),
    reviewReason: z.string().trim().max(1000).optional(),
  })
  .strict();
