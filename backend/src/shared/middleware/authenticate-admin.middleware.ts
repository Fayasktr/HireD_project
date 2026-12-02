// Shared Staff JWT + RBAC guard
import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { UnauthorizedError, ForbiddenError } from '@/shared/errors/app.error.js';
import { env } from '@/config/env.config.js';
import { ALL_STAFF_ROLES } from '@/shared/constants/staff-roles.js';

export const DEFAULT_STAFF_ROLES = ALL_STAFF_ROLES;
export const DEFAULT_ADMIN_ROLES = ALL_STAFF_ROLES;

export type AuthenticateStaffOptions = {
  secret?: string;
  allowedRoles?: readonly string[];
};

export type AuthenticateAdminOptions = AuthenticateStaffOptions;

export function authenticateStaff(secretOrOptions?: string | AuthenticateStaffOptions) {
  const options: AuthenticateStaffOptions =
    typeof secretOrOptions === 'string' ? { secret: secretOrOptions } : secretOrOptions ?? {};

  const allowedRoles = options.allowedRoles ?? DEFAULT_STAFF_ROLES;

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

      const hasAllowedRole = allowedRoles.includes(decoded.role);
      if (!hasAllowedRole) {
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

export const authenticateAdmin = authenticateStaff;
