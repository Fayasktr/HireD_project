import { z } from 'zod';

const phonePattern = /^\+?[1-9]\d{7,14}$/;

export const createB2CPackageSchema = z
  .object({
    name: z.string().min(2).max(100),
    description: z.string().max(500).optional(),
    fixedPrice: z.number().positive('Fixed price must be positive'),
    includedKm: z.number().positive('Included KM must be positive'),
    extraKmRate: z.number().min(0, 'Extra KM rate cannot be negative'),
    includedWaitingMinutes: z.number().int().min(0).nullable().optional(),
    excessWaitingRatePerMin: z.number().min(0).nullable().optional(),
  })
  .strict();

export const updateB2CPackageSchema = z
  .object({
    name: z.string().min(2).max(100).optional(),
    description: z.string().max(500).optional(),
    fixedPrice: z.number().positive().optional(),
    includedKm: z.number().positive().optional(),
    extraKmRate: z.number().min(0).optional(),
    includedWaitingMinutes: z.number().int().min(0).nullable().optional(),
    excessWaitingRatePerMin: z.number().min(0).nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .strict();

export const createB2CTripSchema = z
  .object({
    tripType: z.enum(['ONE_WAY', 'ROUND_TRIP']).optional().default('ONE_WAY'),
    customerName: z.string().min(2, 'Customer name is required').max(150),
    customerPhone: z.string().regex(phonePattern, 'Invalid phone number format'),
    customerEmail: z.string().email('Invalid email format').max(255).optional(),
    extraContactPhone: z.string().regex(phonePattern, 'Invalid extra phone number format').optional(),
    packageId: z.string().uuid().optional(),
    pickupAddress: z.string().min(5, 'Pickup address is required'),
    pickupLatitude: z.number().min(-90).max(90).optional(),
    pickupLongitude: z.number().min(-180).max(180).optional(),
    dropAddress: z.string().min(5, 'Drop address is required').optional(),
    dropLatitude: z.number().min(-90).max(90).optional(),
    dropLongitude: z.number().min(-180).max(180).optional(),
    distanceKm: z.number().min(0).optional(),
    etaMinutes: z.number().int().min(0).optional(),
    pickupRegionId: z.string().uuid().optional(),
    driverId: z.string().uuid('Valid driverId is required'),
    scheduledAt: z.string().datetime({ message: 'scheduledAt must be an ISO 8601 datetime string' }),
    notes: z.string().max(1000).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.tripType === 'ONE_WAY' && (!data.dropAddress || data.dropAddress.trim().length < 5)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['dropAddress'],
        message: 'Drop address is required for ONE_WAY trips',
      });
    }
  });

export const submitCustomerFeedbackSchema = z
  .object({
    rating: z.number().int().min(1).max(5),
    feedback: z.string().max(1000).optional(),
  })
  .strict();
