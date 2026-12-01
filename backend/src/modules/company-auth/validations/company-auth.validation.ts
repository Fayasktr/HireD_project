/**
 * ==============================================================================
 * Company Auth Zod Validation Schemas
 * File: company-auth.validation.ts (Full Dot Notation per agent.md)
 * Fail-Fast Input Sanitization & Invariants at HTTP Boundary
 * ==============================================================================
 */

import { z } from 'zod';

export const companyLoginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Invalid email address format')
      .optional(),
    username: z
      .string()
      .trim()
      .toLowerCase()
      .optional(),
    password: z
      .string({ required_error: 'Password is required' })
      .min(1, 'Password cannot be empty'),
    clientTimestamp: z.union([z.string(), z.number()]).optional(),
    website_url_hp: z.string().optional(),
    rememberMe: z.boolean().optional(),
    remember_me: z.boolean().optional(),
  })
  .passthrough()
  .refine((data) => Boolean(data.email || data.username), {
    message: 'Corporate email is required',
    path: ['email'],
  });

export const companySetupPasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current password is required' })
      .min(1, 'Current password cannot be empty'),
    newPassword: z
      .string({ required_error: 'New password is required' })
      .min(10, 'New password must be at least 10 characters')
      .regex(/[A-Z]/, 'New password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'New password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'New password must contain at least one number')
      .regex(/[^A-Za-z0-9]/, 'New password must contain at least one special character'),
    confirmPassword: z.string({ required_error: 'Confirm password is required' }),
    clientTimestamp: z.union([z.string(), z.number()]).optional(),
  })
  .passthrough()
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New password and confirm password do not match',
    path: ['confirmPassword'],
  })

  .refine((data) => data.newPassword !== data.currentPassword, {
    message: 'New password must be different from current temporary password',
    path: ['newPassword'],
  });

export const passkeyLoginOptionsSchema = z
  .object({
    email: z
      .string({ required_error: 'Email is required for passkey login' })
      .trim()
      .toLowerCase()
      .email('Invalid email address format'),
  })
  .strict();

export const passkeyRegisterVerifySchema = z
  .object({
    response: z.record(z.any(), { required_error: 'WebAuthn registration response is required' }),
    deviceName: z
      .string({ required_error: 'Device name is required' })
      .trim()
      .min(2, 'Device name must be at least 2 characters')
      .max(150, 'Device name cannot exceed 150 characters'),
  })
  .strict();

export const passkeyLoginVerifySchema = z
  .object({
    email: z
      .string({ required_error: 'Email is required' })
      .trim()
      .toLowerCase()
      .email('Invalid email address format'),
    response: z.record(z.any(), { required_error: 'WebAuthn authentication response is required' }),
    clientTimestamp: z.string().datetime({ message: 'clientTimestamp must be a valid ISO 8601 string' }).optional(),
  })
  .strict();

export const passkeyIdParamSchema = z
  .object({
    id: z.string().uuid('Invalid passkey ID format. Must be a valid UUID'),
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email: z
      .string({ required_error: 'Corporate email is required' })
      .trim()
      .toLowerCase()
      .email('Invalid email address format'),
    clientTimestamp: z.string().datetime({ message: 'clientTimestamp must be a valid ISO 8601 string' }).optional(),
    website_url_hp: z.string().optional(),
  })
  .strict();

export const verifyResetTokenSchema = z
  .object({
    token: z
      .string({ required_error: 'Password reset token is required' })
      .trim()
      .min(32, 'Invalid reset token format'),
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z
      .string({ required_error: 'Password reset token is required' })
      .trim()
      .min(32, 'Invalid reset token format'),
    newPassword: z
      .string({ required_error: 'New password is required' })
      .min(10, 'New password must be at least 10 characters')
      .regex(/[A-Z]/, 'New password must contain at least one uppercase letter')
      .regex(/[a-z]/, 'New password must contain at least one lowercase letter')
      .regex(/[0-9]/, 'New password must contain at least one number')
      .regex(/[^A-Za-z0-9]/, 'New password must contain at least one special character'),
    confirmPassword: z.string({ required_error: 'Confirm password is required' }),
    clientTimestamp: z.string().datetime({ message: 'clientTimestamp must be a valid ISO 8601 string' }).optional(),
  })
  .strict()
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New password and confirm password do not match',
    path: ['confirmPassword'],
  });

export const changePasswordSchema = resetPasswordSchema.innerType().omit({ token: true }).extend({
  currentPassword: z.string().min(1),
}).strict().refine(data => data.newPassword === data.confirmPassword, {
  message: 'New password and confirm password do not match', path: ['confirmPassword'],
});

export const updateCompanyProfileSchema = z
  .object({
    contactPerson: z
      .string({ required_error: 'Contact person is required' })
      .trim()
      .min(2, 'Contact person must be at least 2 characters')
      .max(120, 'Contact person cannot exceed 120 characters'),
    contactPhone: z
      .string({ required_error: 'Contact phone is required' })
      .trim()
      .min(8, 'Contact phone must be at least 8 characters')
      .max(20, 'Contact phone cannot exceed 20 characters'),
    contactEmail: z
      .string({ required_error: 'Contact email is required' })
      .trim()
      .toLowerCase()
      .email('Invalid email address format')
      .max(255, 'Contact email cannot exceed 255 characters'),
  })
  .strict();

