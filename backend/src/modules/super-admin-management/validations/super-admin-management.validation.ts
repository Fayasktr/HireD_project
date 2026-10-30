import { z } from 'zod';
import { phoneSchema } from '../../../shared/validation/phone.js';

const adminFullNameSchema = z
  .string({ invalid_type_error: 'Full name must be a text value' })
  .trim()
  .min(2, 'Full name must be at least 2 characters')
  .max(50, 'Full name must not exceed 50 characters')
  .regex(/^[A-Za-z]+(?: [A-Za-z]+)*$/, 'Full name must contain only letters, with single spaces between words');

const deactivationReasonSchema = z.string().trim().superRefine((reason, context) => {
  if (reason.length < 5) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Deactivation reason must be at least 5 characters.' });
  } else if (reason.length > 1000) {
    context.addIssue({ code: z.ZodIssueCode.custom, message: 'Deactivation reason must not exceed 1000 characters.' });
  } else if (!/^(?=.*[A-Za-z])[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/.test(reason)) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      message: 'Deactivation reason must contain letters and/or numbers, use single spaces between words, and cannot contain special characters or numbers only.',
    });
  }
});

const adminPhoneSchema = z
  .string({ invalid_type_error: 'Phone number must be a text value' })
  .trim()
  .min(7, 'Phone number must be at least 7 characters')
  .max(20, 'Phone number must not exceed 20 characters')
  .nullable()
  .optional()
  .or(z.literal(''))
  .transform((val) => (val && val.trim().length > 0 ? val.trim() : null));

export const adminIdParamSchema = z.object({ id: z.string().uuid('Invalid admin ID format') });
export const listAdminsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().min(1).max(255).optional(), status: z.enum(['ACTIVE', 'INACTIVE', 'SUSPENDED', 'DEACTIVATED']).optional(),
});
export const createAdminSchema = z.object({
  fullName: adminFullNameSchema.optional(),
  email: z.string().trim().toLowerCase().email().max(255), phone: phoneSchema.optional(),
  role: z.literal('ADMIN').optional(),
}).strict();
export const updateAdminSchema = z.object({
  fullName: adminFullNameSchema.optional(),
  phone: phoneSchema.nullable().optional(),
}).strict();
export const updateAdminStatusSchema = z.object({
  isActive: z.boolean(),
  deactivationReason: deactivationReasonSchema.optional(),
}).strict().superRefine((input, context) => {
  if (!input.isActive && input.deactivationReason === undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['deactivationReason'], message: 'Deactivation reason is required.' });
  }
});
