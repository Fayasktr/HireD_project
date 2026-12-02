/**
 * ==============================================================================
 * Company Tenant Isolation Guard Middleware
 * File: company-tenant.middleware.ts (CMP-003 / US-008)
 * 
 * Enforces strict zero-trust tenant boundary isolation for all corporate portal routes.
 * Guarantees that every request context binds a verified companyId and rejects
 * unauthenticated, cross-tenant, or malformed tenant identifiers.
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { sendError } from '../../../shared/utils/response.util.js';

const uuidSchema = z.string().uuid();

export interface TenantGuardOptions {
  /** Optional parameter name if companyId can be extracted from route params */
  paramName?: string;
}

/**
 * Tenant Isolation Guard Middleware
 * Extracts and verifies the authenticated company ID from JWT session context,
 * asserts RFC 4122 UUID formatting, and attaches it firmly to the request object.
 */
export function requireCompanyTenant(options: TenantGuardOptions = {}) {
  return (req: Request, res: Response, next: NextFunction): void => {
    // 1. Extract tenant identity from JWT context populated by createCompanyAuthMiddleware
    const companyPayload = (req as any).company;
    const resolvedCompanyId: unknown =
      res.locals.companyId ||
      companyPayload?.companyId ||
      companyPayload?.sub;

    if (!resolvedCompanyId || typeof resolvedCompanyId !== 'string') {
      sendError(
        res,
        'UNAUTHORIZED_TENANT',
        'Corporate tenant identity is missing or unauthenticated.',
        401
      );
      return;
    }

    // 2. Validate tenant ID format against UUID RFC 4122 standard
    const uuidParse = uuidSchema.safeParse(resolvedCompanyId.trim());
    if (!uuidParse.success) {
      sendError(
        res,
        'INVALID_TENANT_ID',
        'Corporate tenant identifier is not a valid UUID.',
        401
      );
      return;
    }

    const verifiedCompanyId = uuidParse.data;

    // 3. Prevent cross-tenant parameter spoofing if paramName is specified
    if (options.paramName && req.params[options.paramName]) {
      const paramTenantId = req.params[options.paramName].trim();
      if (paramTenantId !== verifiedCompanyId) {
        sendError(
          res,
          'FORBIDDEN_TENANT_ACCESS',
          'Cross-tenant resource access is forbidden.',
          403
        );
        return;
      }
    }

    // 4. Attach verified tenant context to request and response locals
    (req as any).companyId = verifiedCompanyId;
    res.locals.companyId = verifiedCompanyId;
    (req as any).tenantContext = { companyId: verifiedCompanyId };

    next();
  };
}

/**
 * Standard alias for requireCompanyTenant
 */
export const tenantGuard = requireCompanyTenant;
