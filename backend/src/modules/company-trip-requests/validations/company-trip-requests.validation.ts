import { z } from 'zod';
import {
  inlineCompanyVehicleSchema,
  VEHICLE_CATEGORIES,
  VEHICLE_FUEL_TYPES,
  VEHICLE_TRANSMISSIONS,
} from '@modules/company-vehicles/index';
import { phoneSchema } from '@shared/validation/phone';
import { normalizeIndianRegistrationNumber } from '@shared/validation/vehicle-registration.util';
import { OrderStatus } from '../types/company-trip-requests.types';
import {
  B2B_TRIP_CATEGORIES,
  CHECKLIST_STEP_TYPES,
} from '../constants/company-trip-requests.constants';

export const draftInlineVehicleSchema = z
  .object({
    makeAndModel: z.string().trim().max(150).optional().nullable(),
    registrationNumber: z
      .string()
      .trim()
      .max(20)
      .transform(normalizeIndianRegistrationNumber)
      .optional()
      .nullable(),
    vehicleType: z.enum(VEHICLE_CATEGORIES).optional().nullable(),
    transmission: z.enum(VEHICLE_TRANSMISSIONS).optional().nullable(),
    fuelType: z.enum(VEHICLE_FUEL_TYPES).optional().nullable(),
  })
  .strict();

export const b2bTripCategorySchema = z.enum(B2B_TRIP_CATEGORIES);

export const checklistStepTypeSchema = z.enum(CHECKLIST_STEP_TYPES);

export const customChecklistItemSchema = z
  .object({
    id: z.string().trim().min(1).max(100).optional(),
    label: z.string().trim().min(1, 'Checklist item label is required').max(255),
    type: checklistStepTypeSchema.optional(),
    required: z.boolean(),
  })
  .strict();

export const tripRequestIdParamSchema = z.object({
  id: z.string().uuid('Trip request ID must be a valid UUID'),
});

const requiredContactEmailSchema = z.string().trim().min(1, 'Receiver contact email is required')
  .email('Enter a valid contact email address').max(255);

export const contactEmailSchema = z
  .union([
    requiredContactEmailSchema,
    z.literal(''),
  ])
  .transform((val) => (val === '' ? null : val));

