/**
 * ==============================================================================
 * Notification Input Validations
 * File: notification.validation.ts
 *
 * Implements strict Zod schema validation for notification query params and mutations.
 * ==============================================================================
 */

import { z } from 'zod';

export const notificationIdParamSchema = z
  .object({
    id: z.string().uuid({ message: 'Notification ID must be a valid UUID' }),
  })
  .strict();

export const listNotificationsQuerySchema = z
  .object({
    page: z
      .string()
      .optional()
      .transform((val) => (val ? Math.max(1, parseInt(val, 10) || 1) : 1)),
    limit: z
      .string()
      .optional()
      .transform((val) => (val ? Math.min(100, Math.max(1, parseInt(val, 10) || 20)) : 20)),
    isMarkAsRead: z
      .string()
      .optional()
      .transform((val) => {
        if (val === undefined) return undefined;
        return val === 'true' || val === '1';
      }),
    type: z.string().trim().min(1).max(100).optional(),
  })
  .strict();

export const adminListNotificationsQuerySchema = z
  .object({
    page: z
      .string()
      .optional()
      .transform((val) => (val ? Math.max(1, parseInt(val, 10) || 1) : 1)),
    limit: z
      .string()
      .optional()
      .transform((val) => (val ? Math.min(100, Math.max(1, parseInt(val, 10) || 20)) : 20)),
    isMarkAsRead: z
      .string()
      .optional()
      .transform((val) => {
        if (val === undefined) return undefined;
        return val === 'true' || val === '1';
      }),
    type: z.string().trim().min(1).max(100).optional(),
    driverId: z.string().uuid({ message: 'driverId must be a valid UUID' }).optional(),
    companyId: z.string().uuid({ message: 'companyId must be a valid UUID' }).optional(),
    all: z
      .string()
      .optional()
      .transform((val) => val === 'true' || val === '1'),
  })
  .strict();

export type NotificationIdParam = z.infer<typeof notificationIdParamSchema>;
export type ListNotificationsQueryInput = z.infer<typeof listNotificationsQuerySchema>;
export type AdminListNotificationsQueryInput = z.infer<typeof adminListNotificationsQuerySchema>;
