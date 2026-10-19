import { z } from 'zod';

const deviceRegistrationFields = {
  fcmToken: z.string().trim().min(1).max(4096).optional(),
  platform: z.enum(['android', 'ios']).optional(),
};
const requiresCompleteDeviceRegistration = <T extends { fcmToken?: string; platform?: string }>(schema: z.ZodType<T>) => schema.refine(
  ({ fcmToken, platform }) => Boolean(fcmToken) === Boolean(platform),
  { message: 'fcmToken and platform must be provided together', path: ['fcmToken'] },
);

export const registerDriverSchema = requiresCompleteDeviceRegistration(z.object({
  name: z.string().trim().min(1),
  email: z.string().email(),
  phone: z.string().trim().min(7),
  password: z.string().min(8),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
  ...deviceRegistrationFields,
}));

export const sendOtpSchema = z.object({ phone: z.string().trim().min(7) });

export const verifyOtpSchema = z.object({
  phone: z.string().trim().min(7),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
});

export const driverLoginSchema = requiresCompleteDeviceRegistration(z.object({
  email: z.string().trim().email(),
  password: z.string().min(1),
  ...deviceRegistrationFields,
}));

export const refreshDriverTokenSchema = requiresCompleteDeviceRegistration(z.object({
  refreshToken: z.string().trim().min(1),
  ...deviceRegistrationFields,
}));

export const logoutDriverSchema = z.object({
  refreshToken: z.string().trim().min(1),
  fcmToken: z.string().trim().min(1).max(4096).optional(),
});
