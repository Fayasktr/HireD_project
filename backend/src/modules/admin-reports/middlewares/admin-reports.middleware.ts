/**
 * ==============================================================================
 * Admin Reports Security & Validation Middlewares (EPIC-17: ADM-040 to ADM-046)
 * File: src/modules/admin-reports/middlewares/admin-reports.middleware.ts
 * Guards report endpoints, enforces Admin RBAC, and validates query parameters
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import jwt from 'jsonwebtoken';
import { sendError } from '../../../shared/utils/response.util.js';
import { UnauthorizedError, ForbiddenError } from '../../../shared/errors/app.error.js';
import { honeypotTrap } from '../../../shared/middleware/honeypot.middleware.js';
import { env } from '../../../config/env.config.js';

export { honeypotTrap };

/**
 * Higher-order middleware factory for validating request query strings against a Zod schema
 * Includes anti-prototype pollution protection
 */
export function validateQuery(schema: ZodSchema) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rawUrl = req.originalUrl || req.url || '';
      const queryIdx = rawUrl.indexOf('?');
      if (queryIdx !== -1) {
        const rawQuery = decodeURIComponent(rawUrl.slice(queryIdx + 1));
        if (rawQuery.includes('__proto__') || rawQuery.includes('constructor.prototype')) {
          sendError(res, 'VALIDATION_ERROR', 'Prototype tampering detected in query parameters.', 400, [
            { field: '__proto__', message: 'Prototype tampering is strictly disallowed' },
          ]);
          return;
        }
      }
      req.query = (await schema.parseAsync(req.query)) as any;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const issues = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        }));
        sendError(res, 'VALIDATION_ERROR', issues[0]?.message ?? 'Request query validation failed.', 400, issues);
        return;
      }
      next(error);
    }
  };
}

/**
 * Admin Authentication & RBAC Guard
 * Enforces valid JWT token and administrative role (SUPER_ADMIN, DISPATCHER, FINANCE_ADMIN)
 */
export function authenticateAdmin(secret?: string) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authorization = req.headers.authorization;
      if (!authorization || !authorization.startsWith('Bearer ')) {
        throw new UnauthorizedError('Please sign in to continue.');
      }

      const token = authorization.slice('Bearer '.length).trim();
      if (!token) {
        throw new UnauthorizedError('Please sign in to continue.');
      }

      const jwtSecret = secret || env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';
      let decoded: any;
      try {
        decoded = jwt.verify(token, jwtSecret);
      } catch {
        throw new UnauthorizedError('Please sign in to continue.');
      }

      // Check Administrative Role
      const allowedRoles = ['SUPER_ADMIN', 'DISPATCHER', 'FINANCE_ADMIN'];
      const hasAdminRole = allowedRoles.includes(decoded.role) || decoded.isSuperAdmin === true;

      if (!hasAdminRole) {
        throw new ForbiddenError('You do not have permission to do that.');
      }

      (req as any).user = decoded;
      res.locals.user = decoded;
      next();
    } catch (error) {
      next(error);
    }
  };
}
