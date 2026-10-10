import { Response } from 'express';
import { ApiResponse } from '../types/common.types.js';

export function sendSuccess<T>(
  res: Response,
  data?: T,
  message?: string,
  statusCode = 200,
  status?: string,
  includeStatusCode = false,
): Response {
  const payload: ApiResponse<T> = {
    success: true,
    message,
    status,
    ...(includeStatusCode ? { statusCode } : {}),
    data,
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  error: string,
  message?: string,
  statusCode = 500
): Response {
  const payload: ApiResponse = {
    success: false,
    error,
    message,
    timestamp: new Date().toISOString(),
  };
  return res.status(statusCode).json(payload);
}
