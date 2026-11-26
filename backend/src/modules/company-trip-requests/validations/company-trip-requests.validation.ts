import { z } from 'zod';
import { phoneSchema } from '../../../shared/validation/phone.js';
import { OrderStatus } from '../types/company-trip-requests.types.js';

export const tripRequestIdParamSchema = z.object({
  id: z.string().uuid('Trip request ID must be a valid UUID'),
});

// validate note format
function isValidNote(val: string | undefined): boolean {
  if (val === undefined || val === null) {
    return true;
  }
  const trimmed = val.trim();
  if (trimmed.length === 0) {
    return false;
  }
  const letterCount = (trimmed.match(/[a-zA-Z]/g) || []).length;
  return letterCount > 2;
}

// schema for creating trip request
export const createCompanyTripRequestSchema = z
  .object({
    eta: z.number().int().min(0).max(2147483647).optional(),
    distance: z.number().finite().min(0).max(99999999.99).optional(),
    tripType: z.string().optional().default('POINT_TO_POINT'),
    pickupAddress: z.string().min(1, 'Pickup address is required').max(500),
    pickupLatitude: z.number().min(-90, 'Pickup latitude must be between -90 and 90').max(90, 'Pickup latitude must be between -90 and 90'),
    pickupLongitude: z.number().min(-180, 'Pickup longitude must be between -180 and 180').max(180, 'Pickup longitude must be between -180 and 180'),
    dropAddress: z.string().min(1, 'Drop address is required').max(500),
    dropLatitude: z.number().min(-90, 'Drop latitude must be between -90 and 90').max(90, 'Drop latitude must be between -90 and 90'),
    dropLongitude: z.number().min(-180, 'Drop longitude must be between -180 and 180').max(180, 'Drop longitude must be between -180 and 180'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be in HH:mm or HH:mm:ss format'),
    note: z.string().max(2000).optional(),
    notes: z.string().max(2000).optional(),
    vehicleId: z.string().uuid('Select a valid company vehicle.').optional(),
    secondaryVehicleId: z.string().uuid('Select a valid secondary company vehicle.').optional(),
    category: z.enum(['DELIVERY', 'VEHICLE_CHANGE']).optional(),
    // Legacy fields remain accepted only for existing integrations. New B2B
    // clients must send vehicleId, from which these values are derived.
    vehicleType: z.string().min(1).max(100).optional(),
    automatic: z.boolean().optional(),
    isElectric: z.boolean().optional(),
    draft: z.boolean().optional(),
    contactName: z.string().max(150).optional(),
    contactPhone: phoneSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.vehicleId && (!data.vehicleType || data.automatic === undefined || data.isElectric === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Select a company vehicle.',
        path: ['vehicleId'],
      });
    }

    const category = data.category ?? 'DELIVERY';
    if (category === 'VEHICLE_CHANGE') {
      if (!data.vehicleId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Vehicle Change requires a primary vehicleId.',
          path: ['vehicleId'],
        });
      }
      if (!data.secondaryVehicleId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Vehicle Change requires a secondaryVehicleId.',
          path: ['secondaryVehicleId'],
        });
      }
      if (data.vehicleId && data.secondaryVehicleId && data.vehicleId === data.secondaryVehicleId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Primary and secondary vehicles must be different.',
          path: ['secondaryVehicleId'],
        });
      }
    } else if (data.secondaryVehicleId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'secondaryVehicleId is only allowed when category is VEHICLE_CHANGE.',
        path: ['secondaryVehicleId'],
      });
    }

    const now = new Date();
    const todayY = now.getFullYear();
    const todayM = String(now.getMonth() + 1).padStart(2, '0');
    const todayD = String(now.getDate()).padStart(2, '0');
    const todayDateString = `${todayY}-${todayM}-${todayD}`;

    // check reporting date is today or future
    if (data.date < todayDateString) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Reporting date must be today or after today's date",
        path: ['date'],
      });
    }

    // check combined date and time is not in past
    const formattedTime = data.time.length === 5 ? `${data.time}:00` : data.time;
    const scheduled = new Date(`${data.date}T${formattedTime}`);

    if (isNaN(scheduled.getTime())) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Invalid scheduled date or time',
        path: ['time'],
      });
    } else if (scheduled.getTime() < now.getTime() - 60000) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Reporting date and time must be at or after the submission time',
        path: ['time'],
      });
    }

    // validate note field if provided
    if (data.note !== undefined && !isValidNote(data.note)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Note must contain more than 2 letters and cannot be empty spaces or special characters only',
        path: ['note'],
      });
    }

    // validate notes alias if provided
    if (data.notes !== undefined && !isValidNote(data.notes)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Notes must contain more than 2 letters and cannot be empty spaces or special characters only',
        path: ['notes'],
      });
    }
  });

