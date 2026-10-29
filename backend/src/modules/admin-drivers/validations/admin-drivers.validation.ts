/**
 * ==============================================================================
 * Admin Drivers Validation Schemas
 * File: src/modules/admin-drivers/validations/admin-drivers.validation.ts
 *
 * Strict Zod validation with .strict() enforcing zero unexpected properties.
 * Implements ADM-007 (US-018) and ADM-008 (US-019) validation schemas.
 * ==============================================================================
 */

import { z } from 'zod';
import { DriverDocumentType, DriverDocumentSide, DriverStatus, DriverDocumentStatus } from '../types/admin-drivers.types.js';

const INDIAN_MOBILE_REGEX = /^\+91[6-9]\d{9}$/;
const PINCODE_REGEX = /^\d{6}$/;

// ==============================================================================
// ADM-007: Walk-in Driver Creation Schema
// ==============================================================================

export const createAdminDriverSchema = z
  .object({
    fullName: z
      .string({ required_error: 'Full name is required' })
      .trim()
      .min(2, 'Full name must be at least 2 characters')
      .max(150, 'Full name must not exceed 150 characters'),

    phone: z
      .string({ required_error: 'Phone number is required' })
      .trim()
      .regex(
        INDIAN_MOBILE_REGEX,
        'Phone number must be a valid 10-digit Indian mobile number prefixed with +91 (e.g. +919876543210)'
      ),

    email: z
      .string()
      .trim()
      .email('Invalid email address format')
      .max(255, 'Email must not exceed 255 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim().toLowerCase() : null)),

    zone: z
      .string()
      .trim()
      .max(100, 'Zone must not exceed 100 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),

    pincode: z
      .string()
      .trim()
      .regex(PINCODE_REGEX, 'Pincode must be exactly 6 digits')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),

    locality: z
      .string()
      .trim()
      .max(150, 'Locality must not exceed 150 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),

    vehicleType: z
      .string()
      .trim()
      .max(30, 'Vehicle type must not exceed 30 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),

    vehicleNumber: z
      .string()
      .trim()
      .max(20, 'Vehicle number must not exceed 20 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),

    vehicleModel: z
      .string()
      .trim()
      .max(150, 'Vehicle model must not exceed 150 characters')
      .optional()
      .nullable()
      .or(z.literal(''))
      .transform((val) => (val && val.trim().length > 0 ? val.trim() : null)),
  })
  .strict();

export type CreateAdminDriverInput = z.infer<typeof createAdminDriverSchema>;

// ==============================================================================
// ADM-008: 1. Driver ID Path Parameter Schema
// GET /api/v1/admin/drivers/:id/documents
// ==============================================================================
export const driverIdParamSchema = z
  .object({
    id: z
      .string({ required_error: 'Driver ID is required' })
      .trim()
      .uuid('Driver ID must be a valid UUID'),
  })
  .strict();

export type DriverIdParamInput = z.infer<typeof driverIdParamSchema>;

// ==============================================================================
// ADM-008: 2. Review Document Path Parameters Schema
// PATCH /api/v1/admin/drivers/:id/documents/:docType
// ==============================================================================
export const reviewDocumentParamsSchema = z
  .object({
    id: z
      .string({ required_error: 'Driver ID is required' })
      .trim()
      .uuid('Driver ID must be a valid UUID'),
    docType: z.nativeEnum(DriverDocumentType, {
      errorMap: () => ({
        message: 'Invalid document type. Must be one of PCC, PAN, AADHAAR, DRIVING_LICENCE',
      }),
    }),
  })
  .strict();

export type ReviewDocumentParamsInput = z.infer<typeof reviewDocumentParamsSchema>;

// ==============================================================================
// ADM-008: 3. Review Document Request Body Schema
// PATCH /api/v1/admin/drivers/:id/documents/:docType
// ==============================================================================
export const reviewDriverDocumentSchema = z
  .object({
    status: z.enum(['APPROVED', 'REJECTED'], {
      errorMap: () => ({
        message: 'Status must be either APPROVED or REJECTED',
      }),
    }),
    side: z
      .nativeEnum(DriverDocumentSide, {
        errorMap: () => ({
          message: 'Side must be one of SINGLE, FRONT, BACK',
        }),
      })
      .optional(),
    rejectionReason: z
      .string()
      .trim()
      .max(1000, 'Rejection reason must not exceed 1000 characters')
      .optional()
      .nullable(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.status === 'REJECTED') {
      if (!data.rejectionReason || data.rejectionReason.trim().length < 3) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['rejectionReason'],
          message: 'Rejection reason is mandatory when rejecting a document (minimum 3 characters)',
        });
      }
    }
  });

export type ReviewDriverDocumentInput = z.infer<typeof reviewDriverDocumentSchema>;


// ==============================================================================
// Driver Onboarding Desk: Batch Review & Submit Schema (.strict())
// POST /api/v1/admin/driver-onboarding/:id/submit
// ==============================================================================

export const batchReviewOnboardingSlotSchema = z
  .object({
    documentType: z.nativeEnum(DriverDocumentType, {
      errorMap: () => ({
        message: 'Invalid document type. Must be one of PCC, PAN, AADHAAR, DRIVING_LICENCE',
      }),
    }),
    side: z.nativeEnum(DriverDocumentSide, {
      errorMap: () => ({
        message: 'Invalid side. Must be one of SINGLE, FRONT, BACK',
      }),
    }),
    status: z.enum([DriverDocumentStatus.APPROVED, DriverDocumentStatus.REJECTED], {
      errorMap: () => ({
        message: 'Invalid review status. Must be APPROVED or REJECTED',
      }),
    }),
    rejectionReason: z
      .string()
      .trim()
      .max(1000, 'Rejection reason must not exceed 1000 characters')
      .optional()
      .nullable(),
  })
  .strict()
  .refine(
    (data) => {
      if (data.status === DriverDocumentStatus.REJECTED) {
        return (
          typeof data.rejectionReason === 'string' &&
          data.rejectionReason.trim().length >= 3
        );
      }
      return true;
    },
    {
      message: 'Rejection reason is required (minimum 3 characters) when status is REJECTED',
      path: ['rejectionReason'],
    }
  );

export type BatchReviewOnboardingSlotInput = z.infer<typeof batchReviewOnboardingSlotSchema>;

export const batchReviewOnboardingDocumentsSchema = z
  .object({
    // Empty reviews allowed when only bankDocument is submitted.
    reviews: z
      .array(batchReviewOnboardingSlotSchema, {
        invalid_type_error: 'reviews must be an array of document slot review objects',
      })
      .max(6, 'reviews array cannot exceed 6 document slot decisions')
      .default([]),
    bankDocument: z
      .object({
        status: z.enum([DriverDocumentStatus.APPROVED, DriverDocumentStatus.REJECTED], {
          errorMap: () => ({
            message: 'Invalid bank document status. Must be APPROVED or REJECTED',
          }),
        }),
        rejectionReason: z
          .string()
          .trim()
          .max(1000, 'Rejection reason must not exceed 1000 characters')
          .optional()
          .nullable(),
      })
      .strict()
      .refine(
        (data) => {
          if (data.status === DriverDocumentStatus.REJECTED) {
            return (
              typeof data.rejectionReason === 'string' &&
              data.rejectionReason.trim().length >= 3
            );
          }
          return true;
        },
        {
          message:
            'Rejection reason is required (minimum 3 characters) when bank document status is REJECTED',
          path: ['rejectionReason'],
        }
      )
      .optional()
      .nullable(),
    autoActivate: z.boolean().default(true),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.reviews.length === 0 && !data.bankDocument) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['reviews'],
        message:
          'Provide at least one KYC slot in reviews, or include bankDocument to review the passbook',
      });
      return;
    }

    const seen = new Set<string>();
    for (let i = 0; i < data.reviews.length; i++) {
      const r = data.reviews[i];
      const slotKey = r.documentType + '_' + r.side;

      // 1. Duplicate check
      if (seen.has(slotKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['reviews', i],
          message: 'Duplicate review entry for document slot ' + r.documentType + ' (' + r.side + ')',
        });
      }
      seen.add(slotKey);

      // 2. Side topology check
      if (r.documentType === DriverDocumentType.PCC || r.documentType === DriverDocumentType.PAN) {
        if (r.side !== DriverDocumentSide.SINGLE) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['reviews', i, 'side'],
            message: 'Document type ' + r.documentType + ' only supports side SINGLE',
          });
        }
      } else {
        if (r.side === DriverDocumentSide.SINGLE) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['reviews', i, 'side'],
            message: 'Document type ' + r.documentType + ' requires side FRONT or BACK',
          });
        }
      }
    }
  });

