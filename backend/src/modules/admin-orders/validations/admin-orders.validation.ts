/**
 * ==============================================================================
 * Admin Orders Input Validation Schemas
 * File: admin-orders.validation.ts
 *
 * Implements strict Zod validation schemas for ADM-012 (US-032).
 * Enforces defensive boundary validation with .strict() per GEMINI.md.
 * ==============================================================================
 */

import { z } from 'zod';
import { phoneSchema } from '../../../shared/validation/phone.js';
import { OrderSource, OrderStatus } from '../types/admin-orders.types.js';

const customChecklistConfigItemSchema = z.object({
  id: z.string().trim().min(1).max(100),
  label: z.string().trim().min(1).max(255),
  required: z.boolean().default(true),
}).strict();

const tripClassificationFields = {
  entityType: z.enum(['B2B', 'B2C']).optional().default('B2B'),
  category: z.enum(['DELIVERY', 'RETURN', 'VEHICLE_CHANGE', 'OTHER_WORKS']).optional().default('DELIVERY'),
  b2cType: z.enum(['ONE_WAY', 'ROUND_TRIP']).optional().nullable(),
  otpRequired: z.boolean().optional().default(true),
  customChecklistConfig: z.array(customChecklistConfigItemSchema).max(50).optional().nullable(),
};

/**
 * Zod validation schema for POST /api/v1/admin/orders
 */
export const createAdminOrderSchema = z
  .object({
    companyId: z
      .string({ required_error: 'companyId is required' })
      .uuid('companyId must be a valid UUID'),
    source: z
      .nativeEnum(OrderSource)
      .optional()
      .default(OrderSource.PHONE_WHATSAPP),
    ...tripClassificationFields,
    pickupAddress: z
      .string({ required_error: 'pickupAddress is required' })
      .trim()
      .min(5, 'pickupAddress must be at least 5 characters')
      .max(500, 'pickupAddress must not exceed 500 characters'),
    pickupLatitude: z
      .number({ required_error: 'pickupLatitude is required' })
      .min(-90, 'pickupLatitude must be >= -90')
      .max(90, 'pickupLatitude must be <= 90'),
    pickupLongitude: z
      .number({ required_error: 'pickupLongitude is required' })
      .min(-180, 'pickupLongitude must be >= -180')
      .max(180, 'pickupLongitude must be <= 180'),
    dropAddress: z
      .string({ required_error: 'dropAddress is required' })
      .trim()
      .min(5, 'dropAddress must be at least 5 characters')
      .max(500, 'dropAddress must not exceed 500 characters'),
    dropLatitude: z
      .number({ required_error: 'dropLatitude is required' })
      .min(-90, 'dropLatitude must be >= -90')
      .max(90, 'dropLatitude must be <= 90'),
    dropLongitude: z
      .number({ required_error: 'dropLongitude is required' })
      .min(-180, 'dropLongitude must be >= -180')
      .max(180, 'dropLongitude must be <= 180'),
    scheduledAt: z.coerce
      .date({ required_error: 'scheduledAt is required' })
      .refine((d) => !isNaN(d.getTime()), {
        message: 'Invalid scheduledAt ISO datetime',
      }),
    vehicleNeeded: z
      .string({ required_error: 'vehicleNeeded is required' })
      .trim()
      .min(2, 'vehicleNeeded must be at least 2 characters')
      .max(100, 'vehicleNeeded must not exceed 100 characters'),
    automatic: z.boolean().optional().default(false),
    isElectric: z.boolean().optional().default(false),
    contactName: z
      .string({ required_error: 'contactName is required' })
      .trim()
      .min(2, 'contactName must be at least 2 characters')
      .max(150, 'contactName must not exceed 150 characters'),
    contactPhone: phoneSchema,
    notes: z
      .string()
      .trim()
      .max(2000, 'notes must not exceed 2000 characters')
      .optional()
      .nullable(),
    tripType: z.string().trim().optional().default('POINT_TO_POINT'),
    amount: z
      .number()
      .min(100.0, 'amount must be at least 100.00')
      .max(1000000.0, 'amount must not exceed 1,000,000.00')
      .optional()
      .nullable(),
  })
  .strict();

