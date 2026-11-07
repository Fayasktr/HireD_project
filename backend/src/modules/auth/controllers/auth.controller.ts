/**
 * ==============================================================================
 * Auth Controller: HTTP Presentation Layer (C in MVCS)
 * File: auth.controller.ts (Standardized Full Dot Notation per agent.md)
 * Strictly delegates to IAuthService (Dependency Inversion)
 * Translates domain results to standardized API envelopes via response.util.ts
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { IAuthService } from '../services/auth.service.js';
import { AccountSuspendedError, DomainError } from '../types/auth.types.js';
import { sendSuccess, sendError } from '../../../shared/utils/response.util.js';

export interface IAuthController {
  loginAdmin(req: Request, res: Response, next?: NextFunction): Promise<void>;
  register(req: Request, res: Response, next?: NextFunction): Promise<void>;
  login(req: Request, res: Response, next?: NextFunction): Promise<void>;
  refreshToken(req: Request, res: Response, next?: NextFunction): Promise<void>;
  logout(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getProfile(req: Request, res: Response, next?: NextFunction): Promise<void>;
  forgotPassword(req: Request, res: Response, next?: NextFunction): Promise<void>;
  setPassword(req: Request, res: Response, next?: NextFunction): Promise<void>;
}

export class AuthController implements IAuthController {
  constructor(public readonly authService: IAuthService) {}

  private getRefreshCookieName(path: string): 'admin_refresh' | 'hired_refresh' {
    return path === '/api/v1/admin/auth' ? 'admin_refresh' : 'hired_refresh';
  }

  private isAdminAuthRequest(req: Request): boolean {
    return req.baseUrl === '/api/v1/admin/auth';
  }

  private getAdminRefreshCookieSecurity(req?: Request): { sameSite: 'strict' | 'none'; secure: boolean } {
    if (!req) return { sameSite: 'strict', secure: process.env.NODE_ENV === 'production' };

    const forwardedProtocol = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const isHttps = req.secure || forwardedProtocol === 'https';
    const origin = req.get('origin');
    let isCrossSite = false;

    if (origin) {
      try {
        // localhost vs 127.0.0.1 (and other host mismatches) count as cross-site.
        isCrossSite = new URL(origin).hostname !== req.hostname;
      } catch {
        // An invalid Origin is not trusted as a reason to relax the cookie policy.
      }
    }

    // Cross-site credentialed refresh XHRs only include the cookie with SameSite=None.
    // Require Secure as well; Chromium treats localhost / 127.0.0.1 as a secure context.
    if (isCrossSite) {
      return { sameSite: 'none', secure: true };
    }

    return {
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production' || isHttps,
    };
  }

  /**
   * Helper to set the standard 7-day HttpOnly refresh cookie
   */
  private setRefreshCookie(
    res: Response,
    token: string,
    path = '/api/v1/auth',
    cookieName = this.getRefreshCookieName(path),
    req?: Request
  ): void {
    const cookieSecurity = path === '/api/v1/admin/auth'
      ? this.getAdminRefreshCookieSecurity(req)
      : { sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production' };
    res.cookie(cookieName, token, {
      httpOnly: true,
      ...cookieSecurity,
      path,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    });
  }

  /**
   * Helper to clear the refresh cookie
   */
  private clearRefreshCookie(
    res: Response,
    path = '/api/v1/auth',
    cookieName = this.getRefreshCookieName(path),
    req?: Request
  ): void {
    const cookieSecurity = path === '/api/v1/admin/auth'
      ? this.getAdminRefreshCookieSecurity(req)
      : { sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production' };
    res.clearCookie(cookieName, {
      httpOnly: true,
      ...cookieSecurity,
      path,
    });
  }

  /**
   * US-001: Admin Secure Login Handler
   * POST /api/v1/admin/auth/login
   */
  public async loginAdmin(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const clientIp = req.ip || req.socket.remoteAddress;
      const userAgent = req.get('user-agent');

      const result = await this.authService.loginAdmin(req.body, clientIp, userAgent);

      this.setRefreshCookie(res, result.refreshToken, '/api/v1/admin/auth', 'admin_refresh', req);

      sendSuccess(
        res,
        {
          accessToken: result.accessToken,
          expiresIn: result.expiresIn,
          user: result.user,
        },
        'Admin authenticated successfully.',
        200
      );
    } catch (error) {
      if (error instanceof AccountSuspendedError) {
        sendError(res, error.code, error.message, error.statusCode);
        return;
      }

      if (error instanceof DomainError) {
        sendError(res, 'INVALID_CREDENTIALS', 'Invalid email or password.', 401);
        return;
      }

      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal Server Error', 500);
      }
    }
  }

  public async register(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const user = await this.authService.register(req.body);
      sendSuccess(res, { user: user.toJSON() }, 'User registered successfully.', 201);
    } catch (error) {
      if (next) next(error);
      else sendError(res, 'BAD_REQUEST', (error as Error).message, 400);
    }
  }

  public async login(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const clientIp = req.ip || req.socket.remoteAddress;
      const userAgent = req.get('user-agent');
      const { user, tokens } = await this.authService.login(req.body, clientIp, userAgent);

      this.setRefreshCookie(res, tokens.refreshToken, req.baseUrl);

      sendSuccess(
        res,
        {
          accessToken: tokens.accessToken,
          user: user.toJSON(),
        },
        'Authenticated successfully.',
        200
      );
    } catch (error) {
      if (error instanceof DomainError) {
        sendError(res, error.code, error.message, error.statusCode);
        return;
      }
      if (next) next(error);
      else sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error', 500);
    }
  }

  public async refreshToken(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const cookieName = this.getRefreshCookieName(req.baseUrl);
      const isAdminAuth = this.isAdminAuthRequest(req);
      const rawToken = req.cookies?.[cookieName] || (!isAdminAuth ? req.body?.refreshToken : undefined);
      if (!rawToken) {
        const message = isAdminAuth
          ? 'Refresh token cookie is required.'
          : 'Refresh token cookie or payload is required.';
        sendError(res, 'REFRESH_TOKEN_REQUIRED', message, 401);
        return;
      }

      const tokens = await this.authService.refreshToken(rawToken);
      this.setRefreshCookie(res, tokens.refreshToken, req.baseUrl, cookieName, req);

      sendSuccess(res, { accessToken: tokens.accessToken }, 'Token refreshed successfully.', 200);
    } catch (error) {
      if (error instanceof DomainError) {
        sendError(res, error.code, error.message, error.statusCode);
        return;
      }
      if (next) next(error);
      else sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error', 500);
    }
  }

  public async logout(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const cookieName = this.getRefreshCookieName(req.baseUrl);
      const rawToken = req.cookies?.[cookieName] ||
        (!this.isAdminAuthRequest(req) ? req.body?.refreshToken : undefined);
      if (rawToken) {
        await this.authService.logout(rawToken);
      }
      this.clearRefreshCookie(res, req.baseUrl, cookieName, req);

      sendSuccess(res, null, 'Session invalidated successfully.', 200);
    } catch (error) {
      if (next) next(error);
      else sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error', 500);
    }
  }

  public async getProfile(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.id || (req as any).user?.sub || req.params.id;
      if (!userId) {
        sendError(res, 'UNAUTHORIZED', 'Unauthorized access.', 401);
        return;
      }
      const user = await this.authService.getProfile(userId);
      const userJson = user.toJSON();
      sendSuccess(res, { user: userJson, name: userJson.name }, 'Profile retrieved successfully.', 200);
    } catch (error) {
      if (next) next(error);
      else sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error', 500);
    }
  }

  public async forgotPassword(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      await this.authService.forgotPassword(req.body);
      sendSuccess(
        res,
        {
          message: 'If an account is associated with this email, password reset instructions have been sent.',
        },
        'If an account is associated with this email, password reset instructions have been sent.',
        200
      );
    } catch (error) {
      if (next) next(error);
      else sendError(res, 'BAD_REQUEST', (error as Error).message, 400);
    }
  }

  public async setPassword(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      await this.authService.setPassword(req.body);
      sendSuccess(res, { message: 'Password set successfully. You can now sign in.' }, 'Password set successfully. You can now sign in.', 200);
    } catch (error) {
      if (next) next(error);
      else sendError(res, 'BAD_REQUEST', (error as Error).message, 400);
    }
  }
}
