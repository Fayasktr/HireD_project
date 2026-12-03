import { z } from 'zod';

export const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const MONTH_YYYY_MM_REGEX = /^\d{4}-(0[1-9]|1[0-2])$/;

export function uuidSchema(message = 'Invalid UUID format') {
  return z.string().trim().regex(UUID_REGEX, message);
}

export function monthQuerySchema(message = 'Month must be in YYYY-MM format (e.g. 2026-10)') {
  return z.string().trim().regex(MONTH_YYYY_MM_REGEX, message);
}

export function paginationQueryFields(defaultLimit = 20, maxLimit = 100) {
  return {
    page: z.coerce.number().int().min(1, 'Page must be at least 1').default(1),
    limit: z.coerce.number().int().min(1).max(maxLimit, `Limit cannot exceed ${maxLimit}`).default(defaultLimit),
  };
}

export function optionalNotesSchema(maxLength = 2000) {
  return z.string().trim().max(maxLength, `Notes cannot exceed ${maxLength} characters`).optional();
}
