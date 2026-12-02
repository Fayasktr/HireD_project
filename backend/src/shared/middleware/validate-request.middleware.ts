/**
 * Shared Zod request validation middleware factories.
 * Single source for body/params/query validation across modules (SOLID O/D).
 */

import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { sendError } from '@/shared/utils/response.util.js';

export type ValidateMessageMode = 'generic' | 'firstIssue';

export type ValidateOptions = {
  /**
   * `generic` — stable top-level message (admin modules / most tests).
   * `firstIssue` — top-level message is Zod's first issue (company-facing APIs).
   */
  messageMode?: ValidateMessageMode;
  /** Override generic message for this validator. */
  genericMessage?: string;
  /**
   * When true (default), reject query strings containing `__proto__` before Zod parse.
   * Set false for modules that historically let Zod validate values like `sortBy=__proto__`.
   */
  guardQueryPrototypePollution?: boolean;
};

function zodIssues(error: ZodError) {
  return error.errors.map((err) => ({
    field: err.path.join('.'),
    message: err.message,
  }));
}

function resolveMessage(
  error: ZodError,
  options: ValidateOptions | undefined,
  defaultGeneric: string,
): string {
  const issues = zodIssues(error);
  if (options?.messageMode === 'firstIssue') {
    return issues[0]?.message ?? options.genericMessage ?? defaultGeneric;
  }
  return options?.genericMessage ?? defaultGeneric;
}

function hasPrototypePollutionKeys(value: unknown): boolean {
  if (!value || typeof value !== 'object') return false;
  return (
    Object.prototype.hasOwnProperty.call(value, '__proto__') ||
    Object.prototype.hasOwnProperty.call(value, 'constructor')
  );
}

function rawQueryHasPrototypePollution(req: Request): boolean {
  const rawUrl = req.originalUrl || req.url || '';
  const queryIdx = rawUrl.indexOf('?');
  if (queryIdx === -1) return false;
  const rawQuery = decodeURIComponent(rawUrl.slice(queryIdx + 1));
  return rawQuery.includes('__proto__') || rawQuery.includes('constructor.prototype');
}

/** Validate request body against a Zod schema (includes prototype-pollution guard). */
export function validateBody(schema: ZodSchema, options?: ValidateOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (hasPrototypePollutionKeys(req.body)) {
        sendError(res, 'VALIDATION_ERROR', 'Prototype tampering detected in request body.', 400, [
          { field: '__proto__', message: 'Prototype tampering is strictly disallowed' },
        ]);
        return;
      }
      req.body = await schema.parseAsync(req.body);
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        sendError(
          res,
          'VALIDATION_ERROR',
          resolveMessage(error, options, 'Request payload validation failed.'),
          400,
          zodIssues(error),
        );
        return;
      }
      next(error);
    }
  };
}

/** Validate route params against a Zod schema. */
export function validateParams(schema: ZodSchema, options?: ValidateOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      req.params = (await schema.parseAsync(req.params)) as any;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        sendError(
          res,
          'VALIDATION_ERROR',
          resolveMessage(error, options, 'Request path parameters validation failed.'),
          400,
          zodIssues(error),
        );
        return;
      }
      next(error);
    }
  };
}

/** Validate query string against a Zod schema (includes prototype-pollution guard). */
export function validateQuery(schema: ZodSchema, options?: ValidateOptions) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (options?.guardQueryPrototypePollution !== false && rawQueryHasPrototypePollution(req)) {
        sendError(res, 'VALIDATION_ERROR', 'Prototype tampering detected in query parameters.', 400, [
          { field: '__proto__', message: 'Prototype tampering is strictly disallowed' },
        ]);
        return;
      }
      req.query = (await schema.parseAsync(req.query)) as any;
      next();
    } catch (error) {
      if (error instanceof ZodError) {
        sendError(
          res,
          'VALIDATION_ERROR',
          resolveMessage(error, options, 'Request query parameters validation failed.'),
          400,
          zodIssues(error),
        );
        return;
      }
      next(error);
    }
  };
}
