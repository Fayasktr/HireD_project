import { z } from 'zod';
import {
  DriverDocumentType,
  DriverDocumentSide,
  DriverDocumentStatus,
} from '../types/admin-drivers.types.js';

const INDIAN_MOBILE_REGEX = /^\+91[6-9]\d{9}$/;
const PINCODE_REGEX = /^\d{6}$/;

// walk-in driver creation schema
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

// driver ID path parameter schema
export const driverIdParamSchema = z
  .object({
    id: z
      .string({ required_error: 'Driver ID is required' })
      .trim()
      .uuid('Driver ID must be a valid UUID'),
  })
  .strict();

export type DriverIdParamInput = z.infer<typeof driverIdParamSchema>;

// review document path parameters schema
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

// review document request body schema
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

// onboarding batch review schemas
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

      if (seen.has(slotKey)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['reviews', i],
          message: 'Duplicate review entry for document slot ' + r.documentType + ' (' + r.side + ')',
        });
      }
      seen.add(slotKey);

      if (r.documentType === DriverDocumentType.PCC || r.documentType === DriverDocumentType.PAN) {
        if (r.side !== DriverDocumentSide.SINGLE) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['reviews', i, 'side'],
            message: 'Document type ' + r.documentType + ' only supports side SINGLE',
          });
        }
      } else if (r.side === DriverDocumentSide.SINGLE) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['reviews', i, 'side'],
          message: 'Document type ' + r.documentType + ' requires side FRONT or BACK',
        });
      }
    }
  });

export type BatchReviewOnboardingDocumentsInput = z.infer<
  typeof batchReviewOnboardingDocumentsSchema
>;
export const submitOnboardingReviewSchema = batchReviewOnboardingDocumentsSchema;
export type SubmitOnboardingReviewInput = BatchReviewOnboardingDocumentsInput;

export const reviewBankDocumentSchema = reviewDriverDocumentSchema
  .innerType()
  .omit({ side: true })
  .superRefine((data, ctx) => {
    if (
      data.status === 'REJECTED' &&
      (!data.rejectionReason || data.rejectionReason.length < 3)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['rejectionReason'],
        message:
          'Rejection reason is mandatory when rejecting a document (minimum 3 characters)',
      });
    }
  });