export type BatchReviewOnboardingDocumentsInput = z.infer<typeof batchReviewOnboardingDocumentsSchema>;
export const submitOnboardingReviewSchema = batchReviewOnboardingDocumentsSchema;
export type SubmitOnboardingReviewInput = BatchReviewOnboardingDocumentsInput;

// ==============================================================================
// ADM-009: Driver Status Transition Path Parameters Schema
// PATCH /api/v1/admin/drivers/:id/status
// ==============================================================================
export const updateDriverStatusParamsSchema = z
  .object({
    id: z
      .string({ required_error: 'Driver ID is required' })
      .trim()
      .uuid('Driver ID must be a valid UUID'),
  })
  .strict();

export type UpdateDriverStatusParamsInput = z.infer<typeof updateDriverStatusParamsSchema>;

// ==============================================================================
// ADM-009: Driver Status Transition Request Body Schema
// PATCH /api/v1/admin/drivers/:id/status
// ==============================================================================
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

// ==============================================================================
// ADM-010: Driver Suspension & Activation Request Body Schemas (.strict())
// ==============================================================================

/**
 * Request payload schema for POST /api/v1/admin/drivers/:id/suspend
 */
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

/**
 * Request payload schema for POST /api/v1/admin/drivers/:id/activate
 */
export const activateDriverSchema = z
  .object({})
  .strict();

