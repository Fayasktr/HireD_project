import { z } from 'zod';
import { phoneSchema } from '../../../shared/validation/phone.js';
import { MANAGEABLE_STAFF_ROLES } from '../../../shared/constants/staff-roles.js';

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
  .nullable()
  .optional()
  .superRefine((val, ctx) => {
    if (!val) return;
    const result = phoneSchema.safeParse(val);
    if (!result.success) {
      for (const issue of result.error.issues) {
        ctx.addIssue(issue);
      }
    }
  })
  .transform((val) => {
    if (val === undefined) return undefined;
    if (val === null || val === '') return null;
    return val;
  });

const manageableStaffRoleSchema = z.enum(MANAGEABLE_STAFF_ROLES);

const regionIdsSchema = z
  .array(z.string().uuid('Invalid region ID format'))
  .transform((ids) => [...new Set(ids)])
  .optional();

export const adminIdParamSchema = z.object({ id: z.string().uuid('Invalid staff ID format') });

export const listAdminsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(10),
  search: z.string().trim().min(1).max(255).optional(),
  status: z.enum(['ACTIVE', 'INVITED', 'INACTIVE', 'SUSPENDED', 'DEACTIVATED']).optional(),
  role: manageableStaffRoleSchema.optional(),
  regionId: z.string().uuid('Invalid region ID format').optional(),
});

const requiredAdminPhoneSchema = z
  .string({
    required_error: 'Phone number is required',
    invalid_type_error: 'Phone number must be a text value',
  })
  .trim()
  .min(1, 'Phone number is required')
  .pipe(phoneSchema);

export const createAdminSchema = z.object({
  fullName: adminFullNameSchema.optional(),
  email: z.string().trim().toLowerCase().email().max(255),
  phone: requiredAdminPhoneSchema,
  role: manageableStaffRoleSchema.optional(),
  regionIds: regionIdsSchema,
  canViewPrices: z.boolean().optional(),
}).strict();

export const updateAdminSchema = z.object({
  fullName: adminFullNameSchema.optional(),
  phone: adminPhoneSchema,
  role: manageableStaffRoleSchema.optional(),
  regionIds: regionIdsSchema,
  canViewPrices: z.boolean().optional(),
}).strict();

export const updateAdminStatusSchema = z.object({
  isActive: z.boolean(),
  deactivationReason: deactivationReasonSchema.optional(),
}).strict().superRefine((input, context) => {
  if (!input.isActive && input.deactivationReason === undefined) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['deactivationReason'], message: 'Deactivation reason is required.' });
  }
});
