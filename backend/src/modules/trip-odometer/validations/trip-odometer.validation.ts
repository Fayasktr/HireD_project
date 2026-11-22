import { z } from 'zod';

export const startOdometerSchema = z
  .object({
    readingKm: z.number().positive('Odometer reading must be greater than zero'),
    photoKey: z.string().min(5, 'Odometer photo key is required'),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
  })
  .strict();

export const endOdometerSchema = z
  .object({
    readingKm: z.number().positive('Odometer reading must be greater than zero'),
    photoKey: z.string().min(5, 'Odometer photo key is required'),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    gpsDistanceKm: z.number().min(0, 'GPS distance cannot be negative').optional(),
  })
  .strict();

export const odometerExplanationSchema = z
  .object({
    explanation: z
      .string()
      .min(10, 'Explanation must be at least 10 characters')
      .max(1000, 'Explanation cannot exceed 1000 characters'),
  })
  .strict();

export const resolveOdometerDiscrepancySchema = z
  .object({
    action: z.enum(['ACCEPT', 'ADJUST']),
    adjustedDistanceKm: z.number().positive('Adjusted distance must be greater than zero').optional(),
    resolutionNotes: z.string().min(5, 'Resolution notes are required').max(1000),
  })
  .strict()
  .refine(
    (data) => {
      if (data.action === 'ADJUST' && (data.adjustedDistanceKm === undefined || data.adjustedDistanceKm <= 0)) {
        return false;
      }
      return true;
    },
    {
      message: 'adjustedDistanceKm is required and must be positive when action is ADJUST',
      path: ['adjustedDistanceKm'],
    }
  );

export const discrepancyQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    isDiscrepancyHeld: z
      .enum(['true', 'false'])
      .optional()
      .transform((val) => (val === undefined ? undefined : val === 'true')),
  })
  .strict();
