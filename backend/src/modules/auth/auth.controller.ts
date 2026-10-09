/**
 * ==============================================================================
 * Auth Controller: HTTP Presentation Layer (C in MVCS)
 * Strictly delegates to IAuthService (Dependency Inversion)
 * Translates domain results/errors to HTTP status codes and secure cookies
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { IAuthService } from './auth.service.js';
import { DomainError, AccountLockedError } from './auth.types.js';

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

      res.status(200).json({
        status: 'success',
        data: {
          accessToken: result.accessToken,
          expiresIn: result.expiresIn,
          user: result.user,
        },
      });
    } catch (error) {
      if (error instanceof AccountLockedError) {
        res.setHeader('Retry-After', error.retryAfterSeconds.toString());
        res.status(error.statusCode).json({
          status: 'error',
          code: error.code,
          message: error.message,
        });
        return;
      }

      if (error instanceof DomainError) {
        res.status(error.statusCode).json({
          status: 'error',
          code: error.code,
          message: error.message,
        });
        return;
      }

      if (next) {
        next(error);
      } else {
        res.status(500).json({ status: 'error', message: 'Internal Server Error' });
      }
    }
  }

  public async register(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const user = await this.authService.register(req.body);
      res.status(201).json({
        status: 'success',
        data: { user: user.toJSON() },
      });
    } catch (error) {
      if (next) next(error);
      else res.status(400).json({ status: 'error', message: (error as Error).message });
    }
  }

  public async login(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const clientIp = req.ip || req.socket.remoteAddress;
      const userAgent = req.get('user-agent');
      const { user, tokens } = await this.authService.login(req.body, clientIp, userAgent);

      this.setRefreshCookie(res, tokens.refreshToken);

      res.status(200).json({
        status: 'success',
        data: {
          accessToken: tokens.accessToken,
          user: user.toJSON(),
        },
      });
    } catch (error) {
      if (error instanceof DomainError) {
        res.status(error.statusCode).json({
          status: 'error',
          code: error.code,
          message: error.message,
        });
        return;
      }
      if (next) next(error);
      else res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
  }

  public async refreshToken(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const rawToken = req.cookies?.hired_refresh || req.body?.refreshToken;
      if (!rawToken) {
        res.status(401).json({
          status: 'error',
          code: 'REFRESH_TOKEN_REQUIRED',
          message: 'Refresh token cookie or payload is required.',
        });
        return;
      }

      const tokens = await this.authService.refreshToken(rawToken);
      this.setRefreshCookie(res, tokens.refreshToken);

      res.status(200).json({
        status: 'success',
        data: {
          accessToken: tokens.accessToken,
        },
      });
    } catch (error) {
      if (error instanceof DomainError) {
        res.status(error.statusCode).json({
          status: 'error',
          code: error.code,
          message: error.message,
        });
        return;
      }
      if (next) next(error);
      else res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
  }

  public async logout(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const rawToken = req.cookies?.hired_refresh || req.body?.refreshToken;
      if (rawToken) {
        await this.authService.logout(rawToken);
      }
      this.clearRefreshCookie(res);

      res.status(200).json({
        status: 'success',
        message: 'Session invalidated successfully.',
      });
    } catch (error) {
      if (next) next(error);
      else res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
  }

  public async getProfile(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.id || req.params.id;
      if (!userId) {
        res.status(401).json({ status: 'error', code: 'UNAUTHORIZED', message: 'Unauthorized' });
        return;
      }
      const user = await this.authService.getProfile(userId);
      res.status(200).json({
        status: 'success',
        data: { user: user.toJSON() },
      });
    } catch (error) {
      if (next) next(error);
      else res.status(500).json({ status: 'error', message: 'Internal server error' });
    }
  }
}
