/**
 * ==============================================================================
 * Shared In-Memory Rate Limiter Middleware
 * Location: src/shared/middleware/rate-limit.middleware.ts
 * ==============================================================================
 */

import { Request, Response, NextFunction, RequestHandler } from 'express';
import { sendError } from '@/shared/utils/response.util.js';
import { logger } from '@/shared/utils/logger.util.js';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  prefix?: string;
  enforceInTest?: boolean;
  keyGenerator?: (req: Request) => string;
  message?: string;
}

interface RateLimitEntry {
  count: number;
  resetAt: number;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim().length > 0) {
    return forwarded.split(',')[0].trim();
  }
  return req.ip || req.socket.remoteAddress || 'unknown';
}

function defaultKeyGenerator(req: Request, prefix: string): string {
  const ip = getClientIp(req);
  const rawEmail =
    req.body && typeof req.body === 'object' && typeof req.body.email === 'string'
      ? req.body.email.trim().toLowerCase()
      : '';
  return rawEmail ? `${prefix}:${ip}:${rawEmail}` : `${prefix}:${ip}`;
}

export function createRateLimiter(options: RateLimitOptions): RequestHandler {
  const {
    windowMs,
    max,
    prefix = 'rl',
    enforceInTest = false,
    keyGenerator,
    message = 'Too many attempts were made. Please try again later.',
  } = options;

  const store = new Map<string, RateLimitEntry>();

  return (req: Request, res: Response, next: NextFunction): void => {
    const isTestEnv = process.env.NODE_ENV === 'test' || process.env.VITEST === 'true';
    if (isTestEnv && !enforceInTest) {
      next();
      return;
    }

    const now = Date.now();

    // Lazy prune expired entries to prevent unbounded memory growth
    if (store.size > 1000) {
      for (const [k, entry] of store.entries()) {
        if (entry.resetAt <= now) {
          store.delete(k);
        }
      }
    }

    const key = keyGenerator ? keyGenerator(req) : defaultKeyGenerator(req, prefix);
    const existing = store.get(key);

    let entry: RateLimitEntry;
    if (!existing || existing.resetAt <= now) {
      entry = { count: 1, resetAt: now + windowMs };
      store.set(key, entry);
    } else {
      existing.count += 1;
      entry = existing;
    }

    const remaining = Math.max(0, max - entry.count);
    const resetSeconds = Math.max(1, Math.ceil((entry.resetAt - now) / 1000));

    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(remaining));
    res.setHeader('RateLimit-Reset', String(resetSeconds));

    if (entry.count > max) {
      res.setHeader('Retry-After', String(resetSeconds));
      logger.warn(
        { ip: getClientIp(req), path: req.originalUrl, prefix, count: entry.count },
        '[SECURITY] RATE_LIMIT_EXCEEDED'
      );
      sendError(res, 'RATE_LIMIT_EXCEEDED', message, 429);
      return;
    }

    next();
  };
}
