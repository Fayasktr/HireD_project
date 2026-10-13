/**
 * ==============================================================================
 * Auth Routes: HTTP Route Definitions (V/Routes in MVCS)
 * File: auth.routes.ts (Standardized Full Dot Notation)
 * Mounts security middlewares (honeypot trap, Zod validation) and controller methods
 * ==============================================================================
 */

import { Router } from 'express';
import { IAuthController } from '../controllers/auth.controller.js';
import { honeypotTrap, validateBody } from '../middlewares/auth.middleware.js';
import { adminLoginSchema, loginSchema, registerSchema } from '../validations/auth.validation.js';

export function createAuthRouter(controller: IAuthController): Router {
  const router = Router();

  /**
   * US-001: Admin Secure Login
   * Pipeline: Honeypot Trap -> Zod Payload Validation -> Controller Handler
   */
  router.post(
    '/admin/login',
    honeypotTrap,
    validateBody(adminLoginSchema),
    (req, res, next) => controller.loginAdmin(req, res, next)
  );

  /**
   * General User Login
   */
  router.post(
    '/login',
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
