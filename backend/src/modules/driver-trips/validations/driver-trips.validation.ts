import { z } from 'zod';
import { BadRequestError } from '@shared/errors/app.error.js';
import {
  AddTripExpenseDto,
  CloseTripDto,
  CreateDriverConcernDto,
  RaiseTripConcernDto,
  RequestCloseSelfieUploadDto,
  RequestExpenseReceiptUploadDto,
  RequestStartSelfieUploadDto,
  RequestTripEvidenceUploadDto,
  StartTripDto,
  SubmitDiscrepancyExplanationDto,
  TripHistoryQuery,
  VerifyCloseSelfieDto,
} from '../types/driver-trips.types.js';

const coordinatesSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
}).strict();

const twoDecimalNonNegativeSchema = z.number().finite().min(0).max(9_999_999.99).refine(
  (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6,
  'Value must have at most 2 decimal places',
);

const vehicleAnglePhotosSchema = z.object({
  front: z.string().trim().min(1).max(512),
  back: z.string().trim().min(1).max(512),
  left: z.string().trim().min(1).max(512),
  right: z.string().trim().min(1).max(512),
}).strict();

const handoverChecklistSchema = z.object({
  keyHandoverConfirmed: z.boolean(),
  notes: z.string().trim().max(500).nullish(),
}).strict();

const customChecklistItemSchema = z.object({
  id: z.string().trim().max(100),
  label: z.string().trim().min(1).max(255),
  type: z.enum(['checkbox', 'photo', 'number', 'text']).optional(),
  completed: z.boolean(),
  value: z.union([z.string().trim().max(500), z.number().finite()]).nullish(),
  photoPath: z.string().trim().min(1).max(512).nullish(),
}).strict();

const startTripSchema = z.object({
  selfiePath: z.string().trim().min(1).max(512),
  startOdometerReading: twoDecimalNonNegativeSchema,
  startOdometerPhotoPath: z.string().trim().min(1).max(512),
  vehiclePhotos: vehicleAnglePhotosSchema.optional(),
  secondaryVehiclePhotos: vehicleAnglePhotosSchema.optional(),
  handoverChecklist: handoverChecklistSchema.optional(),
  customChecklistItems: z.array(customChecklistItemSchema).max(50).optional(),
  location: coordinatesSchema.nullish(),
}).strict();

const closeTripSchema = z.object({
  otp: z.string().regex(/^\d{6}$/, 'OTP must be exactly 6 digits').nullish(),
  endOdometerReading: twoDecimalNonNegativeSchema,
  endOdometerPhotoPath: z.string().trim().min(1).max(512),
  vehiclePhotos: vehicleAnglePhotosSchema.optional(),
  gpsDistanceKm: twoDecimalNonNegativeSchema.nullish(),
  gpsSignalPoor: z.boolean().optional(),
  driverExplanation: z.string().trim().min(10).max(1000).nullish(),
  confirmZeroExpenses: z.boolean().optional(),
  location: coordinatesSchema.nullish(),
}).strict();

const submitDiscrepancyExplanationSchema = z.object({
  driverExplanation: z
    .string()
    .trim()
    .min(10, 'Driver explanation must be at least 10 characters')
    .max(1000, 'Driver explanation must be at most 1000 characters'),
}).strict();

const requestTripEvidenceUploadSchema = z.object({
  evidenceType: z.enum([
    'START_ODOMETER',
    'END_ODOMETER',
    'VEHICLE_FRONT',
    'VEHICLE_BACK',
    'VEHICLE_LEFT',
    'VEHICLE_RIGHT',
    'SECONDARY_VEHICLE_FRONT',
    'SECONDARY_VEHICLE_BACK',
    'SECONDARY_VEHICLE_LEFT',
    'SECONDARY_VEHICLE_RIGHT',
    'CUSTOM_STEP',
  ]),
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
}).strict();

const tripIdSchema = z.string().uuid();
const historyQuerySchema = z.object({
  filter: z.enum(['all', 'completed', 'issues']).default('all'),
  from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  cursor: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
}).superRefine((value, context) => {
  if (value.from && value.to && value.from > value.to) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['to'], message: 'to must not be before from' });
  }
});
const requestStartSelfieUploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
}).strict();
const requestCloseSelfieUploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
}).strict();
const verifyCloseSelfieSchema = z.object({
  selfiePath: z.string().trim().min(1).max(512),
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
const createDriverConcernSchema = z.object({
  type: z.enum(['PRE_TRIP', 'EMERGENCY']),
  reason: z.enum([
    'SCHEDULE_CONFLICT', 'FAMILY_EMERGENCY', 'VEHICLE_ISSUE', 'UNABLE_TO_REACH_PICKUP',
    'ACCIDENT', 'FLAT_TIRE', 'VEHICLE_BREAKDOWN', 'MEDICAL_EMERGENCY', 'POLICE_ISSUE', 'OTHER',
  ]),
  description: z.string().trim().min(10).max(300),
  location: coordinatesSchema.optional(),
}).strict().superRefine((value, context) => {
  const preTripReasons = new Set(['SCHEDULE_CONFLICT', 'FAMILY_EMERGENCY', 'VEHICLE_ISSUE', 'UNABLE_TO_REACH_PICKUP', 'OTHER']);
  const emergencyReasons = new Set(['ACCIDENT', 'FLAT_TIRE', 'VEHICLE_BREAKDOWN', 'MEDICAL_EMERGENCY', 'POLICE_ISSUE', 'OTHER']);
  const allowed = value.type === 'PRE_TRIP' ? preTripReasons : emergencyReasons;
  if (!allowed.has(value.reason)) context.addIssue({ code: z.ZodIssueCode.custom, path: ['reason'], message: 'Reason does not belong to the selected concern type' });
  if (value.type === 'PRE_TRIP' && value.location) context.addIssue({ code: z.ZodIssueCode.custom, path: ['location'], message: 'Location is only supported for emergency concerns' });
});

export function parseStartTripRequest(tripId: string, body: unknown): { tripId: string; dto: StartTripDto } {
  return parseTripRequest(tripId, body, startTripSchema);
}

export function parseCloseTripRequest(tripId: string, body: unknown): { tripId: string; dto: CloseTripDto } {
  return parseTripRequest(tripId, body, closeTripSchema);
}

export function parseSubmitDiscrepancyExplanationRequest(
  tripId: string,
  body: unknown,
): { tripId: string; dto: SubmitDiscrepancyExplanationDto } {
  return parseTripRequest(tripId, body, submitDiscrepancyExplanationSchema);
}

export function parseTripEvidenceUploadRequest(
  tripId: string,
  body: unknown,
): { tripId: string; dto: RequestTripEvidenceUploadDto } {
  return parseTripRequest(tripId, body, requestTripEvidenceUploadSchema);
}

export function parseStartSelfieUploadRequest(
  tripId: string,
  body: unknown,
): { tripId: string; dto: RequestStartSelfieUploadDto } {
  return parseTripRequest(tripId, body, requestStartSelfieUploadSchema);
}

export function parseCloseSelfieUploadRequest(
  tripId: string,
  body: unknown,
): { tripId: string; dto: RequestCloseSelfieUploadDto } {
  return parseTripRequest(tripId, body, requestCloseSelfieUploadSchema);
}

export function parseVerifyCloseSelfieRequest(
  tripId: string,
  body: unknown,
): { tripId: string; dto: VerifyCloseSelfieDto } {
  return parseTripRequest(tripId, body, verifyCloseSelfieSchema);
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

export function parseCreateDriverConcernRequest(tripId: string, body: unknown): { tripId: string; dto: CreateDriverConcernDto } {
  return parseTripRequest(tripId, body, createDriverConcernSchema);
}

export function parseTripId(tripId: unknown): string {
  const result = tripIdSchema.safeParse(tripId);
  if (!result.success) {
    throw new BadRequestError('Invalid trip ID', result.error.errors.map((issue) => ({ field: issue.path.join('.'), message: issue.message })));
  }
  return result.data;
}

export function parseConcernId(concernId: unknown): string {
  const result = tripIdSchema.safeParse(concernId);
  if (!result.success) {
    throw new BadRequestError('Invalid concern ID', result.error.errors.map((issue) => ({ field: issue.path.join('.'), message: issue.message })));
  }
  return result.data;
}

export function parseTripHistoryQuery(query: unknown): TripHistoryQuery {
  const result = historyQuerySchema.safeParse(query);
  if (!result.success) throw new BadRequestError('Invalid trip history query', result.error.flatten());
  return {
    filter: result.data.filter,
    from: result.data.from ? new Date(`${result.data.from}T00:00:00.000Z`) : null,
    to: result.data.to ? new Date(`${result.data.to}T23:59:59.999Z`) : null,
    cursor: result.data.cursor ?? null,
    limit: result.data.limit,
  };
}

export function parseExpenseReceiptUploadRequest(
  tripId: string,
  body: unknown,
): { tripId: string; dto: RequestExpenseReceiptUploadDto } {
  return parseTripRequest(tripId, body, requestExpenseReceiptUploadSchema);
}
