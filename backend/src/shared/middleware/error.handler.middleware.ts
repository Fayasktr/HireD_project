import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { ERROR_CODES } from '@shared/constants/error-codes';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { AppError, ERROR_MESSAGES, getUserFriendlyErrorMessage } from '../errors/app.error';
import { logger } from '../utils/logger.util';

export const errorHandlerMiddleware = (
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): Response => {
  const requestId = (req.headers['x-request-id'] as string) || 'UNKNOWN_REQ';

  if (err instanceof ZodError) {
    logger.warn({ err, requestId }, `Validation Error: ${err.message}`);
    return res.status(HTTP_STATUS.BAD_REQUEST).json({
      success: false,
      statusCode: HTTP_STATUS.BAD_REQUEST,
      error: {
        code: ERROR_CODES.BAD_REQUEST,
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

  return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
    success: false,
    statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
    error: {
      code: ERROR_CODES.INTERNAL_SERVER_ERROR,
      message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
      details: null,
    },
    timestamp: new Date().toISOString(),
    requestId,
  });
};
