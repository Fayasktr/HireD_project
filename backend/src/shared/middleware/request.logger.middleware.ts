import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'node:crypto';
import { env } from '../../config/env.config.js';
import { logger } from '../utils/logger.util.js';

const REDACTED_VALUE = '[REDACTED]';
const SENSITIVE_FIELD_PATTERN = /^(authorization|cookie|set-cookie|password|passcode|otp|token|accessToken|refreshToken|setupToken|secret|api[-_]?key|fcmToken)$/i;
const MAX_LOG_DEPTH = 6;
const MAX_ARRAY_ITEMS = 25;
const MAX_STRING_LENGTH = 10_000;

type LoggableValue = Record<string, unknown> | unknown[] | string | number | boolean | null;

function sanitizeForDevelopmentLog(value: unknown, depth = 0): LoggableValue | undefined {
  if (value === undefined || typeof value === 'function' || typeof value === 'symbol') return undefined;
  if (value === null || typeof value === 'boolean' || typeof value === 'number') return value;
  if (typeof value === 'string') {
    return value.length > MAX_STRING_LENGTH ? `${value.slice(0, MAX_STRING_LENGTH)}… [truncated]` : value;
  }
  if (value instanceof Date) return value.toISOString();
  if (depth >= MAX_LOG_DEPTH) return '[Max log depth reached]';

  if (Array.isArray(value)) {
    return value.slice(0, MAX_ARRAY_ITEMS).map((item) => sanitizeForDevelopmentLog(item, depth + 1));
  }

  if (typeof value === 'object') {
    const sanitized: Record<string, unknown> = {};
    for (const [key, nestedValue] of Object.entries(value)) {
      sanitized[key] = SENSITIVE_FIELD_PATTERN.test(key)
        ? REDACTED_VALUE
        : sanitizeForDevelopmentLog(nestedValue, depth + 1);
    }
    return sanitized;
  }

  return String(value);
}

function getActor(req: Request, res: Response): Record<string, unknown> {
  const requestUser = (req as Request & { user?: Record<string, unknown> }).user;
  const company = res.locals.company as Record<string, unknown> | undefined;
  const companySetup = res.locals.companySetup as Record<string, unknown> | undefined;
  const requestBody = req.body as Record<string, unknown> | undefined;
  const email = requestUser?.email ?? company?.email ?? companySetup?.email ?? requestBody?.email;
  const phone = requestUser?.phone ?? requestBody?.phone;

  if (res.locals.driverId) {
    return { type: 'driver', id: res.locals.driverId, ...(email ? { email } : {}), ...(phone ? { phone } : {}) };
  }
  if (res.locals.companyId) {
    return { type: 'company', id: res.locals.companyId, ...(email ? { email } : {}), ...(phone ? { phone } : {}) };
  }
  if (requestUser?.id) {
    return { type: 'user', id: requestUser.id, ...(email ? { email } : {}), ...(phone ? { phone } : {}) };
  }
  return { type: 'anonymous', ...(email ? { email } : {}), ...(phone ? { phone } : {}) };
}

export const requestLoggerMiddleware = (req: Request, res: Response, next: NextFunction): void => {
  const startTime = Date.now();
  const requestId = (req.headers['x-request-id'] as string) || randomUUID();
  const isDevelopment = env.NODE_ENV === 'development';
  const requestBody = isDevelopment ? sanitizeForDevelopmentLog(req.body) : undefined;
  let responseBody: LoggableValue | undefined;
  res.setHeader('x-request-id', requestId);

  if (isDevelopment) {
    const originalJson = res.json.bind(res);
    const originalSend = res.send.bind(res);

    res.json = ((body: unknown) => {
      responseBody = sanitizeForDevelopmentLog(body);
      return originalJson(body);
    }) as Response['json'];

    res.send = ((body: unknown) => {
      responseBody ??= sanitizeForDevelopmentLog(body);
      return originalSend(body);
    }) as Response['send'];
  }

  res.on('finish', () => {
    const duration = Date.now() - startTime;
    if (isDevelopment) {
      logger.info(
        {
          requestId,
          actor: getActor(req, res),
          request: {
            method: req.method,
            path: req.originalUrl || req.url,
            params: sanitizeForDevelopmentLog(req.params),
            query: sanitizeForDevelopmentLog(req.query),
            body: requestBody,
            ip: req.ip,
            userAgent: req.get('user-agent'),
          },
          response: {
            statusCode: res.statusCode,
            body: responseBody,
          },
          durationMs: duration,
        },
        '\x1b[36mHTTP AUDIT\x1b[0m  \x1b[35mACTOR\x1b[0m  \x1b[33mREQUEST\x1b[0m  \x1b[32mRESPONSE\x1b[0m'
      );
      return;
    }

    logger.info(
      {
        requestId,
        method: req.method,
        path: req.originalUrl || req.url,
        statusCode: res.statusCode,
        durationMs: duration,
      },
      'Incoming HTTP Request'
    );
  });

  next();
};
