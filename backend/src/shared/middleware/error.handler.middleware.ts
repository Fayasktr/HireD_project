import { Request, Response, NextFunction } from 'express';
import { AppError, getUserFriendlyErrorMessage } from '../errors/app.error.js';
import { logger } from '../utils/logger.util.js';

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
