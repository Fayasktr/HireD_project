import { z } from 'zod';
import { ISO_DATE_PATTERN } from '../types/driver-availability.types.js';

const isoDate = z.string().regex(ISO_DATE_PATTERN, 'Date must use yyyy-MM-dd format').refine((value) => {
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}, 'Date must be a valid calendar day');

export const saveAvailabilitySchema = z.object({
  unavailableDates: z.array(isoDate).max(366),
}).strict();

export const availabilityDateSchema = isoDate;

export const dailyAvailabilitySchema = z
  .object({
    date: isoDate,
    isAvailable: z.boolean(),
    reason: z.string().max(1000).optional(),
  })
  .strict();

export const firstWeekAvailabilitySchema = z
  .object({
    unavailableDates: z.array(isoDate).max(7),
  })
  .strict();

export const leaveRequestIdParamSchema = z
  .object({
    id: z.string().uuid('Invalid leave request ID'),
  })
  .strict();

export const listLeaveRequestsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(10),
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED']).optional(),
    driverId: z.string().uuid().optional(),
    date: isoDate.optional(),
  })
  .strict();

export const decideLeaveRequestSchema = z
  .object({
    decision: z.enum(['APPROVE', 'REJECT']),
    rejectionReason: z.string().max(1000).optional(),
  })
  .strict()
  .refine(
    (data) => {
      if (data.decision === 'REJECT') {
        return Boolean(data.rejectionReason && data.rejectionReason.trim().length > 0);
      }
      return true;
    },
    {
      message: 'Rejection reason is mandatory when rejecting a leave request',
      path: ['rejectionReason'],
    }
  );
