import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { AppError, getUserFriendlyErrorMessage } from '@/shared/errors/app.error.js';
import { logger } from '@/shared/utils/logger.util.js';

export const errorHandlerMiddleware = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): Response => {
  const requestId = (req.headers['x-request-id'] as string) || 'UNKNOWN_REQ';

  if (err instanceof ZodError) {
    logger.warn({ err, requestId }, `Validation Error: ${err.message}`);
    return res.status(400).json({
      success: false,
      statusCode: 400,
      error: {
        code: 'BAD_REQUEST',
        message: err.errors[0]?.message || 'Validation failed',
        details: err.errors,
      },
      timestamp: new Date().toISOString(),
      requestId,
    });
  }

  if (err instanceof AppError) {
    logger.warn({ err, requestId }, `Operational Error: ${err.message}`);
    return res.status(err.statusCode).json({
      success: false,
      statusCode: err.statusCode,
      error: {
        code: err.errorCode,
        message: getUserFriendlyErrorMessage(err),
        details: err.details,
      },
      timestamp: err.timestamp,
      requestId,
    });
  }

  logger.error({ err, requestId }, `Unhandled Server Error: ${err.message}`);

  return res.status(500).json({
    success: false,
    statusCode: 500,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: 'Something went wrong on our side. Please try again shortly.',
      details: null,
    },
    timestamp: new Date().toISOString(),
    requestId,
  });
};
