import { z } from 'zod';
import { DriverVerificationStage } from '@prisma/client';
import { DriverStatus } from '../types/admin-drivers.types.js';

export * from './admin-drivers.onboarding.validation.js';

// driver status transition path parameters schema
export const updateDriverStatusParamsSchema = z
  .object({
    id: z
      .string({ required_error: 'Driver ID is required' })
      .trim()
      .uuid('Driver ID must be a valid UUID'),
  })
  .strict();

export type UpdateDriverStatusParamsInput = z.infer<typeof updateDriverStatusParamsSchema>;

// driver status transition request body schema
export const updateDriverStatusSchema = z
  .object({
    status: z.nativeEnum(DriverStatus, {
      errorMap: () => ({
        message: 'Status must be a valid DriverStatus (ACTIVE or SUSPENDED)',
      }),
    }),
    reason: z
      .string()
      .trim()
      .max(1000, 'Reason must not exceed 1000 characters')
      .optional()
      .nullable(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.status === DriverStatus.SUSPENDED) {
      if (!data.reason || data.reason.trim().length < 10) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['reason'],
          message: 'Reason is mandatory and must be at least 10 characters when suspending a driver',
        });
      }
    }
  });

export type UpdateDriverStatusInput = z.infer<typeof updateDriverStatusSchema>;

// driver suspension & activation schemas
export const suspendDriverSchema = z
  .object({
    reason: z
      .string({ required_error: 'Suspension reason is required' })
      .trim()
      .min(10, 'Suspension reason must be at least 10 characters')
      .max(1000, 'Suspension reason must not exceed 1000 characters'),
  })
  .strict();

export type SuspendDriverInput = z.infer<typeof suspendDriverSchema>;

export const activateDriverSchema = z.object({}).strict();

export type ActivateDriverInput = z.infer<typeof activateDriverSchema>;

// driver bank verification schema
const bankRejectedFieldSchema = z.enum([
  'ACCOUNT_HOLDER_NAME',
  'ACCOUNT_NUMBER',
  'IFSC_CODE',
  'PASSBOOK',
]);

export const reviewDriverBankSchema = z
  .object({
    status: z.enum(['UNDER_REVIEW', 'APPROVED', 'REJECTED'], {
      errorMap: () => ({
        message: 'Status must be UNDER_REVIEW, APPROVED, or REJECTED',
      }),
    }),
    rejectedFields: z.array(bankRejectedFieldSchema).min(1).max(4).optional(),
    rejectionReason: z
      .string()
      .trim()
      .max(1000, 'Rejection reason must not exceed 1000 characters')
      .optional()
      .nullable(),
    fieldRejectionReasons: z
      .record(bankRejectedFieldSchema, z.string().trim().min(3).max(1000))
      .optional()
      .nullable(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.status !== 'REJECTED') {
      if (data.rejectedFields && data.rejectedFields.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rejectedFields'],
          message: 'rejectedFields is only allowed when status is REJECTED',
        });
      }
      return;
    }

    if (!data.rejectedFields || data.rejectedFields.length === 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rejectedFields'],
        message: 'At least one rejected field is required when rejecting bank details',
      });
      return;
    }

    const unique = new Set(data.rejectedFields);
    if (unique.size !== data.rejectedFields.length) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rejectedFields'],
        message: 'rejectedFields must not contain duplicates',
      });
    }

    const overall = data.rejectionReason?.trim() ?? '';
    const fieldReasons = data.fieldRejectionReasons ?? {};
    for (const field of data.rejectedFields) {
      const fieldReason = fieldReasons[field]?.trim() ?? '';
      if (!fieldReason && overall.length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['fieldRejectionReasons', field],
          message: `A reason is required for rejected field ${field} (fieldRejectionReasons.${field} or overall rejectionReason, min 3 chars)`,
        });
      }
    }
  });

export type ReviewDriverBankInput = z.infer<typeof reviewDriverBankSchema>;

