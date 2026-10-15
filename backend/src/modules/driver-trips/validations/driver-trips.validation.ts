import { z } from 'zod';
import { BadRequestError } from '../../../shared/errors/app.error.js';
import { AddTripExpenseDto, CloseTripDto, RaiseTripConcernDto, RequestExpenseReceiptUploadDto, RequestStartSelfieUploadDto, StartTripDto } from '../types/driver-trips.types.js';

const coordinatesSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
}).strict();

const startTripSchema = z.object({
  selfiePath: z.string().trim().min(1).max(512),
  timestamp: z.string().datetime({ offset: false }),
  location: coordinatesSchema.nullish(),
}).strict();
const closeTripSchema = z.object({
  otp: z.string().regex(/^\d{6}$/, 'OTP must be exactly 6 digits'),
  timestamp: z.string().datetime({ offset: false }).optional(),
  location: coordinatesSchema.nullish(),
}).strict();

const tripIdSchema = z.string().uuid();
const requestStartSelfieUploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
}).strict();
const amountSchema = z.number().finite().positive().max(9_999_999_999.99).refine(
  (amount) => Math.abs(amount * 100 - Math.round(amount * 100)) < Number.EPSILON,
  'Amount must have at most 2 decimal places',
);
const addTripExpenseSchema = z.object({
  type: z.enum(['fuel', 'toll', 'parking', 'food', 'accommodation']),
  amount: amountSchema,
  description: z.string().trim().min(1).max(1000).nullish(),
  receiptPath: z.string().trim().min(1).max(512).nullish(),
}).strict();
const requestExpenseReceiptUploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
}).strict();
const raiseTripConcernSchema = z.object({
  reason: z.enum(['scheduleConflict', 'familyEmergency', 'vehicleIssue', 'unableToReachPickup', 'other']),
  description: z.string().trim().min(1).max(2000).nullable(),
}).strict().superRefine((value, context) => {
  if (value.reason === 'other' && value.description === null) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['description'], message: 'Description is required when reason is other' });
  }
});

export function parseStartTripRequest(tripId: string, body: unknown): { tripId: string; dto: StartTripDto } {
  const result = z.object({ tripId: tripIdSchema, body: startTripSchema }).safeParse({ tripId, body });
  if (!result.success) {
    const details = result.error.errors.map((issue) => ({
      field: issue.path.join('.').replace(/^body\.?/, ''),
      message: issue.message,
    }));
    throw new BadRequestError('Request payload validation failed', details);
  }
  return { tripId: result.data.tripId, dto: result.data.body };
}

export function parseCloseTripRequest(tripId: string, body: unknown): { tripId: string; dto: CloseTripDto } {
  return parseTripRequest(tripId, body, closeTripSchema);
}

export function parseStartSelfieUploadRequest(
  tripId: string,
  body: unknown,
): { tripId: string; dto: RequestStartSelfieUploadDto } {
  const result = z.object({ tripId: tripIdSchema, body: requestStartSelfieUploadSchema }).safeParse({ tripId, body });
  if (!result.success) {
    const details = result.error.errors.map((issue) => ({
      field: issue.path.join('.').replace(/^body\.?/, ''),
      message: issue.message,
    }));
    throw new BadRequestError('Request payload validation failed', details);
  }
  return { tripId: result.data.tripId, dto: result.data.body };
}

function parseTripRequest<T>(tripId: string, body: unknown, schema: z.ZodType<T>): { tripId: string; dto: T } {
  const result = z.object({ tripId: tripIdSchema, body: schema }).safeParse({ tripId, body });
  if (!result.success) {
    const details = result.error.errors.map((issue) => ({
      field: issue.path.join('.').replace(/^body\.?/, ''),
      message: issue.message,
    }));
    throw new BadRequestError('Request payload validation failed', details);
  }
  return { tripId: result.data.tripId, dto: result.data.body as T };
}

export function parseAddTripExpenseRequest(tripId: string, body: unknown): { tripId: string; dto: AddTripExpenseDto } {
  return parseTripRequest(tripId, body, addTripExpenseSchema);
}

export function parseRaiseTripConcernRequest(tripId: string, body: unknown): { tripId: string; dto: RaiseTripConcernDto } {
  return parseTripRequest(tripId, body, raiseTripConcernSchema);
}

export function parseExpenseReceiptUploadRequest(
  tripId: string,
  body: unknown,
): { tripId: string; dto: RequestExpenseReceiptUploadDto } {
  return parseTripRequest(tripId, body, requestExpenseReceiptUploadSchema);
}
