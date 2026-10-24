/**
 * Company Auth Middlewares
 * Shared Zod validation + company-specific token guards.
 */

import { Request, Response, NextFunction } from 'express';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { honeypotTrap } from '../../../shared/middleware/honeypot.middleware.js';
import type { ICompanyTokenService } from '../types/company-auth.types.js';
import { companyTokenService } from '../services/company-token.service.js';

import { ZodSchema } from 'zod';
import {
  validateBody as sharedValidateBody,
  validateParams as sharedValidateParams,
  validateQuery as sharedValidateQuery,
} from '../../../shared/middleware/validate-request.middleware.js';

export { honeypotTrap };

/** Company APIs surface the first Zod issue as the top-level error message. */
const companyValidateOptions = { messageMode: 'firstIssue' as const };

export function validateBody(schema: ZodSchema) {
  return sharedValidateBody(schema, companyValidateOptions);
}

export function validateParams(schema: ZodSchema) {
  return sharedValidateParams(schema, companyValidateOptions);
}

export function validateQuery(schema: ZodSchema) {
  return sharedValidateQuery(schema, companyValidateOptions);
}

/**
 * Middleware factory protecting company routes with a valid company access token
 */
export function createCompanyAuthMiddleware(tokenService: ICompanyTokenService = companyTokenService) {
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
export function createSetupTokenMiddleware(tokenService: ICompanyTokenService = companyTokenService) {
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