export type ActivateDriverInput = z.infer<typeof activateDriverSchema>;

// ==============================================================================
// Driver Bank Verification Desk
// PATCH /api/v1/admin/drivers/:id/bank
// ==============================================================================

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

// ==============================================================================
// ADM-011 (US-023): Driver Directory Query Validation Schema
// GET /api/v1/admin/drivers
// ==============================================================================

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
      z.nativeEnum(DriverStatus, {
        errorMap: () => ({
          message:
            'Invalid status filter. Must be one of ALL, PENDING_ONBOARDING, PENDING_REVIEW, ACTIVE, SUSPENDED',
        }),
      }).optional()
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

/**
 * GET /api/v1/admin/driver-onboarding
 * Slimmer query surface than the general driver directory.
 * Only PENDING_ONBOARDING / PENDING_REVIEW drivers are returned (never ACTIVE).
 * `CORRECTIONS` = drivers with ≥1 RE_UPLOADED document in that queue.
 */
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
          [
            DriverStatus.PENDING_ONBOARDING,
            DriverStatus.PENDING_REVIEW,
            'CORRECTIONS',
          ],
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
  })
  .strict();

export type OnboardingDirectoryQueryInput = z.infer<typeof onboardingDirectoryQuerySchema>;

// ==============================================================================
// ADM-034 (US-077): Driver Wallet Settlement & Payout Dispersal Desk Schema
// ==============================================================================

export const settleDriverPayoutsSchema = z
  .object({
    driverIds: z
      .array(
        z.string().uuid({ message: 'Each driverId must be a valid UUID' }),
        { invalid_type_error: 'driverIds must be an array of UUIDs' }
      )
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

// Bank passbook review uses the same decision rules as a KYC review, without a side.
export const reviewBankDocumentSchema = reviewDriverDocumentSchema
  .innerType()
  .omit({ side: true })
  .superRefine((data, ctx) => {
    if (data.status === 'REJECTED' && (!data.rejectionReason || data.rejectionReason.length < 3)) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['rejectionReason'], message: 'Rejection reason is mandatory when rejecting a document (minimum 3 characters)' });
    }
  });
