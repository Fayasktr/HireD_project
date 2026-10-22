/**
 * ==============================================================================
 * Admin Orders Middlewares
 * File: admin-orders.middleware.ts
 *
 * Implements reusable request validation and security traps for admin order intake.
 * Follows GEMINI.md Commandment 3 (Defensive Programming & Fail-Closed Boundaries).
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { sendError } from '../../../shared/utils/response.util.js';
import { honeypotTrap } from '../../../shared/middleware/honeypot.middleware.js';

export { honeypotTrap };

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

