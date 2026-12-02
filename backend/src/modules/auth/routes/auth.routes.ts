/**
 * ==============================================================================
 * Auth Routes: HTTP Route Definitions (V/Routes in MVCS)
 * File: auth.routes.ts (Standardized Full Dot Notation)
 * Mounts security middlewares (honeypot trap, Zod validation) and controller methods
 * ==============================================================================
 */

import { Router } from 'express';
import { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware.js';
import { createRateLimiter } from '../../../shared/middleware/rate-limit.middleware.js';
import { IAuthController } from '../controllers/auth.controller.js';
import { honeypotTrap, validateBody } from '../middlewares/auth.middleware.js';
import {
  adminChangePasswordSchema,
  adminForgotPasswordSchema,
  adminSetPasswordSchema,
  loginSchema,
  registerSchema,
} from '@modules/auth/validations/auth.validation.js';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export function createAuthRouter(controller: IAuthController): Router {
  const router = Router();
  const loginRateLimiter = createRateLimiter({ windowMs: FIFTEEN_MINUTES_MS, max: 10, prefix: 'staff-login' });
  const forgotPasswordRateLimiter = createRateLimiter({ windowMs: FIFTEEN_MINUTES_MS, max: 5, prefix: 'staff-forgot-pw' });
  const setPasswordRateLimiter = createRateLimiter({ windowMs: FIFTEEN_MINUTES_MS, max: 10, prefix: 'staff-set-pw' });

  router.post(
    '/staff/forgot-password',
    forgotPasswordRateLimiter,
    honeypotTrap,
    validateBody(adminForgotPasswordSchema),
    (req, res, next) => controller.forgotPassword(req, res, next)
  );

  router.post(
    '/set-password',
    setPasswordRateLimiter,
    validateBody(adminSetPasswordSchema),
    (req, res, next) => controller.setPassword(req, res, next)
  );

  /**
   * General User Login
   */
  router.post(
    '/login',
    loginRateLimiter,
    honeypotTrap,
    validateBody(loginSchema),
    (req, res, next) => controller.login(req, res, next)
  );

  /**
   * General User Registration
   */
  router.post(
    '/register',
    validateBody(registerSchema),
    (req, res, next) => controller.register(req, res, next)
  );

  /**
   * Token Refresh
   */
  router.post('/refresh', (req, res, next) => controller.refreshToken(req, res, next));

  /**
   * Session Revocation (Logout)
   */
  router.post('/logout', (req, res, next) => controller.logout(req, res, next));

  /**
   * Current Authenticated User Identity
   */
  router.get('/me', (req, res, next) => controller.getProfile(req, res, next));

  return router;
}

/**
 * Admin-only authentication routes, mounted separately from general user auth.
 */
export function createAdminAuthRouter(controller: IAuthController): Router {
  const router = Router();
  const adminLoginRateLimiter = createRateLimiter({ windowMs: FIFTEEN_MINUTES_MS, max: 10, prefix: 'admin-login' });

  router.post(
    '/login',
    adminLoginRateLimiter,
    honeypotTrap,
    (req, res, next) => controller.loginAdmin(req, res, next)
  );

  router.post('/refresh', (req, res, next) => controller.refreshToken(req, res, next));
  router.post('/logout', (req, res, next) => controller.logout(req, res, next));
  router.get('/me', authenticateAdmin(), (req, res, next) => controller.getProfile(req, res, next));
  router.post(
    '/change-password',
    authenticateAdmin(),
    validateBody(adminChangePasswordSchema, { messageMode: 'firstIssue' }),
    (req, res, next) => controller.changePassword(req, res, next)
  );

  return router;
}
