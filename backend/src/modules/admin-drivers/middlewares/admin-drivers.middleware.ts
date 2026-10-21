/**
 * ==============================================================================
 * Admin Drivers Middlewares
 * File: src/modules/admin-drivers/middlewares/admin-drivers.middleware.ts
 *
 * Integrates Honeypot Bot Trap and Zod body validation.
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
