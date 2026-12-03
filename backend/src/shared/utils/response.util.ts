// ==============================================================================
// Shared API Response Utility (Standard JSON Envelopes)
// Follows Section 8.4 of architecture.md
// ==============================================================================

import { Response } from 'express';
import { ApiResponse } from '../types/common.types';
import { HTTP_STATUS } from '@shared/constants/http-status';

export function sendSuccess<T>(
  res: Response,
  data?: T,
  message = 'Operation successful',
  statusCode: number = HTTP_STATUS.OK,
  status?: string,
  includeStatusCode = false,
  meta?: Record<string, unknown>
): Response {
  const req = (res as any).req;
  const requestId = req?.headers?.['x-request-id'] as string | undefined;

  const payload: ApiResponse<T> = {
    success: true,
    statusCode,
    message,
    status,
    ...(includeStatusCode ? { statusCode } : {}),
    data,
    meta: {
      timestamp: new Date().toISOString(),
      requestId,
      ...meta,
    },
  };

  return res.status(statusCode).json(payload);
}

export function sendError(
  res: Response,
  code: string,
  message: string,
  statusCode: number = HTTP_STATUS.BAD_REQUEST,
  details?: unknown
): Response {
  const req = (res as any).req;
  const requestId = req?.headers?.['x-request-id'] as string | undefined;

  const payload: ApiResponse = {
    success: false,
    statusCode,
    error: {
      code,
      message,
      details: details ?? null,
    },
    timestamp: new Date().toISOString(),
    requestId,
  };

  return res.status(statusCode).json(payload);
}
