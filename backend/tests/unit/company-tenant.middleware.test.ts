/**
 * ==============================================================================
 * Company Tenant Isolation Guard Unit Tests (CMP-003 / US-008)
 * File: company-tenant.middleware.test.ts
 * ==============================================================================
 */

import { describe, it, expect, vi } from 'vitest';
import { Request, Response, NextFunction } from 'express';
import { requireCompanyTenant, tenantGuard } from '../../src/modules/company-trip-requests/middlewares/company-tenant.middleware.js';

describe('Company Tenant Isolation Guard Middleware (CMP-003 / US-008)', () => {
  const validCompanyId = '8b48ef72-3e2a-4df9-a796-0efb7941b2e1';
  const foreignCompanyId = '9c59fa83-4f3b-5ea0-b807-1fac8052c3f2';

  const createMockContext = (options: {
    localsCompanyId?: unknown;
    companyPayload?: Record<string, unknown>;
    params?: Record<string, string>;
  }) => {
    const req = {
      params: options.params ?? {},
      company: options.companyPayload,
    } as unknown as Request;

    const jsonMock = vi.fn();
    const statusMock = vi.fn().mockReturnValue({ json: jsonMock });

    const res = {
      locals: {
        companyId: options.localsCompanyId,
      },
      status: statusMock,
      json: jsonMock,
    } as unknown as Response;

    const next = vi.fn() as unknown as NextFunction;

    return { req, res, next, statusMock, jsonMock };
  };

  it('rejects with 401 UNAUTHORIZED_TENANT when tenant identity is completely missing', () => {
    const { req, res, next, statusMock, jsonMock } = createMockContext({});
    const middleware = requireCompanyTenant();

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(statusMock).toHaveBeenCalledWith(401);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 401,
        error: expect.objectContaining({
          code: 'UNAUTHORIZED_TENANT',
        }),
      })
    );
  });

  it('rejects with 401 INVALID_TENANT_ID when tenant identifier is not a valid UUID', () => {
    const { req, res, next, statusMock, jsonMock } = createMockContext({
      localsCompanyId: 'invalid-non-uuid-string',
    });
    const middleware = requireCompanyTenant();

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(statusMock).toHaveBeenCalledWith(401);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 401,
        error: expect.objectContaining({
          code: 'INVALID_TENANT_ID',
        }),
      })
    );
  });

  it('successfully binds tenant context from res.locals.companyId and calls next()', () => {
    const { req, res, next } = createMockContext({
      localsCompanyId: validCompanyId,
    });
    const middleware = requireCompanyTenant();

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect((req as any).companyId).toBe(validCompanyId);
    expect((req as any).tenantContext).toEqual({ companyId: validCompanyId });
    expect(res.locals.companyId).toBe(validCompanyId);
  });

  it('successfully binds tenant context from req.company.companyId payload', () => {
    const { req, res, next } = createMockContext({
      companyPayload: { companyId: validCompanyId, role: 'COMPANY_ADMIN' },
    });
    const middleware = tenantGuard();

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect((req as any).companyId).toBe(validCompanyId);
    expect((req as any).tenantContext).toEqual({ companyId: validCompanyId });
  });

  it('successfully binds tenant context from req.company.sub payload', () => {
    const { req, res, next } = createMockContext({
      companyPayload: { sub: validCompanyId },
    });
    const middleware = tenantGuard();

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect((req as any).companyId).toBe(validCompanyId);
  });

  it('blocks cross-tenant route parameter spoofing with 403 FORBIDDEN_TENANT_ACCESS', () => {
    const { req, res, next, statusMock, jsonMock } = createMockContext({
      localsCompanyId: validCompanyId,
      params: { companyId: foreignCompanyId },
    });
    const middleware = requireCompanyTenant({ paramName: 'companyId' });

    middleware(req, res, next);

    expect(next).not.toHaveBeenCalled();
    expect(statusMock).toHaveBeenCalledWith(403);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        statusCode: 403,
        error: expect.objectContaining({
          code: 'FORBIDDEN_TENANT_ACCESS',
        }),
      })
    );
  });

  it('permits route parameter when matching verified tenant ID', () => {
    const { req, res, next } = createMockContext({
      localsCompanyId: validCompanyId,
      params: { companyId: validCompanyId },
    });
    const middleware = requireCompanyTenant({ paramName: 'companyId' });

    middleware(req, res, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect((req as any).companyId).toBe(validCompanyId);
  });
});
