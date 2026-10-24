/**
 * ==============================================================================
 * Admin Telemetry Security & Validation Middlewares (ADM-020 / US-047)
 * File: admin-telemetry.middleware.ts (Full Dot Notation per agent.md)
 * Guards telemetry endpoints, enforces Admin RBAC, and validates query/params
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
 * Higher-order middleware factory for validating request route parameters against a Zod schema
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
        sendError(res, 'VALIDATION_ERROR', issues[0]?.message ?? 'Request parameter validation failed.', 400, issues);
        return;
      }
      next(error);
    }
  };
}

/**
 * Higher-order middleware factory for validating request bodies against a Zod schema
 */
export function validateBody(schema: ZodSchema) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (req.body && typeof req.body === 'object') {
        const hasProto = Object.prototype.hasOwnProperty.call(req.body, '__proto__');
        const hasConstructor = Object.prototype.hasOwnProperty.call(req.body, 'constructor');
        if (hasProto || hasConstructor) {
          sendError(res, 'VALIDATION_ERROR', 'Prototype tampering detected in request body.', 400, [
            { field: '__proto__', message: 'Prototype tampering is strictly disallowed' },
          ]);
          return;
        }
      }
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        const issues = error.errors.map((err) => ({
          field: err.path.join('.'),
          message: err.message,
        }));
        sendError(res, 'VALIDATION_ERROR', issues[0]?.message ?? 'Request body validation failed.', 400, issues);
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
