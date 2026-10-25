import { z } from 'zod'

export const PHONE_REGEX = /^[6789]\d{9}$/

export const createManualOrderSchema = z.object({
  companyId: z.string().trim().min(1, 'Please select a B2B partner company'),
  source: z.enum(['PHONE_WHATSAPP', 'B2B_PORTAL']).default('PHONE_WHATSAPP'),
  pickupAddress: z.string().trim().min(5, 'Pickup address must be at least 5 characters'),
  pickupLatitude: z.number().min(-90).max(90).default(10.0084),
  pickupLongitude: z.number().min(-180).max(180).default(76.3639),
  dropAddress: z.string().trim().min(5, 'Drop destination address must be at least 5 characters'),
  dropLatitude: z.number().min(-90).max(90).default(10.0538),
  dropLongitude: z.number().min(-180).max(180).default(76.3218),
  vehicleNeeded: z.string().trim().min(1, 'Please select required vehicle category'),
  goodsType: z.string().trim().min(2, 'Goods type must be at least 2 characters'),
  cargoWeightKg: z.number().min(1, 'Cargo weight must be at least 1 kg').max(50000, 'Cargo weight exceeds 50 tons limit'),
  distanceKm: z.number().min(0.5, 'Distance must be at least 0.5 km'),
  etaMinutes: z.number().min(5, 'Estimated trip duration must be at least 5 minutes'),
  scheduledDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Please enter a valid date (YYYY-MM-DD)'),
  scheduledTime: z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'Please enter a valid time (HH:mm)'),
  contactName: z.string().trim().min(2, 'Contact name must be at least 2 characters').optional().or(z.literal('')),
  contactPhone: z
    .string()
    .trim()
    .regex(PHONE_REGEX, 'Please enter a valid 10-digit mobile number')
    .optional()
    .or(z.literal('')),
  notes: z.string().trim().max(1000, 'Notes cannot exceed 1000 characters').optional(),
})

export const acceptOrderSchema = z.object({
  amount: z.number().positive('Amount must be greater than 0'),
  fare: z.number().optional(),
  driverId: z.string().optional().nullable(),
})

export const adjustFareSchema = z.object({
  amount: z.number().min(1, 'Adjusted fare amount must be greater than zero'),
  reason: z.string().trim().min(5, 'Mandatory audit reason must be at least 5 characters'),
})

export const rejectOrderSchema = z.object({
  reason: z.string().trim().min(5, 'Mandatory rejection justification must be at least 5 characters'),
})

export const dispatchOrderSchema = z.object({
  driverId: z.string().trim().min(1, 'Please select an eligible driver for dispatch'),
  scheduledAt: z.string().min(1, 'Scheduled departure timestamp is required'),
})

export const reassignDriverSchema = z.object({
  newDriverId: z.string().trim().min(1, 'Please select a replacement driver'),
  reason: z.string().trim().min(5, 'Mandatory reassignment reason must be at least 5 characters'),
})

export type CreateManualOrderFormValues = z.infer<typeof createManualOrderSchema>
export type AcceptOrderFormValues = z.infer<typeof acceptOrderSchema>
export type AdjustFareFormValues = z.infer<typeof adjustFareSchema>
export type RejectOrderFormValues = z.infer<typeof rejectOrderSchema>
export type DispatchOrderFormValues = z.infer<typeof dispatchOrderSchema>
export type ReassignDriverFormValues = z.infer<typeof reassignDriverSchema>