// schema for saving trip request draft
export const saveCompanyTripRequestDraftSchema = z
  .object({
    tripType: z.string().max(100).optional(),
    pickupAddress: z.string().max(500).optional().nullable(),
    pickupLatitude: z.number().min(-90, 'Pickup latitude must be between -90 and 90').max(90, 'Pickup latitude must be between -90 and 90').optional().nullable(),
    pickupLongitude: z.number().min(-180, 'Pickup longitude must be between -180 and 180').max(180, 'Pickup longitude must be between -180 and 180').optional().nullable(),
    dropAddress: z.string().max(500).optional().nullable(),
    dropLatitude: z.number().min(-90, 'Drop latitude must be between -90 and 90').max(90, 'Drop latitude must be between -90 and 90').optional().nullable(),
    dropLongitude: z.number().min(-180, 'Drop longitude must be between -180 and 180').max(180, 'Drop longitude must be between -180 and 180').optional().nullable(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional().nullable(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be in HH:mm or HH:mm:ss format').optional().nullable(),
    note: z.string().max(2000).optional().nullable(),
    notes: z.string().max(2000).optional().nullable(),
    vehicleType: z.string().max(100).optional().nullable(),
    vehicleId: z.string().uuid('Select a valid company vehicle.').optional().nullable(),
    secondaryVehicleId: z.string().uuid('Select a valid secondary company vehicle.').optional().nullable(),
    category: z.enum(['DELIVERY', 'VEHICLE_CHANGE']).optional().nullable(),
    automatic: z.boolean().optional().nullable(),
    isElectric: z.boolean().optional().nullable(),
    contactName: z.string().max(150).optional().nullable(),
    contactPhone: phoneSchema.optional().nullable(),
  })
  .superRefine((data, ctx) => {
    const category = data.category ?? 'DELIVERY';
    if (category !== 'VEHICLE_CHANGE' && data.secondaryVehicleId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'secondaryVehicleId is only allowed when category is VEHICLE_CHANGE.',
        path: ['secondaryVehicleId'],
      });
    }
    if (
      category === 'VEHICLE_CHANGE' &&
      data.vehicleId &&
      data.secondaryVehicleId &&
      data.vehicleId === data.secondaryVehicleId
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Primary and secondary vehicles must be different.',
        path: ['secondaryVehicleId'],
      });
    }

    // validate note if provided
    if (data.note !== undefined && data.note !== null && !isValidNote(data.note)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Note must contain more than 2 letters and cannot be empty spaces or special characters only',
        path: ['note'],
      });
    }

    // validate notes alias if provided
    if (data.notes !== undefined && data.notes !== null && !isValidNote(data.notes)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Notes must contain more than 2 letters and cannot be empty spaces or special characters only',
        path: ['notes'],
      });
    }
  });

// schema for listing trip requests
export const listCompanyTripRequestsSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  status: z.union([z.nativeEnum(OrderStatus), z.literal('COMPLETED')]).optional(),
  vehicleId: z.string().uuid('Select a valid company vehicle.').optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
  search: z.string().trim().max(200).optional(),
});

