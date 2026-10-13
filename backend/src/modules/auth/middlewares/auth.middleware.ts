/**
 * ==============================================================================
 * Auth Security Middlewares
 * Location: src/modules/auth/auth.middleware.ts
 * Integrates shared honeypot bot trap and Zod request body validation
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { sendError } from '../../../shared/utils/response.util.js';
import { honeypotTrap } from '../../../shared/middleware/honeypot.middleware.js';

export { honeypotTrap };

/**
 * Higher-order middleware factory for validating request bodies against a Zod schema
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
