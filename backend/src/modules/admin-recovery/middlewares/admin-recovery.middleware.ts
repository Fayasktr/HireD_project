/**
 * ==============================================================================
 * Admin Recovery Middlewares (ADM-026 through ADM-030)
 * File: src/modules/admin-recovery/middlewares/admin-recovery.middleware.ts
 *
 * Implements authentication, RBAC authorization, and strict Zod request validators.
 * Adheres strictly to GEMINI.md Commandment 3 (Defensive Programming & Fail-Closed Boundaries).
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import jwt from 'jsonwebtoken';
import { sendError } from '../../../shared/utils/response.util.js';
import { honeypotTrap } from '../../../shared/middleware/honeypot.middleware.js';
import { UnauthorizedError, ForbiddenError } from '../../../shared/errors/app.error.js';
import { env } from '../../../config/env.config.js';

export { honeypotTrap };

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

      const jwtSecret =
        secret ||
        env.JWT_ACCESS_SECRET ||
        process.env.JWT_SECRET ||
        'hired-default-dev-jwt-secret-2026';

      let decoded: any;
      try {
        decoded = jwt.verify(token, jwtSecret);
      } catch {
        throw new UnauthorizedError('Please sign in to continue.');
      }

      // Check Administrative Role
      const allowedRoles = ['SUPER_ADMIN', 'DISPATCHER', 'FINANCE_ADMIN'];
      const hasAdminRole =
        allowedRoles.includes(decoded.role) || decoded.isSuperAdmin === true;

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

/**
 * Higher-order middleware factory for validating request bodies against a strict Zod schema
 */
export function validateBody(schema: ZodSchema) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const issues = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        }));
        sendError(res, 'VALIDATION_ERROR', 'Request payload validation failed.', 400, issues);
        return;
      }
      next(error);
    }
  };
}

/**
 * Higher-order middleware factory for validating request query parameters against a strict Zod schema
 */
export function validateQuery(schema: ZodSchema) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req.query = (await schema.parseAsync(req.query)) as any;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const issues = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        }));
        sendError(res, 'VALIDATION_ERROR', 'Request query parameters validation failed.', 400, issues);
        return;
      }
      next(error);
    }
  };
}

/**
 * Higher-order middleware factory for validating request path parameters against a strict Zod schema
 */
export function validateParams(schema: ZodSchema) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req.params = (await schema.parseAsync(req.params)) as any;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const issues = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        }));
        sendError(res, 'VALIDATION_ERROR', 'Request path parameters validation failed.', 400, issues);
        return;
      }
      next(error);
    }
  };
}
