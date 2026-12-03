import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().default(3000),
  API_PREFIX: z.string().default('/api/v1'),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  CORS_ORIGIN: z.string().default('*'),
  JWT_ACCESS_SECRET: z.string().min(16, 'JWT_ACCESS_SECRET must be at least 16 characters'),
  JWT_REFRESH_SECRET: z.string().min(16, 'JWT_REFRESH_SECRET must be at least 16 characters'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  JWT_PASSWORD_RESET_SECRET: z.string().min(16, 'JWT_PASSWORD_RESET_SECRET must be at least 16 characters').default('development-password-reset-secret-change-me'),
  JWT_PASSWORD_RESET_EXPIRES_IN: z.string().default('10m'),
  ONBOARDING_JWT_SECRET: z.string().min(16, 'ONBOARDING_JWT_SECRET must be at least 16 characters').default('ci-only-onboarding-secret-at-least-16-characters'),
  ONBOARDING_JWT_EXPIRES_IN: z.string().default('7d'),
  AWS_REGION: z.string().min(1).optional(),
  AWS_ACCESS_KEY_ID: z.string().min(1).optional(),
  AWS_SECRET_ACCESS_KEY: z.string().min(1).optional(),
  AWS_SESSION_TOKEN: z.string().min(1).optional(),
  S3_DRIVER_DOCUMENTS_BUCKET: z.string().min(3).optional(),
  S3_DRIVER_PROFILE_BUCKET: z.string().min(3).optional(),
  /** Optional CDN/base URL for public profile objects; falls back to regional S3 URL when unset. */
  CDN_BASE_URL: z.string().url().optional(),
  S3_SIGNED_URL_EXPIRES_IN: z.coerce.number().int().min(60).max(3600).default(900),
  LOG_LEVEL: z.enum(['trace', 'debug', 'info', 'warn', 'error', 'fatal']).default('info'),
  SUPPORT_CONTACT_FILE: z.string().min(1).optional(),
  TWILIO_ACCOUNT_SID: z.string().min(1, 'TWILIO_ACCOUNT_SID is required'),
  TWILIO_AUTH_TOKEN: z.string().min(1, 'TWILIO_AUTH_TOKEN is required'),
  TWILIO_VERIFY_SERVICE_SID: z.string().min(1, 'TWILIO_VERIFY_SERVICE_SID is required'),
  TRIP_OTP_PUBLIC_ORIGIN: z.string().url().optional(),
  TRIP_OTP_LINK_SECRET: z.string().min(32).optional(),
  BREVO_API_KEY: z.string().default('mock_brevo_api_key_for_testing'),
  BREVO_SENDER_EMAIL: z.string().email().default('software.venkitesh.in@gmail.com'),
  BREVO_SENDER_NAME: z.string().default('HireD Operations Desk'),
  WEBAUTHN_RP_ID: z.string().default('localhost'),
  WEBAUTHN_RP_NAME: z.string().default('HireD B2B Portal'),
  WEBAUTHN_ORIGIN: z.string().default('http://localhost:5173'),
  FRONTEND_URL: z.string().default('http://localhost:5173'),
  COMPANY_STATEMENT_VIEW_URL: z.string().url().refine((value) => /^https?:\/\//i.test(value), 'Must be an HTTP or HTTPS URL').default('https://portal.hiredlogistics.com/statements'),
  MAP_API: z.string().min(1).optional(),
  GOOGLE_MAPS_API_KEY: z.string().min(1).optional(),
  AVAILABILITY_TIMEZONE: z.string().min(1).default('Asia/Kolkata'),
  AVAILABILITY_PROMPT_TIME: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be HH:MM (24h)').default('18:00'),
  OUTSOURCED_PAYOUT_APPROVAL_LIMIT: z.coerce.number().positive().max(99999999.99).default(1000),
  OPS_BACKDATED_TRIP_CREATOR_IDS: z.string().default('')
    .transform(value => value.split(',').map(item => item.trim()).filter(Boolean))
    .pipe(z.array(z.string().uuid())),
  LEAD_HEAD_APPROVALS: z.string().default('COMPANY_CREDIT_LIMIT,CLIENT_PRICE_CHART,DRIVER_SALARY_CHANGE')
    .transform(value => value.split(',').map(item => item.trim()).filter(Boolean))
    .pipe(z.array(z.enum(['COMPANY_CREDIT_LIMIT', 'CLIENT_PRICE_CHART', 'DRIVER_SALARY_CHANGE', 'DISCREPANCY', 'BACKDATED_TRIP']))),
  OPERATING_HOURS_START: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be HH:MM (24h)').default('09:00'),
  OPERATING_HOURS_END: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Must be HH:MM (24h)').default('21:00'),
  LEAVE_ESCALATION_SLA_MINUTES: z.coerce.number().int().min(1).max(1440).default(180),
}).superRefine((value, context) => {
  const tripOtpFields = ['TRIP_OTP_PUBLIC_ORIGIN', 'TRIP_OTP_LINK_SECRET'] as const;
  if (tripOtpFields.some((field) => value[field])) {
    for (const field of tripOtpFields) {
      if (!value[field]) context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: `${field} is required to enable trip OTP email` });
    }
  }
  const tripOtpOrigin = value.TRIP_OTP_PUBLIC_ORIGIN;
  if (tripOtpOrigin) {
    const httpsOrigin = /^https:\/\/[^/?#@\\\s]+\/?$/i.test(tripOtpOrigin);
    const localOrigin = value.NODE_ENV !== 'production'
      && /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\/?$/i.test(tripOtpOrigin);
    if (!httpsOrigin && !localOrigin) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: ['TRIP_OTP_PUBLIC_ORIGIN'], message: 'Must be an HTTPS origin or an HTTP loopback origin outside production' });
    }
  }
  if (value.NODE_ENV !== 'production') return;
  for (const field of ['ONBOARDING_JWT_SECRET', 'AWS_REGION', 'S3_DRIVER_DOCUMENTS_BUCKET', 'S3_DRIVER_PROFILE_BUCKET'] as const) {
    if (!value[field]) context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: `${field} is required in production` });
  }
  for (const field of ['TWILIO_ACCOUNT_SID', 'TWILIO_AUTH_TOKEN', 'TWILIO_VERIFY_SERVICE_SID'] as const) {
    if (!value[field] || value[field].startsWith('ACmock') || value[field].startsWith('mock_') || value[field].startsWith('VA0000')) {
      context.addIssue({ code: z.ZodIssueCode.custom, path: [field], message: `${field} is required in production` });
    }
  }
  if (value.JWT_PASSWORD_RESET_SECRET.startsWith('development-')) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['JWT_PASSWORD_RESET_SECRET'], message: 'JWT_PASSWORD_RESET_SECRET is required in production' });
  }
  if (!value.BREVO_API_KEY || value.BREVO_API_KEY.startsWith('mock_')) {
    context.addIssue({ code: z.ZodIssueCode.custom, path: ['BREVO_API_KEY'], message: 'BREVO_API_KEY is required in production' });
  }
});

const parseEnv = () => {
  const result = envSchema.safeParse(process.env);
  if (!result.success) {
    const errorDetails = result.error.errors
      .map((err) => `${err.path.join('.')}: ${err.message}`)
      .join(', ');
    throw new Error(`Environment validation failed: ${errorDetails}`);
  }
  return result.data;
};

export type EnvConfig = z.infer<typeof envSchema>;
export const env: EnvConfig = parseEnv();
export const isBrevoEmailConfigured = Boolean(env.BREVO_API_KEY.trim()) && !env.BREVO_API_KEY.startsWith('mock_');
