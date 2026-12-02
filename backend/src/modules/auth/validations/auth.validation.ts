/**
 * ==============================================================================
 * Auth Input Validation Schemas (Zod DTO Contracts)
 * File: auth.validation.ts (Standardized Full Dot Notation per agent.md)
 * Includes Honeypot bot protection fields and strict string length bounds
 * ==============================================================================
 */

import { z } from 'zod';
import { phoneSchema } from '../../../shared/validation/phone.js';
import { UserRole } from '../types/auth.types.js';

/**
 * Zod validation schema for US-001 Admin Secure Login
 * Enforces email normalization, password constraints, and honeypot trap definition
 */
export const adminLoginSchema = z.object({
  email: z
    .string({ required_error: 'Corporate email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid corporate email address')
    .max(255, 'Email cannot exceed 255 characters'),
  password: z
    .string({ required_error: 'Password is required' })
    .min(8, 'Password must be at least 8 characters long')
    .max(128, 'Password cannot exceed 128 characters'),
  _hp_company_url: z
    .string()
    .max(0, 'Invalid submission detected')
    .optional(),
});

export type AdminLoginSchemaInput = z.infer<typeof adminLoginSchema>;

/**
 * Zod validation schema for Admin Forgot Password
 */
export const adminForgotPasswordSchema = z.object({
  email: z
    .string({ required_error: 'Corporate email is required' })
    .trim()
    .toLowerCase()
    .email('Please provide a valid corporate email address')
    .max(255, 'Email cannot exceed 255 characters'),
  companyWebsite: z.string().max(0).optional(),
  _hp_company_url: z.string().max(0).optional(),
});

export type AdminForgotPasswordInput = z.infer<typeof adminForgotPasswordSchema>;

export const adminSetPasswordSchema = z.object({
  token: z.string().min(32, 'Password reset token is required').max(512),
  newPassword: z.string().min(8).max(128),
});

export type AdminSetPasswordInput = z.infer<typeof adminSetPasswordSchema>;

export const adminChangePasswordSchema = z.object({
  currentPassword: z.string().min(1).max(128),
  newPassword: adminSetPasswordSchema.shape.newPassword
    .regex(/\d/, 'Password must include at least 1 number')
    .regex(/[^A-Za-z0-9]/, 'Password must include at least 1 symbol'),
}).strict();

export type AdminChangePasswordInput = z.infer<typeof adminChangePasswordSchema>;

/**
 * General user login schema
 */
export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid email address format')
    .max(255),
  password: z.string().min(6, 'Password must be at least 6 characters long'),
  _hp_website: z.string().max(0).optional(),
});

export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Invalid email address format')
    .max(255),
  password: z.string().min(8, 'Password must be at least 8 characters long'),
  phone: phoneSchema.optional(),
  role: z.nativeEnum(UserRole).default(UserRole.DRIVER),
});

export const refreshTokenSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenSchema>;
