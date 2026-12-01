import { z } from 'zod';

/** International phone number, including its country calling code. */
export const phoneSchema = z
  .string()
  .trim()
  .regex(
    /^\+[1-9]\d{6,14}$/,
    'Phone number must include a country code in international format (for example +919876543210)',
  )
  .refine(
    (val) => !val.startsWith('+91') || /^\+91[6-9]\d{9}$/.test(val),
    'Indian phone numbers (+91) must be 10 digits starting with 6, 7, 8, or 9',
  );