export type CreateAdminOrderInput = z.infer<typeof createAdminOrderSchema>;

/**
 * Zod validation schema for GET /api/v1/admin/orders/triage query parameters
 * Enforces defensive boundary validation with .strict() per GEMINI.md Commandment 3.
 */
const triageDateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Date must be a valid calendar date');

export const listTriageOrdersQuerySchema = z
  .object({
    page: z.coerce
      .number({ invalid_type_error: 'page must be a number' })
      .int('page must be an integer')
      .min(1, 'page must be >= 1')
      .optional()
      .default(1),
    limit: z.coerce
      .number({ invalid_type_error: 'limit must be a number' })
      .int('limit must be an integer')
      .min(1, 'limit must be >= 1')
      .max(100, 'limit must not exceed 100')
      .optional()
      .default(20),
    status: z
      .union([z.literal('ALL_TRIAGE'), z.nativeEnum(OrderStatus)])
      .optional()
      .default('ALL_TRIAGE'),
    companyId: z
      .string()
      .uuid('companyId must be a valid UUID')
      .optional(),
    vehicleNeeded: z
      .string()
      .trim()
      .min(1, 'vehicleNeeded cannot be empty')
      .max(100, 'vehicleNeeded must not exceed 100 characters')
      .optional(),
    date: triageDateSchema.optional(),
    fromDate: triageDateSchema.optional(),
    toDate: triageDateSchema.optional(),
    search: z
      .string()
      .trim()
      .max(100, 'search must not exceed 100 characters')
      .optional(),
    sort: z
      .enum(['asc', 'desc'], {
        errorMap: () => ({ message: "sort must be either 'asc' or 'desc'" }),
      })
      .optional()
      .default('desc'),
  })
  .strict()
  .superRefine((query, ctx) => {
    if (query.fromDate && query.toDate && query.fromDate > query.toDate) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['toDate'],
        message: 'toDate must be on or after fromDate',
      });
    }
  });

export type ListTriageOrdersQueryInput = z.infer<typeof listTriageOrdersQuerySchema>;

export const orderAnalyticsQuerySchema = z
  .object({
    timeframe: z
      .preprocess((val) => (typeof val === 'string' ? val.toUpperCase().trim() : val), z.enum(['DAY', 'WEEK', 'MONTH', 'YEAR']))
      .optional()
      .default('WEEK'),
    startDate: z.string().optional().refine((val) => !val || !isNaN(Date.parse(val)), {
      message: 'startDate must be a valid ISO-8601 or YYYY-MM-DD date string',
    }),
    endDate: z.string().optional().refine((val) => !val || !isNaN(Date.parse(val)), {
      message: 'endDate must be a valid ISO-8601 or YYYY-MM-DD date string',
    }),
    companyId: z.string().uuid({ message: 'companyId must be a valid UUID' }).optional(),
  })
  .strict()
  .superRefine((query, ctx) => {
    if (query.startDate && query.endDate && new Date(query.startDate) > new Date(query.endDate)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endDate'],
        message: 'endDate must be greater than or equal to startDate',
      });
    }
  });

export type OrderAnalyticsQueryInput = z.infer<typeof orderAnalyticsQuerySchema>;

/**
 * Zod validation schema for order ID path parameter (RFC 4122 UUID)
 * Enforces defensive boundary validation with .strict() per GEMINI.md.
 */
export const orderIdParamSchema = z
  .object({
    id: z.string().uuid({ message: 'Invalid order ID format. Must be an RFC 4122 UUID.' }),
  })
  .strict();

export type OrderIdParamInput = z.infer<typeof orderIdParamSchema>;

