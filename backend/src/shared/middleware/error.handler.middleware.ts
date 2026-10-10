import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/app.error.js';
import { logger } from '../utils/logger.util.js';
import { env } from '../../config/env.config.js';

export const errorHandlerMiddleware = (
  err: Error,
  _req: Request,
  res: Response,
  _next: NextFunction
): Response => {
  if (err instanceof AppError) {
    return res.status(err.statusCode).json({
      success: false,
      error: err.name,
      message: err.message,
      details: err.details ?? undefined,
      timestamp: err.timestamp,
    });
  }

  logger.error({ err }, 'Unhandled Server Error');

  return res.status(500).json({
    success: false,
    error: 'InternalServerError',
    message: env.NODE_ENV === 'production' ? 'An unexpected internal error occurred' : err.message,
    timestamp: new Date().toISOString(),
  });
};
