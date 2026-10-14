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
import { DomainError, AccountLockedError } from '../types/auth.types.js';
import { sendSuccess, sendError } from '../../../shared/utils/response.util.js';

export interface IAuthController {
  loginAdmin(req: Request, res: Response, next?: NextFunction): Promise<void>;
  register(req: Request, res: Response, next?: NextFunction): Promise<void>;
  login(req: Request, res: Response, next?: NextFunction): Promise<void>;
  refreshToken(req: Request, res: Response, next?: NextFunction): Promise<void>;
  logout(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getProfile(req: Request, res: Response, next?: NextFunction): Promise<void>;
}

export class AuthController implements IAuthController {
  constructor(public readonly authService: IAuthService) {}

  /**
   * Helper to set the standard 7-day HttpOnly refresh cookie
   */
  private setRefreshCookie(res: Response, token: string): void {
    const isProd = process.env.NODE_ENV === 'production';
    res.cookie('hired_refresh', token, {
      httpOnly: true,
      secure: isProd,
      sameSite: 'strict',
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
    });
  }

  /**
   * Helper to clear the refresh cookie
   */
  private clearRefreshCookie(res: Response): void {
    res.clearCookie('hired_refresh', {
      httpOnly: true,
      sameSite: 'strict',
      path: '/api/v1/auth',
    });
  }

  /**
   * US-001: Admin Secure Login Handler
   * POST /api/v1/auth/admin/login
   */
  public async loginAdmin(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const clientIp = req.ip || req.socket.remoteAddress;
      const userAgent = req.get('user-agent');

      const result = await this.authService.loginAdmin(req.body, clientIp, userAgent);

      this.setRefreshCookie(res, result.refreshToken);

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
      if (error instanceof AccountLockedError) {
        res.setHeader('Retry-After', error.retryAfterSeconds.toString());
        sendError(res, error.code, error.message, error.statusCode);
        return;
      }

      if (error instanceof DomainError) {
        sendError(res, error.code, error.message, error.statusCode);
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

      this.setRefreshCookie(res, tokens.refreshToken);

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
      const rawToken = req.cookies?.hired_refresh || req.body?.refreshToken;
      if (!rawToken) {
        sendError(res, 'REFRESH_TOKEN_REQUIRED', 'Refresh token cookie or payload is required.', 401);
        return;
      }

      const tokens = await this.authService.refreshToken(rawToken);
      this.setRefreshCookie(res, tokens.refreshToken);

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
      const rawToken = req.cookies?.hired_refresh || req.body?.refreshToken;
      if (rawToken) {
        await this.authService.logout(rawToken);
      }
      this.clearRefreshCookie(res);

      sendSuccess(res, null, 'Session invalidated successfully.', 200);
    } catch (error) {
      if (next) next(error);
      else sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error', 500);
    }
  }

  public async getProfile(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.id || req.params.id;
      if (!userId) {
        sendError(res, 'UNAUTHORIZED', 'Unauthorized access.', 401);
        return;
      }
      const user = await this.authService.getProfile(userId);
      sendSuccess(res, { user: user.toJSON() }, 'Profile retrieved successfully.', 200);
    } catch (error) {
      if (next) next(error);
      else sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error', 500);
    }
  }
}