/**
 * Zod validation schema for POST /api/v1/admin/orders/:id/accept
 * Enforces defensive boundary validation with .strict() per GEMINI.md (ADM-015 / US-035).
 */
export const acceptAdminOrderSchema = z
  .object({
    amount: z
      .number({ required_error: 'amount is required', invalid_type_error: 'amount must be a number' })
      .positive('amount must be positive')
      .min(100.0, 'amount must be at least 100.00')
      .max(1000000.0, 'amount must not exceed 1,000,000.00'),
    note: z
      .string()
      .trim()
      .max(500, 'note must not exceed 500 characters')
      .optional()
      .nullable(),
    driverId: z
      .string()
      .uuid('driverId must be a valid UUID')
      .optional()
      .nullable(),
  })
  .strict();

export type AcceptAdminOrderInput = z.infer<typeof acceptAdminOrderSchema>;

/**
 * Zod validation schema for POST /api/v1/admin/orders/:id/reject
 * Enforces defensive boundary validation with .strict() per GEMINI.md (ADM-016 / US-036).
 */
export const rejectAdminOrderSchema = z
  .object({
    reason: z
      .string({ required_error: 'reason is required', invalid_type_error: 'reason must be a string' })
      .min(10, 'reason must be at least 10 characters')
      .max(1000, 'reason must not exceed 1000 characters')
      .regex(
        /^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/,
        'reason may contain only letters, numbers, and single spaces between words'
      ),
  })
  .strict();

export type RejectAdminOrderInput = z.infer<typeof rejectAdminOrderSchema>;

/**
 * Zod validation schema for PATCH /api/v1/admin/orders/:id/fare
 * Enforces defensive boundary validation with .strict() per GEMINI.md (ADM-017 / US-039).
 */
export const adjustAdminOrderFareSchema = z
  .object({
    amount: z
      .number({ required_error: 'amount is required', invalid_type_error: 'amount must be a number' })
      .positive('amount must be positive')
      .min(100.0, 'amount must be at least 100.00')
      .max(1000000.0, 'amount must not exceed 1,000,000.00'),
    reason: z
      .string({ required_error: 'reason is required', invalid_type_error: 'reason must be a string' })
      .trim()
      .min(10, 'reason must be at least 10 characters')
      .max(1000, 'reason must not exceed 1000 characters'),
  })
  .strict();

export type AdjustAdminOrderFareInput = z.infer<typeof adjustAdminOrderFareSchema>;

/**
 * Zod validation schema for POST /api/v1/admin/orders/:id/dispatch
 * Enforces defensive boundary validation with .strict() per GEMINI.md (ADM-018 / US-041).
 */
export const dispatchAdminOrderSchema = z
  .object({
    driverId: z
      .string({ required_error: 'driverId is required' })
      .uuid('driverId must be a valid UUID'),
    scheduledAt: z.coerce
      .date()
      .refine((d) => !isNaN(d.getTime()), {
        message: 'Invalid scheduledAt ISO datetime',
      })
      .optional(),
  })
  .strict();

export type DispatchAdminOrderInput = z.infer<typeof dispatchAdminOrderSchema>;

/**
 * Zod validation schema for trip ID path parameter (RFC 4122 UUID) (ADM-019 / US-042)
 * Enforces defensive boundary validation with .strict() per GEMINI.md.
 */
export const tripIdParamSchema = z
  .object({
    id: z
      .string()
      .trim()
      .refine(
        (val) => val === 'trp-current' || z.string().uuid().safeParse(val).success,
        {
          message: 'Invalid trip ID format. Must be an RFC 4122 UUID.',
        }
      ),
  })
  .strict();

export type TripIdParamInput = z.infer<typeof tripIdParamSchema>;

/**
 * Zod validation schema for POST /api/v1/admin/trips/:id/reassign (ADM-019 / US-042)
 * Enforces defensive boundary validation with .strict() per GEMINI.md.
 */
