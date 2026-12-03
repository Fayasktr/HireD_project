import { env } from '@config/env.config';
import { Request, Response, NextFunction } from 'express';
import { sendError, sendSuccess } from '@shared/utils/response.util';
import { IAuthService } from '../services/auth.service';
import { AccountSuspendedError, DomainError, UnauthorizedError, UserRole } from '../types/auth.types';
import { ERROR_CODES } from '@shared/constants/error-codes';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { AUTH_ERRORS, AUTH_MESSAGES } from '../constants/auth.constants';

export interface IAuthController {
  loginAdmin(req: Request, res: Response, next?: NextFunction): Promise<void>;
  register(req: Request, res: Response, next?: NextFunction): Promise<void>;
  login(req: Request, res: Response, next?: NextFunction): Promise<void>;
  refreshToken(req: Request, res: Response, next?: NextFunction): Promise<void>;
  logout(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getProfile(req: Request, res: Response, next?: NextFunction): Promise<void>;
  forgotPassword(req: Request, res: Response, next?: NextFunction): Promise<void>;
  setPassword(req: Request, res: Response, next?: NextFunction): Promise<void>;
  changePassword(req: Request, res: Response, next: NextFunction): Promise<void>;
}

export class AuthController implements IAuthController {
  constructor(public readonly authService: IAuthService) {}

  private getRefreshCookieName(path: string): 'staff_refresh' | 'hired_refresh' {
    return path === '/api/v1/staff/auth' ? 'staff_refresh' : 'hired_refresh';
  }

  private isAdminAuthRequest(req: Request): boolean {
    return req.baseUrl === '/api/v1/staff/auth';
  }

  private isSameSiteOrigin(originUrl: URL, req: Request, isHttps: boolean): boolean {
    const originHost = originUrl.hostname.toLowerCase();
    const requestHost = req.hostname.toLowerCase();
    if (originHost === requestHost) return true;

    const originIsHttps = originUrl.protocol === 'https:';
    if (originIsHttps !== isHttps) return false;

    // treat shared registrable subdomains (e.g. admin.example.com and api.example.com) as same-site
    const isIpOrLocal = (h: string) => h === 'localhost' || /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(':');
    if (isIpOrLocal(originHost) || isIpOrLocal(requestHost)) return false;

    const originParts = originHost.split('.');
    const requestParts = requestHost.split('.');
    if (originParts.length < 2 || requestParts.length < 2) return false;

    return originParts.slice(-2).join('.') === requestParts.slice(-2).join('.');
  }

  private getAdminRefreshCookieSecurity(req?: Request): { sameSite: 'strict' | 'none'; secure: boolean } {
    if (!req) return { sameSite: 'strict', secure: process.env.NODE_ENV === 'production' };

    const forwardedProtocol = req.get('x-forwarded-proto')?.split(',')[0]?.trim();
    const isHttps = req.secure || forwardedProtocol === 'https';
    const origin = req.get('origin');
    let isCrossSite = false;

    if (origin) {
      try {
        isCrossSite = !this.isSameSiteOrigin(new URL(origin), req, isHttps);
      } catch {
        // ignore invalid origin header
      }
    }

    if (isCrossSite) {
      return { sameSite: 'none', secure: true };
    }

    return {
      sameSite: 'strict',
      secure: process.env.NODE_ENV === 'production' || isHttps,
    };
  }

  // set 7-day HttpOnly refresh cookie
  private setRefreshCookie(
    res: Response,
    token: string,
    path = '/api/v1/auth',
    cookieName = this.getRefreshCookieName(path),
    req?: Request
  ): void {
    const cookieSecurity = path === '/api/v1/staff/auth'
      ? this.getAdminRefreshCookieSecurity(req)
      : { sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production' };
    res.cookie(cookieName, token, {
      httpOnly: true,
      ...cookieSecurity,
      path,
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });
  }

  // clear refresh cookie
  private clearRefreshCookie(
    res: Response,
    path = '/api/v1/auth',
    cookieName = this.getRefreshCookieName(path),
    req?: Request
  ): void {
    const cookieSecurity = path === '/api/v1/staff/auth'
      ? this.getAdminRefreshCookieSecurity(req)
      : { sameSite: 'strict' as const, secure: process.env.NODE_ENV === 'production' };
    res.clearCookie(cookieName, { httpOnly: true, ...cookieSecurity, path });
  }

  // admin login handler
  public async loginAdmin(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const clientIp = req.ip || req.socket.remoteAddress;
      const userAgent = req.get('user-agent');
      const result = await this.authService.loginAdmin(req.body, clientIp, userAgent);

      this.setRefreshCookie(res, result.refreshToken, '/api/v1/staff/auth', 'staff_refresh', req);
      sendSuccess(
        res,
        { accessToken: result.accessToken, expiresIn: result.expiresIn, user: result.user },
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
      if (next) next(error);
      else sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal Server Error', 500);
    }
  }

  public async register(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const user = await this.authService.register(req.body);
      sendSuccess(res, { user: user.toJSON() }, AUTH_MESSAGES.USER_REGISTERED, HTTP_STATUS.CREATED);
    } catch (error) {
      if (next) next(error);
      else sendError(res, ERROR_CODES.BAD_REQUEST, (error as Error).message, HTTP_STATUS.BAD_REQUEST);
    }
  }

