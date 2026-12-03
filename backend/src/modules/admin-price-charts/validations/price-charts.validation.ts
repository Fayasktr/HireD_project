import { ClientPricingMode } from '@prisma/client';
import { z } from 'zod';
import { MAX_CREDIT_AMOUNT } from '@shared/credit/revolving-credit.helper';

export const companyIdParamSchema = z
  .object({
    id: z.string().uuid('Invalid company ID'),
  })
  .strict();

export const tripIdParamSchema = z
  .object({
    id: z.string().uuid('Invalid trip ID'),
  })
  .strict();

export const clientPricingModeSchema = z.nativeEnum(ClientPricingMode);

interface BandRange {
  minDistanceKm: number;
  maxDistanceKm?: number | null;
}

// bands must start at 0 and chain with no gaps or overlaps
function validateContinuousBands(bands: BandRange[], ctx: z.RefinementCtx): void {
  bands.forEach((band, i) => {
    const issue = (message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, message, path: ['bands', i] });
    const isLast = i === bands.length - 1;

    if (i === 0 && band.minDistanceKm !== 0) issue('First band must start at 0 km');
    if (band.maxDistanceKm != null && band.maxDistanceKm <= band.minDistanceKm) {
      issue('maxDistanceKm must be greater than minDistanceKm');
    }
    if (!isLast && band.maxDistanceKm == null) {
      issue('Only the last band can be open-ended');
    }
    if (i > 0 && bands[i - 1].maxDistanceKm !== band.minDistanceKm) {
      issue('Bands must be continuous with no gaps or overlaps');
    }
  });
}

export const clientPriceChartBandSchema = z
  .object({
    minDistanceKm: z.number().min(0, 'minDistanceKm cannot be negative'),
    maxDistanceKm: z.number().positive().optional().nullable(),
    ratePerKm: z.number().min(0, 'ratePerKm cannot be negative'),
    baseFare: z.number().min(0).default(0),
  })
  .strict()
  .refine((b) => b.baseFare > 0 || b.ratePerKm > 0, {
    message: 'Each band must have a positive baseFare or ratePerKm',
  });

export const upsertClientPriceChartSchema = z
  .object({
    name: z.string().min(1).max(100),
    isDefault: z.boolean().default(false),
    pricingMode: clientPricingModeSchema.default('EXCESS_KM'),
    effectiveFrom: z.string().datetime().optional(),
    bands: z.array(clientPriceChartBandSchema).min(1, 'At least one distance band is required'),
  })
  .strict()
  .superRefine((data, ctx) => validateContinuousBands(data.bands, ctx));

export const driverPayoutChartBandSchema = z
  .object({
    minDistanceKm: z.number().min(0, 'minDistanceKm cannot be negative'),
    maxDistanceKm: z.number().positive().optional().nullable(),
    standardRate: z.number().positive('standardRate must be positive'),
    afterEightRate: z.number().positive('afterEightRate must be positive'),
  })
  .strict();

export const upsertDriverPayoutChartSchema = z
  .object({
    name: z.string().min(1).max(100),
    effectiveFrom: z.string().datetime().optional(),
    bands: z.array(driverPayoutChartBandSchema).min(1, 'At least one distance band is required'),
  })
  .strict()
  .superRefine((data, ctx) => validateContinuousBands(data.bands, ctx));

export const updateCreditLimitSchema = z
  .object({
    creditLimit: z
      .number()
      .finite('Credit limit must be a valid finite number')
      .min(0, 'Credit limit cannot be negative')
      .max(MAX_CREDIT_AMOUNT, 'Credit limit cannot exceed ₹1,00,00,00,000'),
  })
  .strict();

const optionalQueryCoord = (min: number, max: number, label: string) =>
  z.preprocess(
    (val) => (typeof val === 'string' && val.trim() === '' ? Number.NaN : val),
    z.coerce
      .number()
      .finite(`${label} must be a valid finite number`)
      .min(min, `${label} must be between ${min} and ${max}`)
      .max(max, `${label} must be between ${min} and ${max}`)
      .optional(),
  );

export const estimateClientFareQuerySchema = z
  .object({
    distanceKm: z.preprocess(
      (val) => (typeof val === 'string' && val.trim() === '' ? Number.NaN : val),
      z.coerce
        .number()
        .finite('distanceKm must be a valid finite number')
        .positive('distanceKm must be greater than zero')
        .max(100000, 'distanceKm exceeds maximum supported distance')
        .optional(),
    ),
    pickupLat: optionalQueryCoord(-90, 90, 'pickupLat'),
    pickupLng: optionalQueryCoord(-180, 180, 'pickupLng'),
    dropLat: optionalQueryCoord(-90, 90, 'dropLat'),
    dropLng: optionalQueryCoord(-180, 180, 'dropLng'),
  })
  .strict()
  .superRefine((data, ctx) => {
    const coords = [data.pickupLat, data.pickupLng, data.dropLat, data.dropLng];
    const presentCount = coords.filter((v) => v !== undefined).length;

    if (presentCount > 0 && presentCount < 4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'pickupLat, pickupLng, dropLat, and dropLng must all be provided together',
        path: ['pickupLat'],
      });
    }

    if (presentCount === 0 && data.distanceKm === undefined) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Either distanceKm or all route coordinates are required',
        path: ['distanceKm'],
      });
    }
  });

export const proposeOutsourcedShareSchema = z
  .object({
    outsourcedAmount: z.number().positive('Outsourced payout amount must be greater than zero').max(99999999.99)
      .refine(value => /^\d+(\.\d{1,2})?$/.test(String(value)), 'Use at most two decimal places'),
    notes: z.string().max(1000).optional(),
  })
  .strict();

export const staffEvidenceSchema = z
  .object({
    startOdometerReading: z.number().min(0, 'startOdometerReading cannot be negative'),
    endOdometerReading: z.number().positive('endOdometerReading must be positive'),
    startOdometerPhotoKey: z.string().min(1).max(512).optional(),
    endOdometerPhotoKey: z.string().min(1).max(512).optional(),
    vehiclePhotos: z.array(z.string().min(1).max(512)).max(20).optional(),
    notes: z.string().max(1000).optional(),
  })
  .strict()
  .refine((data) => data.endOdometerReading > data.startOdometerReading, {
    message: 'endOdometerReading must be strictly greater than startOdometerReading',
    path: ['endOdometerReading'],
  });
