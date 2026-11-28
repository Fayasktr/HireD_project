import { z } from 'zod';

const EVENT_TYPES = [
  'TRIP_CREATED',
  'DRIVER_ASSIGNED',
  'DRIVER_REASSIGNED',
  'TRIP_EDITED',
  'TRIP_STARTED',
  'TRIP_CLOSED',
  'TRIP_CANCELLED',
  'ADMIN_CLOSED',
  'CONCERN_RAISED',
  'CONCERN_APPROVED',
  'CONCERN_REJECTED',
  'VEHICLE_REPLACED',
  'ODOMETER_EXPLANATION_SUBMITTED',
  'ODOMETER_DISCREPANCY_RESOLVED',
  'BACKDATED_APPROVED',
  'BACKDATED_REJECTED',
  'OUTSOURCED_SHARE_UPDATED',
  'PAYOUT_UPDATED',
] as const;

const CATEGORIES = [
  'DISPATCH',
  'ASSIGNMENT',
  'EXECUTION',
  'EDIT',
  'ISSUE',
  'FINANCIAL',
  'APPROVAL',
] as const;

const ACTOR_TYPES = ['ADMIN', 'DRIVER', 'COMPANY', 'SYSTEM'] as const;

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;

export const listTripLogsQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(25),
    search: z.string().trim().max(120).optional(),
    tripId: z.string().uuid().optional(),
    eventType: z.enum(EVENT_TYPES).optional(),
    category: z.enum(CATEGORIES).optional(),
    actorType: z.enum(ACTOR_TYPES).optional(),
    driverId: z.string().uuid().optional(),
    fromDate: z.string().regex(dateRegex, 'fromDate must be YYYY-MM-DD').optional(),
    toDate: z.string().regex(dateRegex, 'toDate must be YYYY-MM-DD').optional(),
    regionId: z.string().uuid().optional(),
  })
  .strict();

export const exportTripLogsQuerySchema = listTripLogsQuerySchema
  .omit({ page: true, limit: true })
  .strict();

export const tripLogsParamSchema = z
  .object({
    id: z.string().uuid('Invalid trip ID'),
  })
  .strict();
