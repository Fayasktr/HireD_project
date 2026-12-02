import { describe, it, expect, vi } from 'vitest';
import type { Request, Response, NextFunction } from 'express';
import { createRateLimiter } from '../../src/shared/middleware/rate-limit.middleware.js';

function createMockReq(ip: string, email?: string): Request {
  return {
    ip,
    headers: {},
    socket: { remoteAddress: ip },
    originalUrl: '/api/v1/staff/auth/login',
    body: email ? { email } : {},
  } as unknown as Request;
}

function createMockRes() {
  const headers: Record<string, string> = {};
  const res = {
    statusCode: 200,
    body: null as unknown,
    setHeader: vi.fn((k: string, v: string) => {
      headers[k] = v;
    }),
    status: vi.fn((code: number) => {
      res.statusCode = code;
      return res;
    }),
    json: vi.fn((payload: unknown) => {
      res.body = payload;
      return res;
    }),
  };
  return { res: res as unknown as Response, headers, raw: res };
}

describe('createRateLimiter middleware', () => {
  it('allows requests up to max and blocks subsequent requests with 429 RATE_LIMIT_EXCEEDED', () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      max: 2,
      prefix: 'test-login',
      enforceInTest: true,
    });

    const next = vi.fn() as NextFunction;

    const r1 = createMockRes();
    limiter(createMockReq('10.0.0.1', 'admin@hired.com'), r1.res, next);
    expect(next).toHaveBeenCalledTimes(1);
    expect(r1.headers['RateLimit-Remaining']).toBe('1');

    const r2 = createMockRes();
    limiter(createMockReq('10.0.0.1', 'admin@hired.com'), r2.res, next);
    expect(next).toHaveBeenCalledTimes(2);
    expect(r2.headers['RateLimit-Remaining']).toBe('0');

    const r3 = createMockRes();
    limiter(createMockReq('10.0.0.1', 'admin@hired.com'), r3.res, next);
    expect(next).toHaveBeenCalledTimes(2);
    expect(r3.raw.statusCode).toBe(429);
    expect(r3.headers['Retry-After']).toBeDefined();
    expect(r3.raw.body).toMatchObject({
      success: false,
      error: { code: 'RATE_LIMIT_EXCEEDED' },
    });
  });

  it('tracks different email targets independently from the same IP', () => {
    const limiter = createRateLimiter({
      windowMs: 60_000,
      max: 1,
      prefix: 'test-isolation',
      enforceInTest: true,
    });

    const next = vi.fn() as NextFunction;
    limiter(createMockReq('10.0.0.2', 'a@hired.com'), createMockRes().res, next);
    limiter(createMockReq('10.0.0.2', 'b@hired.com'), createMockRes().res, next);
    expect(next).toHaveBeenCalledTimes(2);
  });
});
