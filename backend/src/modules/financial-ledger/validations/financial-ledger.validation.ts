import { TransactionCategory, TransactionPartyType, TransactionType } from '@prisma/client';
import { z } from 'zod';

const filters = {
  category: z.nativeEnum(TransactionCategory).optional(),
  type: z.nativeEnum(TransactionType).optional(),
  currency: z.literal('INR').optional(),
  fromDate: z.string().datetime({ offset: true }).optional(),
  toDate: z.string().datetime({ offset: true }).optional(),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
};
const validRange = (v: { fromDate?: string; toDate?: string }) =>
  !v.fromDate || !v.toDate || new Date(v.fromDate) <= new Date(v.toDate);
export const tenantLedgerQuerySchema = z.object(filters).strict().refine(validRange, 'fromDate must not exceed toDate');
export const adminLedgerQuerySchema = z.object({
  ...filters,
  partyType: z.nativeEnum(TransactionPartyType).optional(), partyId: z.string().uuid().optional(),
  referenceType: z.enum(['TRIP', 'STATEMENT', 'PAYOUT_BATCH', 'REVERSAL']).optional(),
  referenceId: z.string().uuid().optional(), utrNumber: z.string().trim().min(1).max(100).optional(),
}).strict().refine(validRange, 'fromDate must not exceed toDate');
export type LedgerQuery = z.infer<typeof adminLedgerQuerySchema>;