  public async login(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const clientIp = req.ip || req.socket.remoteAddress;
      const userAgent = req.get('user-agent');
      const { user, tokens } = await this.authService.login(req.body, clientIp, userAgent);

      this.setRefreshCookie(res, tokens.refreshToken, req.baseUrl);
      sendSuccess(res, { accessToken: tokens.accessToken, user: user.toJSON() }, AUTH_MESSAGES.AUTHENTICATED, HTTP_STATUS.OK);
    } catch (error) {
      if (error instanceof DomainError) {
        sendError(res, error.code, error.message, error.statusCode);
        return;
      }
      if (next) next(error);
      else sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, AUTH_ERRORS.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  }

  public async refreshToken(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const cookieName = this.getRefreshCookieName(req.baseUrl);
      const isAdminAuth = this.isAdminAuthRequest(req);
      const rawToken = req.cookies?.[cookieName] || (!isAdminAuth ? req.body?.refreshToken : undefined);
      if (!rawToken) {
        const message = isAdminAuth
          ? AUTH_ERRORS.REFRESH_TOKEN_COOKIE_REQUIRED
          : AUTH_ERRORS.REFRESH_TOKEN_PAYLOAD_REQUIRED;
        sendError(res, ERROR_CODES.REFRESH_TOKEN_REQUIRED, message, HTTP_STATUS.UNAUTHORIZED);
        return;
      }

      const clientIp = req.ip || req.socket.remoteAddress;
      const userAgent = req.get('user-agent');
      const tokens = await this.authService.refreshToken(rawToken, clientIp, userAgent);
      this.setRefreshCookie(res, tokens.refreshToken, req.baseUrl, cookieName, req);
      sendSuccess(
        res,
        {
          accessToken: tokens.accessToken,
          ...(tokens.expiresIn !== undefined ? { expiresIn: tokens.expiresIn } : {}),
          ...(tokens.user ? { user: tokens.user } : {}),
        },
        AUTH_MESSAGES.TOKEN_REFRESHED,
        HTTP_STATUS.OK
      );
    } catch (error) {
      if (error instanceof DomainError) {
        sendError(res, error.code, error.message, error.statusCode);
        return;
      }
      if (next) next(error);
      else sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, AUTH_ERRORS.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  }

  public async logout(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const cookieName = this.getRefreshCookieName(req.baseUrl);
      const rawToken = req.cookies?.[cookieName] || (!this.isAdminAuthRequest(req) ? req.body?.refreshToken : undefined);
      if (rawToken) {
        await this.authService.logout(rawToken);
      }
      this.clearRefreshCookie(res, req.baseUrl, cookieName, req);
      sendSuccess(res, null, AUTH_MESSAGES.SESSION_INVALIDATED, HTTP_STATUS.OK);
    } catch (error) {
      if (next) next(error);
      else sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, AUTH_ERRORS.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  }

  public async getProfile(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const userId = (req as any).user?.id || (req as any).user?.sub || req.params.id;
      if (!userId) {
        sendError(res, ERROR_CODES.UNAUTHORIZED, AUTH_ERRORS.UNAUTHORIZED_ACCESS, HTTP_STATUS.UNAUTHORIZED);
        return;
      }
      const user = await this.authService.getProfile(userId);
      const userJson = user.toJSON();
      sendSuccess(
        res,
        {
          user: {
            ...userJson,
            isSuperAdmin: user.role === UserRole.SUPER_ADMIN,
            ...(user.role === UserRole.OPERATIONS_EXECUTIVE
              ? { canCreateBackdatedTrips: env.OPS_BACKDATED_TRIP_CREATOR_IDS.includes(user.id) }
              : {}),
            ...(user.role === UserRole.LEAD_HEAD ? { leadHeadApprovals: env.LEAD_HEAD_APPROVALS } : {}),
          },
          name: userJson.name,
        },
        AUTH_MESSAGES.PROFILE_RETRIEVED,
        HTTP_STATUS.OK
      );
    } catch (error) {
      if (next) next(error);
      else sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, AUTH_ERRORS.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  }

  public async forgotPassword(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      await this.authService.forgotPassword(req.body);
      sendSuccess(res, { message: AUTH_MESSAGES.FORGOT_PASSWORD_SENT }, AUTH_MESSAGES.FORGOT_PASSWORD_SENT, HTTP_STATUS.OK);
    } catch (error) {
      if (next) next(error);
      else sendError(res, ERROR_CODES.BAD_REQUEST, (error as Error).message, HTTP_STATUS.BAD_REQUEST);
    }
  }

  public async setPassword(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      await this.authService.setPassword(req.body);
      sendSuccess(res, { message: AUTH_MESSAGES.PASSWORD_SET }, AUTH_MESSAGES.PASSWORD_SET, HTTP_STATUS.OK);
    } catch (error) {
      if (next) next(error);
      else sendError(res, ERROR_CODES.BAD_REQUEST, (error as Error).message, HTTP_STATUS.BAD_REQUEST);
    }
  }

  public async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const userId: unknown = res.locals.user?.sub;
      if (typeof userId !== 'string' || !userId) throw new UnauthorizedError();

      await this.authService.changePassword(userId, req.body);
      sendSuccess(res, null, 'Password changed successfully.');
    } catch (error) {
      if (error instanceof DomainError) {
        sendError(res, error.code, error.message, error.statusCode);
        return;
      }
      next(error);
    }
  }
}
