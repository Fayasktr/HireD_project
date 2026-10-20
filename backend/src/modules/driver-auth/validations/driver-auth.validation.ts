import { z } from 'zod';

/** Indian mobile number in E.164 format, required by Twilio Verify. */
export const driverPhoneSchema = z.string().trim().regex(
  /^\+91[6-9]\d{9}$/,
  'Phone must be an Indian mobile number, for example +919999999999',
);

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
  phone: driverPhoneSchema,
  password: z.string().min(8),
  otp: z.string().regex(/^\d{6}$/, 'OTP must be a 6-digit number'),
  ...deviceRegistrationFields,
}));

export const sendOtpSchema = z.object({ phone: driverPhoneSchema });

export const verifyOtpSchema = z.object({
  phone: driverPhoneSchema,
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

export const resetDriverPasswordSchema = z.object({
  resetToken: z.string().trim().min(1).max(4096),
  newPassword: z.string().min(8).max(128),
});

export const verifyDriverPasswordResetOtpSchema = verifyOtpSchema;
