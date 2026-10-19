import { z } from 'zod';

/** E.164 format, required by Twilio Verify: `+` followed by 8–15 digits. */
export const driverPhoneSchema = z.string().trim().regex(
  /^\+[1-9]\d{7,14}$/,
  'Phone must be in international E.164 format, for example +919999999999',
);

export const registerDriverSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().email(),
  phone: driverPhoneSchema,
  password: z.string().min(8),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
});

export const sendOtpSchema = z.object({ phone: driverPhoneSchema });

export const verifyOtpSchema = z.object({
  phone: driverPhoneSchema,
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
  resetToken: z.string().trim().min(1).max(4096),
  newPassword: z.string().min(8).max(128),
});

export const verifyDriverPasswordResetOtpSchema = verifyOtpSchema;
