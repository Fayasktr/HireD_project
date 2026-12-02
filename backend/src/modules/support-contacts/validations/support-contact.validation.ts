import { z } from 'zod';
import { phoneSchema } from '../../../shared/validation/phone.js';

const e164PhoneSchema = phoneSchema;

export const supportContactSchema = z.object({
  phone: e164PhoneSchema,
  whatsapp: e164PhoneSchema,
  email: z.string().trim().email(),
}).strict();

export const driverSupportContactsQuerySchema = z.object({
  regionId: z.string().uuid('Invalid regionId').optional(),
});

export type SupportContactInput = z.infer<typeof supportContactSchema>;
export type DriverSupportContactsQuery = z.infer<typeof driverSupportContactsQuerySchema>;