// driver directory query schema
export const driverDirectoryQuerySchema = z
  .object({
    page: z.coerce
      .number({ invalid_type_error: 'Page must be a valid number' })
      .int('Page must be an integer')
      .positive('Page must be greater than 0')
      .default(1),

    limit: z.coerce
      .number({ invalid_type_error: 'Limit must be a valid number' })
      .int('Limit must be an integer')
      .min(1, 'Limit must be at least 1')
      .max(100, 'Limit cannot exceed 100')
      .default(10),

    status: z.preprocess(
      (value) => (value === 'ALL' ? undefined : value),
      z
        .nativeEnum(DriverStatus, {
          errorMap: () => ({
            message:
              'Invalid status filter. Must be one of ALL, PENDING_ONBOARDING, PENDING_REVIEW, ACTIVE, SUSPENDED',
          }),
        })
        .optional()
    ),

    vehicleType: z
      .string()
      .trim()
      .max(50, 'Vehicle type must not exceed 50 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

    zone: z
      .string()
      .trim()
      .max(100, 'Zone must not exceed 100 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

    regionId: z.string().uuid('Invalid region ID format').optional(),

    region: z
      .string()
      .trim()
      .max(120, 'Region must not exceed 120 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

    regions: z
      .union([z.string(), z.array(z.string())])
      .optional()
      .nullable()
      .transform((val) => {
        if (!val) return undefined;
        const rawList = Array.isArray(val) ? val : val.split(',');
        const cleaned = rawList
          .map((item) => item.trim())
          .filter((item) => item.length > 0);
        return cleaned.length > 0 ? cleaned : undefined;
      }),

    search: z
      .string()
      .trim()
      .max(100, 'Search term must not exceed 100 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

    sortBy: z
      .enum(['createdAt', 'updatedAt', 'fullName', 'driverCode', 'status'], {
        errorMap: () => ({
          message: 'SortBy must be one of createdAt, updatedAt, fullName, driverCode, status',
        }),
      })
      .default('createdAt'),

    sortOrder: z
      .enum(['asc', 'desc'], {
        errorMap: () => ({
          message: 'SortOrder must be either asc or desc',
        }),
      })
      .default('desc'),
  })
  .strict();

export type DriverDirectoryQueryInput = z.infer<typeof driverDirectoryQuerySchema>;

// onboarding directory query schema
export const onboardingDirectoryQuerySchema = z
  .object({
    page: z.coerce
      .number({ invalid_type_error: 'Page must be a valid number' })
      .int('Page must be an integer')
      .positive('Page must be greater than 0')
      .default(1),

    limit: z.coerce
      .number({ invalid_type_error: 'Limit must be a valid number' })
      .int('Limit must be an integer')
      .min(1, 'Limit must be at least 1')
      .max(100, 'Limit cannot exceed 100')
      .default(10),

    status: z.preprocess(
      (value) => (value === 'ALL' ? undefined : value),
      z
        .enum(
          [DriverStatus.PENDING_ONBOARDING, DriverStatus.PENDING_REVIEW, 'CORRECTIONS'],
          {
            errorMap: () => ({
              message:
                'Invalid status filter. Must be one of ALL, PENDING_ONBOARDING, PENDING_REVIEW, CORRECTIONS',
            }),
          }
        )
        .optional()
    ),

    search: z
      .string()
      .trim()
      .max(100, 'Search term must not exceed 100 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

    zone: z
      .string()
      .trim()
      .max(100, 'Zone must not exceed 100 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

    regionId: z.string().uuid('Invalid region ID format').optional(),

    region: z
      .string()
      .trim()
      .max(120, 'Region must not exceed 120 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : undefined)),

    regions: z
      .union([z.string(), z.array(z.string())])
      .optional()
      .nullable()
      .transform((val) => {
        if (!val) return undefined;
        const rawList = Array.isArray(val) ? val : val.split(',');
        const cleaned = rawList
          .map((item) => item.trim())
          .filter((item) => item.length > 0);
        return cleaned.length > 0 ? cleaned : undefined;
      }),

    verificationStage: z.nativeEnum(DriverVerificationStage).optional(),
  })
  .strict();

export type OnboardingDirectoryQueryInput = z.infer<typeof onboardingDirectoryQuerySchema>;

// payout settlement schema
export const settleDriverPayoutsSchema = z
  .object({
    driverIds: z
      .array(z.string().uuid({ message: 'Each driverId must be a valid UUID' }), {
        invalid_type_error: 'driverIds must be an array of UUIDs',
      })
      .min(1, 'driverIds array must contain at least 1 driver ID if provided')
      .optional()
      .nullable(),

    idempotencyKey: z
      .string({ required_error: 'idempotencyKey is required' })
      .trim()
      .min(8, 'idempotencyKey must be at least 8 characters')
      .max(100, 'idempotencyKey must not exceed 100 characters'),

    notes: z
      .string()
      .trim()
      .max(1000, 'notes must not exceed 1000 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
  })
  .strict();

export type SettleDriverPayoutsInput = z.infer<typeof settleDriverPayoutsSchema>;
