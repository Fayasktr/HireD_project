import { B2cTripType, TripCategory, TripEntityType } from '@prisma/client';
import { z } from 'zod';
import { phoneSchema } from '@shared/validation/phone';
import { OrderSource, OrderStatus } from '../types/admin-orders.types';
import { tripClassificationFields } from './admin-orders-operations.validation';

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
    pickupRegionId: z.string().uuid().optional(),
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
    amount: z
      .number()
      .min(100.0, 'amount must be at least 100.00')
      .max(1000000.0, 'amount must not exceed 1,000,000.00')
      .optional()
      .nullable(),
  })
  .strict();

export type CreateAdminOrderInput = z.infer<typeof createAdminOrderSchema>;

export const updateAdminOrderSchema = z
  .object({
    pickupRegionId: z.string().uuid('pickupRegionId must be a valid UUID').optional(),
    pickupAddress: z
      .string()
      .trim()
      .min(5, 'pickupAddress must be at least 5 characters')
      .max(500, 'pickupAddress must not exceed 500 characters')
      .optional(),
    pickupLatitude: z.number().min(-90).max(90).optional(),
    pickupLongitude: z.number().min(-180).max(180).optional(),
    dropAddress: z
      .string()
      .trim()
      .min(5, 'dropAddress must be at least 5 characters')
      .max(500, 'dropAddress must not exceed 500 characters')
      .optional(),
    dropLatitude: z.number().min(-90).max(90).optional(),
    dropLongitude: z.number().min(-180).max(180).optional(),
    scheduledAt: z.coerce
      .date()
      .refine((d) => !isNaN(d.getTime()), {
        message: 'Invalid scheduledAt ISO datetime',
      })
      .optional(),
    vehicleNeeded: z
      .string()
      .trim()
      .min(2, 'vehicleNeeded must be at least 2 characters')
      .max(100, 'vehicleNeeded must not exceed 100 characters')
      .optional(),
    automatic: z.boolean().optional(),
    isElectric: z.boolean().optional(),
    contactName: z
      .string()
      .trim()
      .min(2, 'contactName must be at least 2 characters')
      .max(150, 'contactName must not exceed 150 characters')
      .optional(),
    contactPhone: phoneSchema.optional(),
    contactEmail: z
      .string()
      .trim()
      .email('contactEmail must be a valid email address')
      .max(255)
      .optional()
      .nullable(),
    additionalPhones: z.array(phoneSchema).max(5).optional(),
    workType: z.string().trim().max(100).optional().nullable(),
    otpRequired: z.boolean().optional(),
    yardRuleRequired: z.boolean().optional(),
    customChecklistConfig: z
      .array(
        z.object({
          id: z.string().trim().min(1).max(60),
          label: z.string().trim().min(1).max(200),
          type: z.enum(['checkbox', 'photo', 'number', 'text']).optional(),
          required: z.boolean().optional(),
        }),
      )
      .max(15)
      .optional()
      .nullable(),
    amount: z
      .number()
      .min(100.0, 'amount must be at least 100.00')
      .max(1000000.0, 'amount must not exceed 1,000,000.00')
      .optional()
      .nullable(),
    notes: z
      .string()
      .trim()
      .max(2000, 'notes must not exceed 2000 characters')
      .optional()
      .nullable(),
  })
  .strict();

export type UpdateAdminOrderInput = z.infer<typeof updateAdminOrderSchema>;

const triageDateSchema = z.string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format')
  .refine((value) => {
    const parsed = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
  }, 'Date must be a valid calendar date');

const triageBooleanSchema = z.preprocess((val) => {
  if (typeof val === 'string') {
    const lower = val.toLowerCase().trim();
    if (lower === 'true' || lower === '1') return true;
    if (lower === 'false' || lower === '0') return false;
  }
  return val;
}, z.boolean());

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
    companyId: z.string().uuid('companyId must be a valid UUID').optional(),
    vehicleNeeded: z
      .string()
      .trim()
      .min(1, 'vehicleNeeded cannot be empty')
      .max(100, 'vehicleNeeded must not exceed 100 characters')
      .optional(),
    date: triageDateSchema.optional(),
    fromDate: triageDateSchema.optional(),
    toDate: triageDateSchema.optional(),
    search: z.string().trim().max(100, 'search must not exceed 100 characters').optional(),
    entityType: z.nativeEnum(TripEntityType).optional(),
    category: z.nativeEnum(TripCategory).optional(),
    b2cType: z.nativeEnum(B2cTripType).optional(),
    regionId: z.string().uuid('regionId must be a valid UUID').optional(),
    includeCompleted: triageBooleanSchema.optional(),
    isBackdated: triageBooleanSchema.optional(),
    hasDiscrepancy: triageBooleanSchema.optional(),
    isDiscrepancyHeld: triageBooleanSchema.optional(),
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

