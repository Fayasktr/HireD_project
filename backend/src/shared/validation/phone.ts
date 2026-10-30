import { z } from 'zod';

/** International phone number, including its country calling code. */
export const phoneSchema = z.string().trim().regex(
  /^\+[1-9]\d{6,14}$/,
  'Phone number must include a country code in international format (for example +919876543210)',
);
