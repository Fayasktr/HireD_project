/**
 * ==============================================================================
 * Admin Drivers Middlewares
 * File: src/modules/admin-drivers/middlewares/admin-drivers.middleware.ts
 *
 * Integrates Honeypot Bot Trap, Zod body validation, and Zod params validation.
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

/**
 * Higher-order middleware factory for strict query string validation.
 * Coerces types (page, limit) and reassigns parsed values to req.query.
 */
export function validateQuery(schema: ZodSchema) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const parsed = await schema.parseAsync(req.query);
      req.query = parsed as any;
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
 * Admin Authentication & RBAC Guard
 * Enforces valid JWT token and administrative role (SUPER_ADMIN, DISPATCHER, FINANCE_ADMIN, or isSuperAdmin === true)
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


