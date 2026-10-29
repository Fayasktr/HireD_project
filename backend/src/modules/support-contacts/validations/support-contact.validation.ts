import { z } from 'zod';

const e164PhoneSchema = z.string().trim().regex(/^\+[1-9]\d{6,14}$/, 'Phone numbers must use E.164 format');

export const supportContactSchema = z.object({
  phone: e164PhoneSchema,
  whatsapp: e164PhoneSchema,
  email: z.string().trim().email(),
}).strict();

export type SupportContactInput = z.infer<typeof supportContactSchema>;
