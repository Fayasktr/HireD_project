import { z } from 'zod';
import { OrderStatus } from '../types/company-trip-requests.types.js';

// schema for creating trip request
export const createCompanyTripRequestSchema = z.object({
  tripType: z.string().optional().default('POINT_TO_POINT'),
  pickupAddress: z.string().min(1, 'Pickup address is required').max(500),
  pickupLatitude: z.number().min(-90).max(90),
  pickupLongitude: z.number().min(-180).max(180),
  dropAddress: z.string().min(1, 'Drop address is required').max(500),
  dropLatitude: z.number().min(-90).max(90),
  dropLongitude: z.number().min(-180).max(180),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be in HH:mm or HH:mm:ss format'),
  note: z.string().max(2000).optional(),
  notes: z.string().max(2000).optional(),
  vehicleType: z.string().min(1).max(100),
  automatic: z.boolean(),
  isElectric: z.boolean(),
  contactName: z.string().max(150).optional(),
  contactPhone: z.string().max(30).optional(),
});

// schema for listing trip requests
export const listCompanyTripRequestsSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  status: z.nativeEnum(OrderStatus).optional(),
});
