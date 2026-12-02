import { Request, Response } from 'express';
import { z } from 'zod';
import { BadRequestError } from '@/shared/errors/app.error.js';
import { logger } from '@/shared/logging/index.js';
import { sendSuccess } from '@/shared/utils/response.util.js';

const uploadFailureSchema = z.object({
  objectKey: z.string().trim().min(1).max(512),
  httpStatus: z.number().int().min(0).max(599).refine((status) => status === 0 || status >= 300),
  s3ErrorCode: z.string().trim().min(1).max(128),
  s3RequestId: z.string().trim().min(1).max(128).optional().nullable(),
}).strict();

const ownedObjectPrefixes = (driverId: string): string[] => [
  `driver-documents/${driverId}/`,
  `drivers/${driverId}/passbook/`,
  `driver-profile-images/${driverId}/`,
  `trip-start-selfies/${driverId}/`,
  `trip-end-selfies/${driverId}/`,
  `trip-expense-receipts/${driverId}/`,
];

export async function reportDriverS3UploadFailure(req: Request, res: Response): Promise<void> {
  const driverId = res.locals.driverId as string;
  const failure = uploadFailureSchema.parse(req.body);
  if (!ownedObjectPrefixes(driverId).some((prefix) => failure.objectKey.startsWith(prefix))) {
    throw new BadRequestError('S3 upload key does not belong to this driver');
  }

  logger.warn({
    event: 'driver_s3_upload_failed',
    driverId,
    objectKey: failure.objectKey,
    httpStatus: failure.httpStatus,
    s3ErrorCode: failure.s3ErrorCode,
    s3RequestId: failure.s3RequestId ?? null,
  }, 'Driver app reported a failed S3 upload');

  sendSuccess(res, { logged: true }, 'S3 upload failure logged');
}
