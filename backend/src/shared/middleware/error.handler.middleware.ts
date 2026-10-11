import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/app.error.js';
import { logger } from '../utils/logger.util.js';
import { env } from '../../config/env.config.js';

export const errorHandlerMiddleware = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): Response => {
  const requestId = (req.headers['x-request-id'] as string) || 'UNKNOWN_REQ';

  if (err instanceof AppError) {
    logger.warn({ err, requestId }, `Operational Error: ${err.message}`);
    return res.status(err.statusCode).json({
      success: false,
      statusCode: err.statusCode,
      error: {
        code: err.errorCode,
        message: err.message,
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
      message: env.NODE_ENV === 'production' ? 'An unexpected internal error occurred' : err.message,
      details: null,
    },
    timestamp: new Date().toISOString(),
    requestId,
  });
};
