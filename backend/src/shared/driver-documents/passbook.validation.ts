import { z } from 'zod';
import { DRIVER_DOCUMENT_TYPES } from './types.js';

export const documentTypeSchema = z.enum(DRIVER_DOCUMENT_TYPES);

export const passbookUploadUrlSchema = z.object({
  contentType: z.enum(['image/jpeg', 'image/png']),
});

export const completePassbookUploadSchema = z.object({
  objectKey: z.string().min(1).max(512),
  originalFileName: z.string().trim().min(1).max(255),
  contentType: z.enum(['image/jpeg', 'image/png']),
});