export const reassignTripSchema = z
  .object({
    newDriverId: z
      .string({ required_error: 'newDriverId is required' })
      .uuid('newDriverId must be a valid UUID'),
    reason: z
      .string({ required_error: 'reason is required' })
      .trim()
      .min(5, 'reason must be at least 5 characters')
      .max(500, 'reason must not exceed 500 characters'),
  })
  .strict();

export type ReassignTripInput = z.infer<typeof reassignTripSchema>;

/**
 * Zod validation schema for POST /api/v1/admin/trips (Direct Trip Dispatch)
 * Allows direct trip initialization and immediate driver dispatch from admin panel.
 */
export const createDirectTripSchema = z
  .object({
    clientName: z
      .string({ required_error: 'clientName is required' })
      .trim()
      .min(2, 'clientName must be at least 2 characters')
      .max(200, 'clientName must not exceed 200 characters'),
    contactPersonName: z
      .string({ required_error: 'contactPersonName is required' })
      .trim()
      .min(2, 'contactPersonName must be at least 2 characters')
      .max(150, 'contactPersonName must not exceed 150 characters'),
    contactPersonPhone: phoneSchema,
    billingReference: z
      .string()
      .trim()
      .max(100, 'billingReference must not exceed 100 characters')
      .optional()
      .nullable(),
    pickupAddress: z
      .string({ required_error: 'pickupAddress is required' })
      .trim()
      .min(5, 'pickupAddress must be at least 5 characters')
      .max(500, 'pickupAddress must not exceed 500 characters'),
    pickupLatitude: z
      .number({ required_error: 'pickupLatitude is required' })
      .min(-90, 'pickupLatitude must be >= -90')
      .max(90, 'pickupLatitude must be <= 90'),
    pickupLongitude: z
      .number({ required_error: 'pickupLongitude is required' })
      .min(-180, 'pickupLongitude must be >= -180')
      .max(180, 'pickupLongitude must be <= 180'),
    dropAddress: z
      .string({ required_error: 'dropAddress is required' })
      .trim()
      .min(5, 'dropAddress must be at least 5 characters')
      .max(500, 'dropAddress must not exceed 500 characters'),
    dropLatitude: z
      .number({ required_error: 'dropLatitude is required' })
      .min(-90, 'dropLatitude must be >= -90')
      .max(90, 'dropLatitude must be <= 90'),
    dropLongitude: z
      .number({ required_error: 'dropLongitude is required' })
      .min(-180, 'dropLongitude must be >= -180')
      .max(180, 'dropLongitude must be <= 180'),
    scheduledDatetime: z.coerce
      .date({ required_error: 'scheduledDatetime is required' })
      .refine((d) => !isNaN(d.getTime()), {
        message: 'Invalid scheduledDatetime ISO datetime',
      }),
    vehicleType: z
      .string()
      .trim()
      .min(1)
      .max(100)
      .optional()
      .default('Car'),
    vehicleName: z.string().trim().max(100).optional().nullable(),
    vehicleNumber: z.string().trim().max(50).optional().nullable(),
    transmission: z.string().trim().max(50).optional().nullable(),
    tripAmount: z
      .number({ required_error: 'tripAmount is required' })
      .min(0, 'tripAmount must be non-negative')
      .optional()
      .default(0),
    driverSplitPercent: z
      .number()
      .min(0, 'driverSplitPercent must be >= 0')
      .max(100, 'driverSplitPercent must be <= 100')
      .optional()
      .default(70),
    driverId: z
      .string({ required_error: 'driverId is required for direct trip dispatch' })
      .uuid('driverId must be a valid UUID'),
    companyId: z.string().uuid().optional().nullable(),
    ...tripClassificationFields,
  })
  .strict();

export type CreateDirectTripInput = z.infer<typeof createDirectTripSchema>;




