import { z } from 'zod';
import { DRIVER_DOCUMENT_TYPES } from './driver-onboarding.types.js';

export const documentTypeSchema = z.enum(DRIVER_DOCUMENT_TYPES);
export const uploadUrlSchema = z.object({ contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']) });
export const completeUploadSchema = z.object({
  objectKey: z.string().min(1).max(512),
  originalFileName: z.string().trim().min(1).max(255),
  contentType: z.enum(['application/pdf', 'image/jpeg', 'image/png']),
  sizeBytes: z.number().int().positive().max(10 * 1024 * 1024),
});
