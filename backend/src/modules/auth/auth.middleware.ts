/**
 * ==============================================================================
 * Auth Security Middlewares
 * 1. Honeypot Bot Trap: Tarpits and silently rejects automated credential bots
 * 2. Zod Request Body Validator: Validates request payloads and strips illegal fields
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';

/**
 * Honeypot Trap Middleware
 * Detects automated bots that blindly fill invisible honeypot form fields.
 * If triggered, enforces an artificial 2500ms tarpit delay and returns a silent 401.
 */
export async function honeypotTrap(req: Request, res: Response, next: NextFunction): Promise<void> {
  const honeypotFields = ['_hp_company_url', '_hp_website', '_hp_fax_number'];
  let isBot = false;

  if (req.body && typeof req.body === 'object') {
    for (const field of honeypotFields) {
      if (req.body[field] && typeof req.body[field] === 'string' && req.body[field].trim().length > 0) {
        isBot = true;
        break;
      }
    }
  }

  if (isBot) {
    // Artificial 2,500ms tarpit delay to exhaust malicious bot thread pools
    await new Promise((resolve) => setTimeout(resolve, 2500));

    console.warn(
      `[SECURITY] BOT_HONEYPOT_TRIGGERED: IP=${req.ip || req.socket.remoteAddress} Path=${req.originalUrl}`
    );

    res.status(401).json({
      status: 'error',
      code: 'INVALID_CREDENTIALS',
      message: 'Invalid email or password.',
    });
    return;
  }

  // Clean honeypot fields from req.body before reaching domain controllers
  if (req.body && typeof req.body === 'object') {
    for (const field of honeypotFields) {
      delete req.body[field];
    }
  }

  next();
}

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
        res.status(400).json({
          status: 'error',
          code: 'VALIDATION_ERROR',
          message: 'Request payload validation failed.',
          errors: error.errors.map((err) => ({
            field: err.path.join('.'),
            message: err.message,
          })),
        });
        return;
      }
      next(error);
    }
  };
}
