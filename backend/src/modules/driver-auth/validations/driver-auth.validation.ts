import { z } from 'zod';

export const registerDriverSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().email(),
  phone: z.string().trim().min(7),
  password: z.string().min(8),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
});

export const sendOtpSchema = z.object({ phone: z.string().trim().min(7) });

export const verifyOtpSchema = z.object({
  phone: z.string().trim().min(7),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
});

export const driverLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  fcmToken: z.string().trim().min(1).max(4096).optional(),
  platform: z.enum(['android', 'ios']).optional(),
}).refine(({ fcmToken, platform }) => Boolean(fcmToken) === Boolean(platform), {
  message: 'fcmToken and platform must be provided together',
  path: ['fcmToken'],
});

export const refreshDriverTokenSchema = z.object({
  refreshToken: z.string().trim().min(1),
});
