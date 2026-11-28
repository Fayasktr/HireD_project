import { z } from 'zod';
import { phoneSchema } from '@shared/validation/phone.js';

export const customChecklistConfigItemSchema = z.object({
  id: z.string().trim().min(1).max(100),
  label: z.string().trim().min(1).max(255),
  required: z.boolean().default(true),
}).strict();

export const tripClassificationFields = {
  entityType: z.enum(['B2B', 'B2C']).optional().default('B2B'),
  category: z.enum(['DELIVERY', 'RETURN', 'VEHICLE_CHANGE', 'OTHER_WORKS']).optional().default('DELIVERY'),
  b2cType: z.enum(['ONE_WAY', 'ROUND_TRIP']).optional().nullable(),
  otpRequired: z.boolean().optional().default(true),
  customChecklistConfig: z.array(customChecklistConfigItemSchema).max(50).optional().nullable(),
};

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
    opsOverrideConfirm: z.boolean().optional().default(false),
    amount: z
      .number({ invalid_type_error: 'amount must be a number' })
      .positive('amount must be positive')
      .min(100.0, 'amount must be at least 100.00')
      .max(1000000.0, 'amount must not exceed 1,000,000.00')
      .optional()
      .nullable(),
    note: z.string().trim().max(500, 'note must not exceed 500 characters').optional().nullable(),
  })
  .strict();

export type DispatchAdminOrderInput = z.infer<typeof dispatchAdminOrderSchema>;

export const tripIdParamSchema = z
  .object({
    id: z
      .string()
      .trim()
      .refine(
        (val) => val === 'trp-current' || z.string().uuid().safeParse(val).success,
        { message: 'Invalid trip ID format. Must be an RFC 4122 UUID.' },
      ),
  })
  .strict();

export type TripIdParamInput = z.infer<typeof tripIdParamSchema>;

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
    opsOverrideConfirm: z.boolean().optional().default(false),
  })
  .strict();

export type ReassignTripInput = z.infer<typeof reassignTripSchema>;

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
    vehicleType: z.string().trim().min(1).max(100).optional().default('Car'),
    vehicleName: z.string().trim().max(100).optional().nullable(),
    vehicleNumber: z.string().trim().max(50).optional().nullable(),
    secondaryVehicleType: z.string().trim().min(1).max(100).optional().nullable(),
    secondaryVehicleName: z.string().trim().max(100).optional().nullable(),
    secondaryVehicleNumber: z.string().trim().max(50).optional().nullable(),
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
    opsOverrideConfirm: z.boolean().optional().default(false),
    isBackdated: z.boolean().optional(),
    manualEvidence: z.boolean().optional(),
    evidenceNotes: z.string().max(2000).optional(),
    ...tripClassificationFields,
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.category !== 'VEHICLE_CHANGE') return;

    const hasSecondary =
      Boolean(data.secondaryVehicleName?.trim()) || Boolean(data.secondaryVehicleType?.trim());
    if (!hasSecondary) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Vehicle Change requires secondaryVehicleName or secondaryVehicleType.',
        path: ['secondaryVehicleName'],
      });
    }

    const primaryNumber = data.vehicleNumber?.trim();
    const secondaryNumber = data.secondaryVehicleNumber?.trim();
    if (primaryNumber && secondaryNumber && primaryNumber === secondaryNumber) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Primary and secondary vehicles must be different.',
        path: ['secondaryVehicleNumber'],
      });
    }
  });

export type CreateDirectTripInput = z.infer<typeof createDirectTripSchema>;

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
