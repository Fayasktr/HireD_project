/**
 * Shared Admin JWT + RBAC guard.
 * Single source for admin authentication across admin modules (SOLID O/D).
 */

import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UnauthorizedError, ForbiddenError } from '../errors/app.error.js';
import { env } from '../../config/env.config.js';

export const DEFAULT_ADMIN_ROLES = ['SUPER_ADMIN', 'DISPATCHER', 'FINANCE_ADMIN'] as const;

export type AuthenticateAdminOptions = {
  /** JWT secret override (tests). Defaults to env.JWT_ACCESS_SECRET. */
  secret?: string;
  /** Roles allowed through. Defaults to SUPER_ADMIN / DISPATCHER / FINANCE_ADMIN. */
  allowedRoles?: readonly string[];
};

/**
 * Admin Authentication & RBAC Guard.
 * Enforces Bearer JWT and an administrative role (or isSuperAdmin).
 */
export function authenticateAdmin(secretOrOptions?: string | AuthenticateAdminOptions) {
  const options: AuthenticateAdminOptions =
    typeof secretOrOptions === 'string' ? { secret: secretOrOptions } : secretOrOptions ?? {};

  const allowedRoles = options.allowedRoles ?? DEFAULT_ADMIN_ROLES;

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

      const jwtSecret =
        options.secret || env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

      let decoded: any;
      try {
        decoded = jwt.verify(token, jwtSecret);
      } catch {
        throw new UnauthorizedError('Please sign in to continue.');
      }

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
