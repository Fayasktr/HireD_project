import { z } from 'zod';
import { BadRequestError } from '@/shared/errors/app.error.js';

export interface WalletDateRange {
  from: Date;
  to: Date;
}

const utcTimestampSchema = z
  .string()
  .trim()
  .refine((value) => value.endsWith('Z') && !Number.isNaN(new Date(value).getTime()), 'Invalid UTC timestamp');

const walletDateRangeSchema = z
  .object({
    from: utcTimestampSchema,
    to: utcTimestampSchema,
  })
  .strict();

// validate and parse UTC date range query params
export function parseWalletDateRange(query: unknown): WalletDateRange {
  const parsed = walletDateRangeSchema.safeParse(query);
  if (!parsed.success) throw new BadRequestError('Invalid date range');

  const from = new Date(parsed.data.from);
  const to = new Date(parsed.data.to);
  if (from >= to) throw new BadRequestError('Invalid date range');
  return { from, to };
}
