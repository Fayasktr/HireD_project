import { z } from 'zod';
import { ISO_DATE_PATTERN } from '../types/driver-availability.types.js';

const isoDate = z
  .string()
  .regex(ISO_DATE_PATTERN, 'Date must use yyyy-MM-dd format')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Date must be a valid calendar day');

export const availabilityDateSchema = isoDate;

export const markAvailableSchema = z
  .object({
    forDate: isoDate.optional(),
  })
  .strict();

export const submitLeaveRequestSchema = z
  .object({
    forDate: isoDate.optional(),
    reason: z.string().trim().max(1000).optional(),
  })
  .strict();