export const orderIdParamSchema = z
  .object({
    id: z.string().uuid({ message: 'Invalid order ID format. Must be an RFC 4122 UUID.' }),
  })
  .strict();

export type OrderIdParamInput = z.infer<typeof orderIdParamSchema>;

export const acceptAdminOrderSchema = z
  .object({
    amount: z
      .number({ invalid_type_error: 'amount must be a number' })
      .positive('amount must be positive')
      .min(100.0, 'amount must be at least 100.00')
      .max(1000000.0, 'amount must not exceed 1,000,000.00')
      .optional()
      .nullable(),
    note: z.string().trim().max(500, 'note must not exceed 500 characters').optional().nullable(),
    driverId: z.string().uuid('driverId must be a valid UUID').optional().nullable(),
    opsOverrideConfirm: z.boolean().optional().default(false),
  })
  .strict();

export const estimateOrderQuerySchema = z
  .object({
    driverId: z.string().uuid('driverId must be a valid UUID').optional(),
    distanceKm: z.coerce.number().min(0.1).max(5000).optional(),
    pickupLatitude: z.coerce.number().min(-90).max(90).optional(),
    pickupLongitude: z.coerce.number().min(-180).max(180).optional(),
    dropLatitude: z.coerce.number().min(-90).max(90).optional(),
    dropLongitude: z.coerce.number().min(-180).max(180).optional(),
  })
  .strict();

export const candidateDriversQuerySchema = z
  .object({
    scheduledAt: z.coerce
      .date({ invalid_type_error: 'Invalid scheduledAt ISO datetime' })
      .refine((d) => !isNaN(d.getTime()), { message: 'Invalid scheduledAt ISO datetime' })
      .optional(),
    pickupLatitude: z.coerce.number().min(-90).max(90).optional(),
    pickupLongitude: z.coerce.number().min(-180).max(180).optional(),
    excludeTripId: z.string().uuid('excludeTripId must be a valid UUID').optional(),
    regionId: z.string().uuid('regionId must be a valid UUID').optional(),
  })
  .strict();

export type EstimateOrderQueryInput = z.infer<typeof estimateOrderQuerySchema>;

export type AcceptAdminOrderInput = z.infer<typeof acceptAdminOrderSchema>;

export const rejectAdminOrderSchema = z
  .object({
    reason: z
      .string({ required_error: 'reason is required', invalid_type_error: 'reason must be a string' })
      .min(10, 'reason must be at least 10 characters')
      .max(1000, 'reason must not exceed 1000 characters')
      .regex(
        /^[A-Za-z0-9]+(?: [A-Za-z0-9]+)*$/,
        'reason may contain only letters, numbers, and single spaces between words',
      ),
  })
  .strict();

export type RejectAdminOrderInput = z.infer<typeof rejectAdminOrderSchema>;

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

export const creditDecisionSchema = z
  .object({
    action: z.enum(['APPROVE', 'REJECT']),
    reason: z
      .string({ required_error: 'reason is required' })
      .trim()
      .min(5, 'reason must be at least 5 characters')
      .max(1000, 'reason must not exceed 1000 characters'),
    amount: z
      .number({ invalid_type_error: 'amount must be a number' })
      .positive('amount must be positive')
      .min(100.0, 'amount must be at least 100.00')
      .max(1000000.0, 'amount must not exceed 1,000,000.00')
      .optional(),
    driverId: z.string().uuid('driverId must be a valid UUID').optional().nullable(),
    opsOverrideConfirm: z.boolean().optional().default(false),
  })
  .strict();

export type CreditDecisionInput = z.infer<typeof creditDecisionSchema>;

export * from './admin-orders-operations.validation';
