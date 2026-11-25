import { z } from 'zod';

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

export const clientPriceChartBandSchema = z
  .object({
    minDistanceKm: z.number().min(0, 'minDistanceKm cannot be negative'),
    maxDistanceKm: z.number().positive().optional().nullable(),
    ratePerKm: z.number().positive('ratePerKm must be positive'),
    baseFare: z.number().min(0).default(0),
  })
  .strict();

export const upsertClientPriceChartSchema = z
  .object({
    name: z.string().min(1).max(100),
    isDefault: z.boolean().default(false),
    effectiveFrom: z.string().datetime().optional(),
    bands: z.array(clientPriceChartBandSchema).min(1, 'At least one distance band is required'),
  })
  .strict();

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
  .strict();

export const updateCreditLimitSchema = z
  .object({
    creditLimit: z.number().min(0, 'Credit limit cannot be negative'),
  })
  .strict();

export const estimateClientFareQuerySchema = z
  .object({
    distanceKm: z.coerce
      .number()
      .finite('distanceKm must be a valid finite number')
      .positive('distanceKm must be greater than zero')
      .max(100000, 'distanceKm exceeds maximum supported distance'),
  })
  .strict();

export const proposeOutsourcedShareSchema = z
  .object({
    outsourcedAmount: z.number().positive('Outsourced payout amount must be greater than zero'),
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
