/**
 * ==============================================================================
 * Admin Expenses Validation Schemas (ADM-023 / US-055)
 * File: src/modules/admin-expenses/validations/admin-expenses.validation.ts
 *
 * Implements strict Zod validation schemas for In-Transit Trip Expense Audit desk.
 * Adheres strictly to GEMINI.md Commandment 3 (Defensive Programming & Fail-Closed Boundaries).
 * ==============================================================================
 */

import { z } from 'zod';

/**
 * Route parameter validation schema for expense ID
 */
export const expenseIdParamSchema = z
  .object({
    id: z.string().uuid({ message: 'Expense ID must be a valid UUID' }),
  })
  .strict();

export type ExpenseIdParamInput = z.infer<typeof expenseIdParamSchema>;

/**
 * Query parameters validation schema for listing and filtering trip expenses
 */
export const listExpensesQuerySchema = z
  .object({
    status: z.enum(['SUBMITTED', 'APPROVED', 'REJECTED']).optional(),
    tripId: z.string().uuid({ message: 'Trip ID must be a valid UUID' }).optional(),
    driverId: z.string().uuid({ message: 'Driver ID must be a valid UUID' }).optional(),
    type: z.enum(['FUEL', 'TOLL', 'PARKING', 'FOOD', 'ACCOMMODATION', 'OTHER']).optional(),
    page: z.coerce.number().int().positive().default(1),
    limit: z.coerce.number().int().positive().max(100).default(20),
    sortBy: z.enum(['createdAt', 'amount']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();

export type ListExpensesQueryInput = z.infer<typeof listExpensesQuerySchema>;

/**
 * Payload validation schema for reviewing (approving/rejecting) a trip expense
 */
export const reviewExpenseSchema = z
  .object({
    decision: z.enum(['APPROVED', 'REJECTED'], {
      required_error: 'Decision is required and must be APPROVED or REJECTED',
      invalid_type_error: 'Decision must be APPROVED or REJECTED',
    }),
    approvedAmount: z
      .number({ invalid_type_error: 'Approved amount must be a number' })
      .positive({ message: 'Approved amount must be greater than zero' })
      .optional(),
    rejectionReason: z
      .string()
      .trim()
      .min(5, { message: 'Rejection reason must be at least 5 characters' })
      .max(1000, { message: 'Rejection reason cannot exceed 1000 characters' })
      .optional(),
    auditNotes: z
      .string()
      .trim()
      .max(2000, { message: 'Audit notes cannot exceed 2000 characters' })
      .optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.decision === 'REJECTED') {
      if (!data.rejectionReason || data.rejectionReason.trim().length === 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rejectionReason'],
          message: 'Rejection reason is required when rejecting an expense.',
        });
      }
      if (data.approvedAmount !== undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['approvedAmount'],
          message: 'Approved amount cannot be specified when rejecting an expense.',
        });
      }
    } else if (data.decision === 'APPROVED') {
      if (data.rejectionReason !== undefined && data.rejectionReason.trim().length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rejectionReason'],
          message: 'Rejection reason cannot be specified when approving an expense.',
        });
      }
    }
  });

export type ReviewExpenseInput = z.infer<typeof reviewExpenseSchema>;
