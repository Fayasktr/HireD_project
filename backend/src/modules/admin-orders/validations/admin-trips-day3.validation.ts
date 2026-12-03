import { TripCategory } from '@prisma/client';
import { z } from 'zod';
import { phoneSchema } from '@shared/validation/phone';

export const editPreStartTripSchema = z
  .object({
    vehicleNeeded: z.string().trim().min(2).max(100).optional(),
    pickupAddress: z.string().trim().min(5).max(500).optional(),
    pickupLatitude: z.number().min(-90).max(90).optional(),
    pickupLongitude: z.number().min(-180).max(180).optional(),
    dropAddress: z.string().trim().min(5).max(500).optional(),
    dropLatitude: z.number().min(-90).max(90).optional(),
    dropLongitude: z.number().min(-180).max(180).optional(),
    driverId: z.string().uuid('driverId must be a valid UUID').optional(),
    pickupRegionId: z.string().uuid('pickupRegionId must be a valid UUID').nullable().optional(),
    contactName: z.string().trim().min(2).max(150).optional(),
    contactPhone: phoneSchema.optional(),
    customerEmail: z.string().trim().email('Invalid customerEmail').max(255).nullable().optional(),
    extraContactPhone: phoneSchema.nullable().optional(),
    scheduledAt: z.coerce
      .date()
      .refine((d) => !Number.isNaN(d.getTime()), { message: 'Invalid scheduledAt ISO datetime' })
      .optional(),
    notes: z.string().trim().max(2000).nullable().optional(),
    company: z.string().trim().min(2).max(200).optional(),
    otpRequired: z.boolean().optional(),
    tripAmount: z.number().min(100).max(1000000).optional(),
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
      .nullable()
      .optional(),
    driverMessage: z.string().trim().max(1000).nullable().optional(),
    reason: z.string().trim().min(5, 'reason must be at least 5 characters').max(1000).optional(),
    opsOverrideConfirm: z.boolean().optional(),
  })
  .strict()
  .refine(
    (data) =>
      data.vehicleNeeded !== undefined ||
      data.pickupAddress !== undefined ||
      data.pickupLatitude !== undefined ||
      data.pickupLongitude !== undefined ||
      data.dropAddress !== undefined ||
      data.dropLatitude !== undefined ||
      data.dropLongitude !== undefined ||
      data.driverId !== undefined ||
      data.pickupRegionId !== undefined ||
      data.contactName !== undefined ||
      data.contactPhone !== undefined ||
      data.customerEmail !== undefined ||
      data.extraContactPhone !== undefined ||
      data.scheduledAt !== undefined ||
      data.notes !== undefined ||
      data.company !== undefined ||
      data.otpRequired !== undefined ||
      data.tripAmount !== undefined ||
      data.customChecklistConfig !== undefined ||
      data.driverMessage !== undefined,
    { message: 'At least one editable trip field must be provided' },
  );

export type EditPreStartTripInput = z.infer<typeof editPreStartTripSchema>;

export const editTripAmountSchema = z
  .object({
    tripAmount: z
      .number({ required_error: 'tripAmount is required' })
      .min(0, 'tripAmount must be non-negative')
      .max(10_000_000, 'tripAmount exceeds maximum allowed'),
    reason: z
      .string({ required_error: 'reason is required' })
      .trim()
      .min(5, 'reason must be at least 5 characters')
      .max(1000, 'reason must not exceed 1000 characters'),
  })
  .strict();

export type EditTripAmountInput = z.infer<typeof editTripAmountSchema>;

export const createBackdatedTripSchema = z
  .object({
    scheduledAt: z.coerce
      .date({ required_error: 'scheduledAt is required' })
      .refine((d) => !Number.isNaN(d.getTime()), { message: 'Invalid scheduledAt ISO datetime' }),
    driverId: z.string().uuid('driverId must be a valid UUID'),
    clientName: z.string().trim().min(2).max(200),
    companyId: z.string().uuid('companyId must be a valid UUID').optional().nullable(),
    pickupRegionId: z.string().uuid('pickupRegionId must be a valid UUID').nullish(),
    contactPersonName: z.string().trim().min(2).max(150),
    contactPersonPhone: phoneSchema,
    pickupAddress: z.string().trim().min(5).max(500),
    dropAddress: z.string().trim().min(5).max(500),
    pickupLatitude: z.number().min(-90).max(90).optional().default(0),
    pickupLongitude: z.number().min(-180).max(180).optional().default(0),
    dropLatitude: z.number().min(-90).max(90).optional().default(0),
    dropLongitude: z.number().min(-180).max(180).optional().default(0),
    vehicleNeeded: z.string().trim().min(2).max(100),
    startOdometerReading: z.number().min(0, 'startOdometerReading must be >= 0'),
    endOdometerReading: z.number().positive('endOdometerReading must be > 0'),
    justification: z
      .string({ required_error: 'justification is required' })
      .trim()
      .min(10, 'justification must be at least 10 characters')
      .max(1000, 'justification must not exceed 1000 characters'),
    evidencePhotos: z.array(z.string().trim().min(1).max(512)).max(10).optional().default([]),
    tripAmount: z.number().min(0).max(1000000).optional().default(0),
    driverSplitPercent: z.number().min(0).max(100).optional().default(70),
    category: z.enum([TripCategory.DELIVERY, TripCategory.RETURN, TripCategory.VEHICLE_CHANGE, TripCategory.OTHER_WORKS]).optional().default(TripCategory.DELIVERY),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.endOdometerReading <= data.startOdometerReading) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['endOdometerReading'],
        message: 'endOdometerReading must be greater than startOdometerReading',
      });
    }
  });

export type CreateBackdatedTripInput = z.infer<typeof createBackdatedTripSchema>;

export const rejectBackdatedTripSchema = z
  .object({
    reason: z
      .string({ required_error: 'reason is required' })
      .trim()
      .min(5, 'reason must be at least 5 characters')
      .max(1000, 'reason must not exceed 1000 characters'),
  })
  .strict();

export type RejectBackdatedTripInput = z.infer<typeof rejectBackdatedTripSchema>;

export const pendingReviewsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).optional().default(1),
    limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  })
  .strict();

export type PendingReviewsQueryInput = z.infer<typeof pendingReviewsQuerySchema>;
