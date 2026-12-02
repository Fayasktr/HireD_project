/**
 * ==============================================================================
 * Company Auth Routes
 * File: company-auth.routes.ts
 * Express router mapping for B2B authentication, first-time activation, and WebAuthn passkeys.
 * ==============================================================================
 */

import { Router } from 'express';
import { createRateLimiter } from '../../../shared/middleware/rate-limit.middleware.js';
import {
  companyLoginSchema,
  changePasswordSchema,
  companySetupPasswordSchema,
  forgotPasswordSchema,
  passkeyIdParamSchema,
  passkeyLoginOptionsSchema,
  passkeyLoginVerifySchema,
  passkeyRegisterVerifySchema,
  resetPasswordSchema,
  updateCompanyProfileSchema,
  verifyResetTokenSchema,
} from '../validations/company-auth.validation.js';
import {
  createCompanyAuthMiddleware,
  createSetupTokenMiddleware,
  honeypotTrap,
  validateBody,
  validateParams,
} from '../middlewares/company-auth.middleware.js';
import { ICompanyAuthController } from '../types/company-auth.types.js';
import type { ICompanyTokenService } from '../types/company-auth.types.js';

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

export function createCompanyAuthRouter(
  controller: ICompanyAuthController,
  tokenService?: ICompanyTokenService
): Router {
  const router = Router();
  const requireCompanyAuth = createCompanyAuthMiddleware(tokenService);
  const requireSetupToken = createSetupTokenMiddleware(tokenService);
  const loginRateLimiter = createRateLimiter({ windowMs: FIFTEEN_MINUTES_MS, max: 10, prefix: 'company-login' });
  const forgotPasswordRateLimiter = createRateLimiter({ windowMs: FIFTEEN_MINUTES_MS, max: 5, prefix: 'company-forgot-pw' });
  const resetPasswordRateLimiter = createRateLimiter({ windowMs: FIFTEEN_MINUTES_MS, max: 10, prefix: 'company-reset-pw' });

  router.post('/change-password', requireCompanyAuth, validateBody(changePasswordSchema), (req, res, next) => controller.changePassword(req, res, next));

  // 1. Password Login
  router.post(
    '/login',
    loginRateLimiter,
    honeypotTrap,
    validateBody(companyLoginSchema),
    (req, res, next) => controller.login(req, res, next)
  );

  // 2. Initial Setup Password Activation (Requires Setup Token)
  router.post(
    '/setup-password',
    requireSetupToken,
    validateBody(companySetupPasswordSchema),
    (req, res, next) => controller.setupPassword(req, res, next)
  );

  // 3. Refresh Token Rotation
  router.post('/refresh', (req, res, next) => controller.refresh(req, res, next));

  // 4. Logout
  router.post('/logout', (req, res, next) => controller.logout(req, res, next));

  // 5. Authenticated Company Profile
  router.get('/me', requireCompanyAuth, (req, res, next) =>
    controller.getProfile(req, res, next)
  );

  // 6. WebAuthn: Passkey Registration Options
  router.post(
    '/passkeys/register-options',
    requireCompanyAuth,
    (req, res, next) => controller.getPasskeyRegisterOptions(req, res, next)
  );

  // 7. WebAuthn: Verify Passkey Registration
  router.post(
    '/passkeys/verify-register',
    requireCompanyAuth,
    validateBody(passkeyRegisterVerifySchema),
    (req, res, next) => controller.verifyPasskeyRegistration(req, res, next)
  );

  // 8. WebAuthn: Passkey Login Assertion Options
  router.post(
    '/passkeys/login-options',
    validateBody(passkeyLoginOptionsSchema),
    (req, res, next) => controller.getPasskeyLoginOptions(req, res, next)
  );

  // 9. WebAuthn: Verify Passkey Login Assertion
  router.post(
    '/passkeys/verify-login',
    validateBody(passkeyLoginVerifySchema),
    (req, res, next) => controller.verifyPasskeyLogin(req, res, next)
  );

  // 10. Passkey Device Management: List Registered Passkeys
  router.get('/passkeys', requireCompanyAuth, (req, res, next) =>
    controller.listPasskeys(req, res, next)
  );

  // 11. Passkey Device Management: Revoke a Passkey
  router.delete(
    '/passkeys/:id',
    requireCompanyAuth,
    validateParams(passkeyIdParamSchema),
    (req, res, next) => controller.revokePasskey(req, res, next)
  );

  // 12. Password Reset: Request Reset Link (Blind/Zero-Enumeration)
  router.post(
    '/forgot-password',
    forgotPasswordRateLimiter,
    honeypotTrap,
    validateBody(forgotPasswordSchema),
    (req, res, next) => controller.forgotPassword(req, res, next)
  );

  // 13. Password Reset: Verify Reset Token
  router.post(
    '/verify-reset-token',
    validateBody(verifyResetTokenSchema),
    (req, res, next) => controller.verifyResetToken(req, res, next)
  );

  // 14. Password Reset: Execute Password Reset
  router.post(
    '/reset-password',
    resetPasswordRateLimiter,
    validateBody(resetPasswordSchema),
    (req, res, next) => controller.resetPassword(req, res, next)
  );

  return router;
}

export function createCompanyProfileRouter(
  controller: ICompanyAuthController,
  tokenService?: ICompanyTokenService
): Router {
  const router = Router();
  const requireCompanyAuth = createCompanyAuthMiddleware(tokenService);

  router.patch(
    '/',
    requireCompanyAuth,
    validateBody(updateCompanyProfileSchema),
    (req, res, next) => controller.updateProfile(req, res, next)
  );

  return router;
}

