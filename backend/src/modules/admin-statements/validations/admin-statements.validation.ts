/**
 * ==============================================================================
 * Admin Statements Zod Validation Schemas (EPIC-16: ADM-035 to ADM-039)
 * File: src/modules/admin-statements/validations/admin-statements.validation.ts
 * Enforces strict boundary verification and rejects unknown payload properties
 * ==============================================================================
 */

import { z } from 'zod';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MONTH_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export const statementIdParamSchema = z
  .object({
    id: z.string().trim().regex(UUID_REGEX, 'Invalid statement UUID format'),
  })
  .strict();

export const generateStatementDraftSchema = z
  .object({
    companyId: z.string().trim().regex(UUID_REGEX, 'Invalid company UUID format'),
    month: z
      .string()
      .trim()
      .regex(MONTH_REGEX, 'Month must be in YYYY-MM format (e.g. 2026-10)'),
    notes: z.string().trim().max(2000, 'Notes cannot exceed 2000 characters').optional(),
  })
  .strict();

export const listStatementsQuerySchema = z
  .object({
    companyId: z.string().trim().regex(UUID_REGEX, 'Invalid company UUID format').optional(),
    month: z
      .string()
      .trim()
      .regex(MONTH_REGEX, 'Month must be in YYYY-MM format (e.g. 2026-10)')
      .optional(),
    status: z.enum(['DRAFT', 'PENDING_VERIFICATION', 'VERIFIED', 'PUBLISHED', 'PAID']).optional(),
    page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
    limit: z.coerce.number().int().min(1).max(100, 'Limit cannot exceed 100').default(20),
  })
  .strict();

export const listLineItemsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
    limit: z.coerce.number().int().min(1).max(200, 'Limit cannot exceed 200').default(50),
  })
  .strict();

export const signOffStatementSchema = z
  .object({
    notes: z.string().trim().max(2000, 'Notes cannot exceed 2000 characters').optional(),
  })
  .strict();

export const verifyStatementSchema = z
  .object({
    action: z.enum(['APPROVE', 'REJECT'], {
      required_error: "Action must be either 'APPROVE' or 'REJECT'",
      invalid_type_error: "Action must be either 'APPROVE' or 'REJECT'",
    }),
    notes: z.string().trim().max(2000, 'Notes cannot exceed 2000 characters').optional(),
  })
  .strict().refine(value => value.action !== 'REJECT' || Boolean(value.notes?.trim()), { message: 'A rejection reason is required', path: ['notes'] });

export const publishStatementSchema = z
  .object({
    notes: z.string().trim().max(2000, 'Notes cannot exceed 2000 characters').optional(),
  })
  .strict();

export const settleBankPaymentSchema = z
  .object({
    utrNumber: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9]{12,22}$/, 'UTR number must be alphanumeric and between 12 and 22 characters'),
    paymentDate: z
      .string()
      .trim()
      .refine(
        (val) => {
          const timestamp = new Date(val).getTime();
          return !Number.isNaN(timestamp) && timestamp <= Date.now();
        },
        { message: 'Payment date must be a valid date and cannot be in the future' }
      ),
    bankName: z
      .string()
      .trim()
      .min(2, 'Bank name must be at least 2 characters')
      .max(100, 'Bank name cannot exceed 100 characters'),
    amountPaid: z
      .number({ invalid_type_error: 'Amount paid must be a number' })
      .positive('Amount paid must be positive')
      .refine((val) => Number(val.toFixed(2)) === val, {
        message: 'Amount paid cannot have more than 2 decimal places',
      }),
    notes: z.string().trim().max(1000, 'Notes cannot exceed 1000 characters').optional(),
  })
  .strict();

export type SettleBankPaymentInputDto = z.infer<typeof settleBankPaymentSchema>;

export const exportSingleStatementQuerySchema = z
  .object({
    format: z
      .preprocess(
        (val) => (typeof val === 'string' ? val.toLowerCase().trim() : val),
        z.enum(['pdf', 'csv', 'excel', 'xlsx'])
      )
      .optional()
      .default('pdf'),
  })
  .strict();

export type ExportSingleStatementQueryInput = z.infer<typeof exportSingleStatementQuerySchema>;

export const exportStatementsQuerySchema = z
  .object({
    companyId: z.string().trim().regex(UUID_REGEX, 'Invalid company UUID format').optional(),
    month: z
      .string()
      .trim()
      .regex(MONTH_REGEX, 'Month must be in YYYY-MM format (e.g. 2026-10)')
      .optional(),
    status: z.enum(['DRAFT', 'PENDING_VERIFICATION', 'VERIFIED', 'PUBLISHED', 'PAID']).optional(),
    format: z
      .preprocess(
        (val) => (typeof val === 'string' ? val.toLowerCase().trim() : val),
        z.enum(['csv', 'excel', 'xlsx', 'pdf'])
      )
      .optional()
      .default('csv'),
    page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
    limit: z.coerce.number().int().min(1).max(500, 'Limit cannot exceed 500').default(100),
  })
  .strict();

export type ExportStatementsQueryInput = z.infer<typeof exportStatementsQuerySchema>;

export const adjustStatementSchema = z.object({
  type: z.enum(['CREDIT_NOTE', 'REFUND']),
  amount: z.number().positive().max(9_999_999_999.99)
    .refine(value => Number(value.toFixed(2)) === value, 'Use at most two decimal places'),
  reference: z.string().trim().regex(/^[A-Za-z0-9/-]{3,60}$/, 'Enter a valid credit note or bank reference'),
  reason: z.string().trim().min(3).max(500),
}).strict();

export type AdjustStatementDto = z.infer<typeof adjustStatementSchema>;
