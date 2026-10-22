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
import { sendError } from '../../../shared/utils/response.util.js';
import { honeypotTrap } from '../../../shared/middleware/honeypot.middleware.js';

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