export const additionalPhonesSchema = z
  .array(phoneSchema)
  .max(3, 'Maximum 3 additional phone numbers allowed');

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
    estimatedAmount: z.number().finite().nonnegative().max(99999999.99).optional(),
    pickupAddress: z.string().min(1, 'Pickup address is required').max(500),
    pickupShortName: z.string().trim().max(150).optional().nullable(),
    pickupLatitude: z.number().min(-90, 'Pickup latitude must be between -90 and 90').max(90, 'Pickup latitude must be between -90 and 90'),
    pickupLongitude: z.number().min(-180, 'Pickup longitude must be between -180 and 180').max(180, 'Pickup longitude must be between -180 and 180'),
    dropAddress: z.string().min(1, 'Drop address is required').max(500),
    dropShortName: z.string().trim().max(150).optional().nullable(),
    dropLatitude: z.number().min(-90, 'Drop latitude must be between -90 and 90').max(90, 'Drop latitude must be between -90 and 90'),
    dropLongitude: z.number().min(-180, 'Drop longitude must be between -180 and 180').max(180, 'Drop longitude must be between -180 and 180'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be in HH:mm or HH:mm:ss format'),
    note: z.string().max(2000).optional(),
    notes: z.string().max(2000).optional(),
    vehicleId: z.string().uuid('Select a valid company vehicle.').optional(),
    newVehicle: inlineCompanyVehicleSchema.optional().nullable(),
    // Legacy fields remain accepted only for existing integrations. New B2B
    // clients send vehicleId or newVehicle, from which these values are derived.
    vehicleType: z.string().min(1).max(100).optional(),
    automatic: z.boolean().optional(),
    isElectric: z.boolean().optional(),
    draft: z.boolean().optional(),
    contactName: z.string().trim().max(150).optional(),
    contactPhone: phoneSchema.optional(),
    additionalPhones: additionalPhonesSchema.optional(),
    contactEmail: contactEmailSchema.optional().nullable(),
    category: b2bTripCategorySchema.optional().default('DELIVERY'),
    secondaryVehicleId: z.string().uuid('Select a valid secondary company vehicle.').optional().nullable(),
    newSecondaryVehicle: inlineCompanyVehicleSchema.optional().nullable(),
    workType: z.string().trim().max(100, 'Work type cannot exceed 100 characters').optional().nullable(),
    otpRequired: z.boolean().optional(),
    yardRuleRequired: z.boolean().optional(),
    customChecklistConfig: z.array(customChecklistItemSchema).max(50).optional().nullable(),
    pickupRegionId: z.string().uuid('Select a valid pickup region.').optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.vehicleId && data.newVehicle) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Choose either a saved vehicle or enter new vehicle details, not both',
        path: ['newVehicle'],
      });
    }

    if (data.secondaryVehicleId && data.newSecondaryVehicle) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Choose either a saved secondary vehicle or enter new secondary vehicle details, not both',
        path: ['newSecondaryVehicle'],
      });
    }

    if (data.category === 'VEHICLE_CHANGE') {
      if (!data.secondaryVehicleId && !data.newSecondaryVehicle) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Secondary vehicle is required for vehicle change requests',
          path: ['secondaryVehicleId'],
        });
      } else if (data.vehicleId && data.secondaryVehicleId && data.secondaryVehicleId === data.vehicleId) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Secondary vehicle must differ from primary vehicle',
          path: ['secondaryVehicleId'],
        });
      } else if (
        data.newVehicle &&
        data.newSecondaryVehicle &&
        data.newVehicle.registrationNumber === data.newSecondaryVehicle.registrationNumber
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Secondary vehicle must differ from primary vehicle',
          path: ['newSecondaryVehicle', 'registrationNumber'],
        });
      }
    }

    if (data.category !== 'OTHER_WORKS') {
      if (data.otpRequired === false) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Closure OTP is required for this trip category',
          path: ['otpRequired'],
        });
      }
      if (data.customChecklistConfig && data.customChecklistConfig.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Custom checklist is only supported for other works requests',
          path: ['customChecklistConfig'],
        });
      }
    }
    if (!data.vehicleId && !data.newVehicle && (!data.vehicleType || data.automatic === undefined || data.isElectric === undefined)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Select a company vehicle or enter vehicle details.',
        path: ['vehicleId'],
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

    // require receiver contact for non-draft trip requests
    if (!data.draft) {
      if (!data.contactName || data.contactName.trim().length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Receiver contact person name is required (at least 2 characters)',
          path: ['contactName'],
        });
      }
      if (!data.contactPhone || !data.contactPhone.trim()) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Receiver contact phone number is required',
          path: ['contactPhone'],
        });
      }
      if (!data.contactEmail) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Receiver contact email is required',
          path: ['contactEmail'],
        });
      }
    }

    if (data.additionalPhones && data.additionalPhones.length > 0) {
      const seen = new Set<string>(data.contactPhone ? [data.contactPhone] : []);
      for (const extra of data.additionalPhones) {
        if (seen.has(extra)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: 'Additional phone numbers must be unique and different from the primary phone',
            path: ['additionalPhones'],
          });
          break;
        }
        seen.add(extra);
      }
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
    pickupAddress: z.string().max(500).optional().nullable(),
    pickupShortName: z.string().trim().max(150).optional().nullable(),
    pickupLatitude: z.number().min(-90, 'Pickup latitude must be between -90 and 90').max(90, 'Pickup latitude must be between -90 and 90').optional().nullable(),
    pickupLongitude: z.number().min(-180, 'Pickup longitude must be between -180 and 180').max(180, 'Pickup longitude must be between -180 and 180').optional().nullable(),
    dropAddress: z.string().max(500).optional().nullable(),
    dropShortName: z.string().trim().max(150).optional().nullable(),
    dropLatitude: z.number().min(-90, 'Drop latitude must be between -90 and 90').max(90, 'Drop latitude must be between -90 and 90').optional().nullable(),
    dropLongitude: z.number().min(-180, 'Drop longitude must be between -180 and 180').max(180, 'Drop longitude must be between -180 and 180').optional().nullable(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional().nullable(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be in HH:mm or HH:mm:ss format').optional().nullable(),
    note: z.string().max(2000).optional().nullable(),
    notes: z.string().max(2000).optional().nullable(),
    vehicleType: z.string().max(100).optional().nullable(),
    vehicleId: z.string().uuid('Select a valid company vehicle.').optional().nullable(),
    newVehicle: draftInlineVehicleSchema.optional().nullable(),
    automatic: z.boolean().optional().nullable(),
    isElectric: z.boolean().optional().nullable(),
    contactName: z.string().max(150).optional().nullable(),
    contactPhone: phoneSchema.optional().nullable(),
    additionalPhones: additionalPhonesSchema.optional().nullable(),
    contactEmail: contactEmailSchema.optional().nullable(),
    category: b2bTripCategorySchema.optional().nullable(),
    secondaryVehicleId: z.string().uuid('Select a valid secondary company vehicle.').optional().nullable(),
    newSecondaryVehicle: draftInlineVehicleSchema.optional().nullable(),
    workType: z.string().trim().max(100, 'Work type cannot exceed 100 characters').optional().nullable(),
    otpRequired: z.boolean().optional().nullable(),
    yardRuleRequired: z.boolean().optional().nullable(),
    customChecklistConfig: z.array(customChecklistItemSchema).max(50).optional().nullable(),
    estimatedAmount: z.number().finite().nonnegative().max(99999999.99).optional().nullable(),
    pickupRegionId: z.string().uuid('Select a valid pickup region.').optional().nullable(),
  })
  .superRefine((data, ctx) => {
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
  category: b2bTripCategorySchema.optional(),
  vehicleId: z.string().uuid('Select a valid company vehicle.').optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
  search: z.string().trim().max(200).optional(),
});

