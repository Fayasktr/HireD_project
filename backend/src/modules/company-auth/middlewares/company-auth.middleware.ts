/**
 * ==============================================================================
 * Company Auth Middlewares
 * File: company-auth.middleware.ts
 * Guards company API endpoints, validates first-time setup tokens,
 * and enforces strict request payload/parameter validations.
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { sendError } from '../../../shared/utils/response.util.js';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { honeypotTrap } from '../../../shared/middleware/honeypot.middleware.js';
import { CompanyTokenService, companyTokenService } from '../services/company-token.service.js';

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
        sendError(res, 'VALIDATION_ERROR', issues[0]?.message ?? 'Please check the information and try again.', 400, issues);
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
        sendError(res, 'VALIDATION_ERROR', issues[0]?.message ?? 'Please check the information and try again.', 400, issues);
        return;
      }
      next(error);
    }
  };
}

/** Higher-order middleware factory for validating query-string parameters. */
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
        sendError(res, 'VALIDATION_ERROR', issues[0]?.message ?? 'Please check the information and try again.', 400, issues);
        return;
      }
      next(error);
    }
  };
}

/**
 * Middleware factory protecting company routes with a valid company access token
 */
export function createCompanyAuthMiddleware(tokenService: CompanyTokenService = companyTokenService) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const authorization = req.header('authorization');
      if (!authorization?.startsWith('Bearer ')) {
        throw new UnauthorizedError();
      }

      const token = authorization.slice('Bearer '.length).trim();
      const payload = await tokenService.verifyAccessToken(token);

      (req as any).company = payload;
      res.locals.companyId = payload.companyId;
      res.locals.company = payload;

      next();
    } catch (error) {
      next(error);
    }
  };
}

/**
 * Middleware factory protecting password setup endpoint with a valid setup token
 */
export function createSetupTokenMiddleware(tokenService: CompanyTokenService = companyTokenService) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      let token: string | undefined;

      const authorization = req.header('authorization');
      if (authorization?.startsWith('Bearer ')) {
        token = authorization.slice('Bearer '.length).trim();
      } else if (typeof req.headers['x-setup-token'] === 'string') {
        token = req.headers['x-setup-token'].trim();
      } else if (req.body && typeof req.body.setupToken === 'string') {
        token = req.body.setupToken.trim();
      }

      if (!token) {
        throw new UnauthorizedError('First-time setup token is required for password initialization');
      }

      const payload = await tokenService.verifySetupToken(token);

      (req as any).companySetup = payload;
      res.locals.companyId = payload.companyId;
      res.locals.companySetup = payload;

      next();
    } catch (error) {
      next(error);
    }
  };
}
