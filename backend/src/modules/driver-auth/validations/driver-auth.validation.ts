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
});

export const refreshDriverTokenSchema = z.object({
  refreshToken: z.string().trim().min(1),
});

export const resetDriverPasswordSchema = z.object({
  resetToken: z.string().trim().min(1),
  newPassword: z.string().min(8),
});

export const verifyDriverPasswordResetOtpSchema = verifyOtpSchema;
