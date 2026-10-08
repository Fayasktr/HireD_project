import { z } from 'zod';

export const registerDriverSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().email(),
  phone: z.string().trim().min(7),
  password: z.string().min(8),
});

export const verifyDriverOtpSchema = z.object({
  driverId: z.string().uuid(),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
});
