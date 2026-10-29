import { z } from 'zod';

/** Indian mobile number in E.164 format, required by Twilio Verify. */
export const driverPhoneSchema = z.string().trim().regex(
  /^\+91[6-9]\d{9}$/,
  'Phone must be an Indian mobile number, for example +919999999999',
);

export const registerDriverSchema = z.object({
  name: z.string().trim().min(1),
  email: z.string().email(),
  phone: driverPhoneSchema,
  password: z.string().min(8),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
  fcmToken: z.string().trim().min(20).max(512).optional(),
  platform: z.enum(['ANDROID', 'IOS', 'android', 'ios']).optional(),
});

export const sendOtpSchema = z.object({ phone: driverPhoneSchema });

export const verifyOtpSchema = z.object({
  phone: driverPhoneSchema,
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
});

export const driverLoginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  fcmToken: z.string().trim().min(20).max(512).optional(),
  platform: z.enum(['ANDROID', 'IOS', 'android', 'ios']).optional(),
});

export const refreshDriverTokenSchema = z.object({
  refreshToken: z.string().trim().min(1),
});

export const driverLogoutSchema = z.object({
  refreshToken: z.string().trim().min(1),
  fcmToken: z.string().trim().min(20).max(512).optional(),
});

export const registerDeviceTokenSchema = z.object({
  fcmToken: z.string().trim().min(20).max(512),
  platform: z.enum(['ANDROID', 'IOS', 'android', 'ios']).optional(),
});

export const resetDriverPasswordSchema = z.object({
  resetToken: z.string().trim().min(1).max(4096),
  newPassword: z.string().min(8).max(128),
});

export const verifyDriverPasswordResetOtpSchema = verifyOtpSchema;
