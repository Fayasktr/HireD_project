import { z } from 'zod';
import { OrderStatus } from '../types/company-trip-requests.types.js';

// schema for creating trip request
export const createCompanyTripRequestSchema = z
  .object({
    tripType: z.string().optional().default('POINT_TO_POINT'),
    pickupLatitude: z.number().min(-90).max(90).optional(),
    pickupLongitude: z.number().min(-180).max(180).optional(),
    pickup: z.tuple([
      z.number().min(-90).max(90),
      z.number().min(-180).max(180),
    ]).optional(),
    dropLatitude: z.number().min(-90).max(90).optional(),
    dropLongitude: z.number().min(-180).max(180).optional(),
    drop: z.tuple([
      z.number().min(-90).max(90),
      z.number().min(-180).max(180),
    ]).optional(),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be in YYYY-MM-DD format'),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Time must be in HH:mm or HH:mm:ss format'),
    note: z.string().max(2000).optional(),
    notes: z.string().max(2000).optional(),
    vehicleType: z.string().min(1).max(100),
    automatic: z.boolean(),
    isElectric: z.boolean().optional(),
    fuelType: z.string().min(1).max(50).optional(),
    contactName: z.string().max(150).optional(),
    contactPhone: z.string().max(30).optional(),
    pickupAddress: z.string().max(500).optional(),
    dropAddress: z.string().max(500).optional(),
  })
  .refine(
    (data) =>
      (typeof data.pickupLatitude === 'number' && typeof data.pickupLongitude === 'number') ||
      (Array.isArray(data.pickup) && data.pickup.length === 2),
    {
      message: 'Pickup latitude and longitude are required',
      path: ['pickupLatitude'],
    }
  )
  .refine(
    (data) =>
      (typeof data.dropLatitude === 'number' && typeof data.dropLongitude === 'number') ||
      (Array.isArray(data.drop) && data.drop.length === 2),
    {
      message: 'Drop latitude and longitude are required',
      path: ['dropLatitude'],
    }
  )
  .refine(
    (data) => typeof data.isElectric === 'boolean' || typeof data.fuelType === 'string',
    {
      message: 'isElectric boolean is required',
      path: ['isElectric'],
    }
  )
  .transform((data) => {
    const pickupLat = data.pickupLatitude ?? data.pickup![0];
    const pickupLng = data.pickupLongitude ?? data.pickup![1];
    const dropLat = data.dropLatitude ?? data.drop![0];
    const dropLng = data.dropLongitude ?? data.drop![1];
    const isElectric =
      typeof data.isElectric === 'boolean'
        ? data.isElectric
        : data.fuelType?.toLowerCase().trim() === 'electric';

    return {
      ...data,
      pickupLatitude: pickupLat,
      pickupLongitude: pickupLng,
      dropLatitude: dropLat,
      dropLongitude: dropLng,
      pickup: [pickupLat, pickupLng] as [number, number],
      drop: [dropLat, dropLng] as [number, number],
      isElectric,
    };
  });

// schema for listing trip requests
export const listCompanyTripRequestsSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  status: z.nativeEnum(OrderStatus).optional(),
});