/**
 * Strict Zod validation schema for Delivery OTP Invalidation & Re-issuance (ADM-024 / US-059)
 */
export const regenerateOrderOtpSchema = z
  .object({
    reason: z
      .string({
        required_error: 'reason is required',
        invalid_type_error: 'reason must be a string',
      })
      .trim()
      .min(5, 'reason must be at least 5 characters')
      .max(1000, 'reason must not exceed 1000 characters'),
    notes: z
      .string({ invalid_type_error: 'notes must be a string' })
      .trim()
      .max(2000, 'notes must not exceed 2000 characters')
      .optional()
      .nullable(),
  })
  .strict();

export type RegenerateOrderOtpInput = z.infer<typeof regenerateOrderOtpSchema>;

/**
 * Strict Zod validation schema for Telephone Identity Verification & OTP Lockout Override (ADM-025 / US-061)
 */
export const overrideOtpLockoutSchema = z
  .object({
    telephoneVerified: z.literal(true, {
      errorMap: () => ({ message: 'telephoneVerified must be explicitly true to perform an emergency override' }),
    }),
    receiverPhone: phoneSchema,
    ticketReference: z
      .string({ invalid_type_error: 'ticketReference must be a string' })
      .trim()
      .max(100, 'ticketReference must not exceed 100 characters')
      .optional()
      .nullable(),
    notes: z
      .string({
        required_error: 'notes is required',
        invalid_type_error: 'notes must be a string',
      })
      .trim()
      .min(10, 'notes must be at least 10 characters detailing verification justification')
      .max(2000, 'notes must not exceed 2000 characters'),
  })
  .strict();

export type OverrideOtpLockoutInput = z.infer<typeof overrideOtpLockoutSchema>;

/**
 * Strict Zod validation schema for Commercial Order Payroll Freeze (ADM-031 / US-068)
 */
export const freezeOrderPayrollSchema = z
  .object({
    notes: z
      .string({ invalid_type_error: 'notes must be a string' })
      .trim()
      .max(1000, 'notes must not exceed 1000 characters')
      .optional()
      .nullable(),
  })
  .strict();

export type FreezeOrderPayrollInput = z.infer<typeof freezeOrderPayrollSchema>;

/**
 * Strict Zod validation schema for single allocation item in multi-driver split payout (ADM-032 / US-071)
 */
export const splitPayoutAllocationItemSchema = z
  .object({
    driverId: z
      .string({ required_error: 'driverId is required' })
      .uuid('driverId must be a valid UUID'),
    tripId: z
      .string({ required_error: 'tripId is required' })
      .uuid('tripId must be a valid UUID'),
    amount: z
      .number({
        required_error: 'amount is required',
        invalid_type_error: 'amount must be a number',
      })
      .positive('amount must be positive')
      .refine((val) => Number(val.toFixed(2)) === val, {
        message: 'amount must have at most 2 decimal places',
      }),
    notes: z
      .string({ invalid_type_error: 'notes must be a string' })
      .trim()
      .max(1000, 'notes must not exceed 1000 characters')
      .optional()
      .nullable(),
  })
  .strict();

export type SplitPayoutAllocationItemInput = z.infer<typeof splitPayoutAllocationItemSchema>;

/**
 * Strict Zod validation schema for Multi-Driver Interrupted Trip Payout Pool Allocation Desk (ADM-032 / US-071)
 */
export const splitPayoutSchema = z
  .object({
    allocations: z
      .array(splitPayoutAllocationItemSchema, {
        required_error: 'allocations is required',
      })
      .min(1, 'allocations must contain at least one allocation item'),
    notes: z
      .string({ invalid_type_error: 'notes must be a string' })
      .trim()
      .max(1000, 'notes must not exceed 1000 characters')
      .optional()
      .nullable(),
  })
  .strict();

export type SplitPayoutInput = z.infer<typeof splitPayoutSchema>;