export const listCompanyOrdersQuerySchema = listCompanyTripRequestsSchema;

// schema for updating submitted trip request
export const updateCompanyTripRequestSchema = z
  .object({
    pickupAddress: z.string().min(1, 'Pickup address is required').max(500).optional(),
    pickupShortName: z.string().trim().max(150).optional().nullable(),
    pickupLatitude: z.number().min(-90, 'Pickup latitude must be between -90 and 90').max(90, 'Pickup latitude must be between -90 and 90').optional(),
    pickupLongitude: z.number().min(-180, 'Pickup longitude must be between -180 and 180').max(180, 'Pickup longitude must be between -180 and 180').optional(),
    dropAddress: z.string().min(1, 'Drop address is required').max(500).optional(),
    dropShortName: z.string().trim().max(150).optional().nullable(),
    dropLatitude: z.number().min(-90, 'Drop latitude must be between -90 and 90').max(90, 'Drop latitude must be between -90 and 90').optional(),
    dropLongitude: z.number().min(-180, 'Drop longitude must be between -180 and 180').max(180, 'Drop longitude must be between -180 and 180').optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format').optional(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be in HH:mm or HH:mm:ss format').optional(),
    note: z.string().max(2000).optional(),
    notes: z.string().max(2000).optional(),
    vehicleId: z.string().uuid('Select a valid company vehicle.').optional(),
    newVehicle: inlineCompanyVehicleSchema.optional().nullable(),
    vehicleType: z.string().max(100).optional(),
    automatic: z.boolean().optional(),
    isElectric: z.boolean().optional(),
    contactName: z.string().trim().max(150).optional(),
    contactPhone: phoneSchema.optional(),
    additionalPhones: additionalPhonesSchema.optional(),
    contactEmail: requiredContactEmailSchema.optional(),
    category: b2bTripCategorySchema.optional().nullable(),
    secondaryVehicleId: z.string().uuid('Select a valid secondary company vehicle.').optional().nullable(),
    newSecondaryVehicle: inlineCompanyVehicleSchema.optional().nullable(),
    workType: z.string().trim().max(100, 'Work type cannot exceed 100 characters').optional().nullable(),
    otpRequired: z.boolean().optional().nullable(),
    yardRuleRequired: z.boolean().optional().nullable(),
    customChecklistConfig: z.array(customChecklistItemSchema).max(50).optional().nullable(),
    estimatedAmount: z.number().finite().nonnegative().max(99999999.99).optional().nullable(),
    pickupRegionId: z.string().uuid('Select a valid pickup region.').optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.vehicleId && data.newVehicle) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Choose either a saved vehicle or enter new vehicle details, not both',
        path: ['newVehicle'],
      });
    }

    if (data.secondaryVehicleId && data.newSecondaryVehicle) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Choose either a saved secondary vehicle or enter new secondary vehicle details, not both',
        path: ['newSecondaryVehicle'],
      });
    }

    if (data.category !== undefined && data.category !== null && data.category !== 'OTHER_WORKS') {
      if (data.otpRequired === false) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Closure OTP is required for this trip category',
          path: ['otpRequired'],
        });
      }
      if (data.customChecklistConfig && data.customChecklistConfig.length > 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: 'Custom checklist is only supported for other works requests',
          path: ['customChecklistConfig'],
        });
      }
    }

    if (data.vehicleId && data.secondaryVehicleId && data.secondaryVehicleId === data.vehicleId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Secondary vehicle must differ from primary vehicle',
        path: ['secondaryVehicleId'],
      });
    }
    if (
      data.newVehicle &&
      data.newSecondaryVehicle &&
      data.newVehicle.registrationNumber === data.newSecondaryVehicle.registrationNumber
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Secondary vehicle must differ from primary vehicle',
        path: ['newSecondaryVehicle', 'registrationNumber'],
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
