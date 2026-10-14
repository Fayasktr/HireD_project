import { z } from 'zod';
import { BadRequestError } from '../../shared/errors/app.error.js';
import { RequestStartSelfieUploadDto, StartTripDto } from './driver-trips.types.js';

const coordinatesSchema = z.object({
  latitude: z.number().finite().min(-90).max(90),
  longitude: z.number().finite().min(-180).max(180),
}).strict();

const startTripSchema = z.object({
  selfiePath: z.string().trim().min(1).max(512),
  timestamp: z.string().datetime({ offset: false }),
  location: coordinatesSchema.nullish(),
}).strict();

const tripIdSchema = z.string().uuid();
const requestStartSelfieUploadSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png', 'image/webp']),
}).strict();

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