export const listCompanyOrdersQuerySchema = listCompanyTripRequestsSchema;

// schema for updating submitted trip request
export const updateCompanyTripRequestSchema = z
  .object({
    tripType: z.string().max(100).optional(),
    pickupAddress: z.string().min(1, 'Pickup address is required').max(500).optional(),
    pickupLatitude: z.number().min(-90, 'Pickup latitude must be between -90 and 90').max(90, 'Pickup latitude must be between -90 and 90').optional(),
    pickupLongitude: z.number().min(-180, 'Pickup longitude must be between -180 and 180').max(180, 'Pickup longitude must be between -180 and 180').optional(),
    dropAddress: z.string().min(1, 'Drop address is required').max(500).optional(),
    dropLatitude: z.number().min(-90, 'Drop latitude must be between -90 and 90').max(90, 'Drop latitude must be between -90 and 90').optional(),
    dropLongitude: z.number().min(-180, 'Drop longitude must be between -180 and 180').max(180, 'Drop longitude must be between -180 and 180').optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be in HH:mm or HH:mm:ss format').optional(),
    note: z.string().max(2000).optional(),
    notes: z.string().max(2000).optional(),
    vehicleId: z.string().uuid('Select a valid company vehicle.').optional(),
    secondaryVehicleId: z.string().uuid('Select a valid secondary company vehicle.').optional(),
    category: z.enum(['DELIVERY', 'VEHICLE_CHANGE']).optional(),
    vehicleType: z.string().max(100).optional(),
    automatic: z.boolean().optional(),
    isElectric: z.boolean().optional(),
    contactName: z.string().max(150).optional(),
    contactPhone: phoneSchema.optional(),
  })
  .superRefine((data, ctx) => {
    if (data.category !== undefined && data.category !== 'VEHICLE_CHANGE' && data.secondaryVehicleId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'secondaryVehicleId is only allowed when category is VEHICLE_CHANGE.',
        path: ['secondaryVehicleId'],
      });
    }
    if (
      data.category === 'VEHICLE_CHANGE' &&
      data.vehicleId &&
      data.secondaryVehicleId &&
      data.vehicleId === data.secondaryVehicleId
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Primary and secondary vehicles must be different.',
        path: ['secondaryVehicleId'],
      });
    }

    if (data.date) {
      const now = new Date();
      const todayY = now.getFullYear();
      const todayM = String(now.getMonth() + 1).padStart(2, '0');
      const todayD = String(now.getDate()).padStart(2, '0');
      const todayDateString = todayY + '-' + todayM + '-' + todayD;

      if (data.date < todayDateString) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Reporting date must be today or after today's date",
          path: ['date'],
        });
      }
    }

    if (data.date && data.time) {
      const formattedTime = data.time.length === 5 ? data.time + ':00' : data.time;
      const scheduled = new Date(data.date + 'T' + formattedTime);
      const now = new Date();

      if (isNaN(scheduled.getTime())) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Invalid scheduled date or time',
          path: ['time'],
        });
      } else if (scheduled.getTime() < now.getTime() - 60000) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Reporting date and time must be at or after the submission time',
          path: ['time'],
        });
      }
    }

    if (data.note !== undefined && !isValidNote(data.note)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Note must contain more than 2 letters and cannot be empty spaces or special characters only',
        path: ['note'],
      });
    }

    if (data.notes !== undefined && !isValidNote(data.notes)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Notes must contain more than 2 letters and cannot be empty spaces or special characters only',
        path: ['notes'],
      });
    }
  });

// schema for cancelling an order (CMP-008 / US-064)
export const cancelCompanyOrderSchema = z
  .object({
    reason: z
      .string({ required_error: 'Cancellation reason is required' })
      .trim()
      .min(10, 'Cancellation reason must be at least 10 characters long')
      .max(500, 'Cancellation reason cannot exceed 500 characters'),
  })
  .strict();

export type CancelCompanyOrderDto = z.infer<typeof cancelCompanyOrderSchema>;
