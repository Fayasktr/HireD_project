/**
 * ==============================================================================
 * Company Auth Controller
 * File: company-auth.controller.ts
 * HTTP Transport layer for B2B authentication, passkeys, and session management.
 * Enforces standardized response envelopes and HttpOnly cookie management.
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { env } from '../../../config/env.config.js';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import {
  ICompanyAuthController,
  ICompanyAuthService,
  ICompanyPasskeyService,
} from '../types/company-auth.types.js';

const REFRESH_COOKIE_NAME = 'hired_company_refresh';

function getCompanyRefreshCookieSecurity(req?: Request): { sameSite: 'strict' | 'none'; secure: boolean } {
  if (!req) return { sameSite: 'strict', secure: env.NODE_ENV === 'production' };

  const forwardedProtocol = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const isHttps = req.secure || forwardedProtocol === 'https';
  const origin = req.get('origin');
  let isCrossSite = false;

  if (origin) {
    try {
      isCrossSite = new URL(origin).hostname !== req.hostname;
    } catch {
      // Invalid origin, keep default policy
    }
  }

  if (isCrossSite) {
    return { sameSite: 'none', secure: true };
  }

  return {
    sameSite: 'strict',
    secure: env.NODE_ENV === 'production' || isHttps,
  };
}

const getRefreshCookieOptions = (req?: Request) => ({
  httpOnly: true,
  ...getCompanyRefreshCookieSecurity(req),
  path: '/api/v1/company/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
});

export class CompanyAuthController implements ICompanyAuthController {
  constructor(
    private readonly authService: ICompanyAuthService,
    private readonly passkeyService: ICompanyPasskeyService
  ) {}

  public async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await this.authService.changePassword(res.locals.companyId, req.body);
      res.clearCookie(REFRESH_COOKIE_NAME, { httpOnly: true, path: '/api/v1/company/auth' });
      sendSuccess(res, null, 'Password changed successfully. Please log in again.', 200);
    } catch (error) { next(error); }
  }

  /**
   * POST /api/v1/company/auth/login
   */
  public async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.authService.loginWithPassword(
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      if (result.requiresPasswordChange) {
        sendSuccess(
          res,
          result,
          'First-time login successful. Initial password setup required.',
          200
        );
        return;
      }

      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions(req));

      sendSuccess(
        res,
        {
          mustChangePassword: false,
          accessToken: result.accessToken,
          id: result.company.id,
          companyName: result.company.companyName,
          contactEmail: result.company.contactEmail,
        },
        'Company login successful.',
        200
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/company/auth/setup-password
   */
  public async setupPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const companyId = res.locals.companyId || (req as any).companySetup?.companyId;
      const result = await this.authService.setupInitialPassword(
        companyId,
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions(req));

      sendSuccess(
        res,
        {
          requiresPasswordChange: false,
          accessToken: result.accessToken,
          expiresIn: result.expiresIn,
          suggestPasskeyRegistration: true,
          company: result.company,
        },
        'Permanent password established. Account activated successfully.',
        200
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/company/auth/refresh
   */
  public async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const oldRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
      if (!oldRefreshToken) {
        throw new UnauthorizedError('Refresh token cookie or body parameter is required');
      }

      const { accessToken, newRefreshToken } = await this.authService.refreshToken(
        oldRefreshToken,
        req.ip,
        req.headers['user-agent']
      );

      res.cookie(REFRESH_COOKIE_NAME, newRefreshToken, getRefreshCookieOptions(req));

      sendSuccess(
        res,
        {
          accessToken,
          expiresIn: 900,
        },
        'Token pair refreshed successfully.',
        200
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/company/auth/logout
   */
  public async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
      await this.authService.logout(refreshToken);

      res.clearCookie(REFRESH_COOKIE_NAME, {
        ...getRefreshCookieOptions(req),
        maxAge: undefined,
      });

      sendSuccess(res, null, 'Logged out successfully.', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/company/auth/me
   */
  public async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const companyId = res.locals.companyId || (req as any).company?.companyId;
      const profile = await this.authService.getProfile(companyId);

      sendSuccess(res, profile, 'Company profile retrieved successfully.', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/company/auth/passkeys/register-options
   */
  public async getPasskeyRegisterOptions(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const companyId = res.locals.companyId || (req as any).company?.companyId;
      const options = await this.passkeyService.generateRegistrationOptions(companyId);

      sendSuccess(res, options, 'Passkey registration options generated.', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/company/auth/passkeys/verify-register
   */
  public async verifyPasskeyRegistration(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const companyId = res.locals.companyId || (req as any).company?.companyId;
      const passkey = await this.passkeyService.verifyRegistration(
        companyId,
        req.body.response,
        req.body.deviceName
      );

      sendSuccess(res, passkey, 'Passkey registered successfully.', 201);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/company/auth/passkeys/login-options
   */
  public async getPasskeyLoginOptions(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const options = await this.passkeyService.generateLoginOptions(req.body.email);

      sendSuccess(res, options, 'Passkey authentication options generated.', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/company/auth/passkeys/verify-login
   */
  public async verifyPasskeyLogin(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const result = await this.passkeyService.verifyLogin(
        req.body.email,
        req.body.response,
        req.body.clientTimestamp,
        req.ip,
        req.headers['user-agent']
      );

      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions(req));

      sendSuccess(
        res,
        {
          requiresPasswordChange: false,
          accessToken: result.accessToken,
          expiresIn: result.expiresIn,
          company: result.company,
        },
        'Passkey login successful.',
        200
      );
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/company/auth/passkeys
   */
  public async listPasskeys(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const companyId = res.locals.companyId || (req as any).company?.companyId;
      const passkeys = await this.passkeyService.listPasskeys(companyId);

      sendSuccess(res, passkeys, 'Registered passkeys retrieved successfully.', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/v1/company/auth/passkeys/:id
   */
  public async revokePasskey(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const companyId = res.locals.companyId || (req as any).company?.companyId;
      await this.passkeyService.revokePasskey(companyId, req.params.id);

      sendSuccess(res, null, 'Passkey revoked successfully.', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/company/auth/forgot-password
   */
  public async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.authService.requestPasswordReset(
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      sendSuccess(res, null, result.message, 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/company/auth/verify-reset-token
   */
  public async verifyResetToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.authService.verifyResetToken(req.body.token);

      if (!result.valid) {
        sendSuccess(res, { valid: false }, result.message || 'Invalid or expired password reset link.', 200);
        return;
      }

      sendSuccess(res, result, 'Reset token verified successfully.', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/company/auth/reset-password
   */
  public async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.authService.resetPassword(
        req.body,
        req.ip,
        req.headers['user-agent']
      );

      res.clearCookie(REFRESH_COOKIE_NAME, {
        httpOnly: true,
        path: '/api/v1/company/auth',
      });

      sendSuccess(res, null, result.message, 200);
    } catch (error) {
      next(error);
    }
  }
}
