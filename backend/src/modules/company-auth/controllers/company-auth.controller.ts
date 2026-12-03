import { Request, Response, NextFunction } from 'express';
import { env } from '@config/env.config';
import { UnauthorizedError } from '@shared/errors/app.error';
import { sendSuccess } from '@shared/utils/response.util';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { COMPANY_AUTH_ERRORS, COMPANY_AUTH_MESSAGES } from '../constants/company-auth.constants';
import {
  ICompanyAuthController,
  ICompanyAuthService,
  ICompanyPasskeyService,
} from '../types/company-auth.types';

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
      // keep default policy on invalid origin
    }
  }

  if (isCrossSite) return { sameSite: 'none', secure: true };
  return { sameSite: 'strict', secure: env.NODE_ENV === 'production' || isHttps };
}

const getRefreshCookieOptions = (req?: Request) => ({
  httpOnly: true,
  ...getCompanyRefreshCookieSecurity(req),
  path: '/api/v1/company/auth',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

export class CompanyAuthController implements ICompanyAuthController {
  constructor(
    private readonly authService: ICompanyAuthService,
    private readonly passkeyService: ICompanyPasskeyService
  ) {}

  private getCompanyId(req: Request, res: Response): string {
    return res.locals.companyId || (req as any).company?.companyId || (req as any).companySetup?.companyId;
  }

  public async changePassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await this.authService.changePassword(res.locals.companyId, req.body);
      res.clearCookie(REFRESH_COOKIE_NAME, { httpOnly: true, path: '/api/v1/company/auth' });
      sendSuccess(res, null, COMPANY_AUTH_MESSAGES.PASSWORD_CHANGED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.authService.loginWithPassword(req.body, req.ip, req.headers['user-agent']);
      if (result.requiresPasswordChange) {
        sendSuccess(res, result, COMPANY_AUTH_MESSAGES.FIRST_TIME_LOGIN_SUCCESS, HTTP_STATUS.OK);
        return;
      }

      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions(req));
      const data = {
        mustChangePassword: false,
        accessToken: result.accessToken,
        id: result.company.id,
        companyName: result.company.companyName,
        contactEmail: result.company.contactEmail,
      };
      sendSuccess(res, data, COMPANY_AUTH_MESSAGES.LOGIN_SUCCESS, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async setupPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const companyId = this.getCompanyId(req, res);
      const result = await this.authService.setupInitialPassword(companyId, req.body, req.ip, req.headers['user-agent']);
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions(req));
      const data = {
        requiresPasswordChange: false,
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        suggestPasskeyRegistration: true,
        company: result.company,
      };
      sendSuccess(res, data, COMPANY_AUTH_MESSAGES.PERMANENT_PASSWORD_ESTABLISHED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const oldRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
      if (!oldRefreshToken) {
        throw new UnauthorizedError(COMPANY_AUTH_ERRORS.REFRESH_TOKEN_REQUIRED);
      }

      const { accessToken, newRefreshToken } = await this.authService.refreshToken(
        oldRefreshToken,
        req.ip,
        req.headers['user-agent']
      );
      res.cookie(REFRESH_COOKIE_NAME, newRefreshToken, getRefreshCookieOptions(req));
      sendSuccess(res, { accessToken, expiresIn: 900 }, COMPANY_AUTH_MESSAGES.TOKEN_REFRESHED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const refreshToken = req.cookies?.[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
      await this.authService.logout(refreshToken);
      res.clearCookie(REFRESH_COOKIE_NAME, { ...getRefreshCookieOptions(req), maxAge: undefined });
      sendSuccess(res, null, COMPANY_AUTH_MESSAGES.LOGGED_OUT, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async getProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const profile = await this.authService.getProfile(this.getCompanyId(req, res));
      sendSuccess(res, profile, COMPANY_AUTH_MESSAGES.PROFILE_RETRIEVED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async updateProfile(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const company = await this.authService.updateProfile(res.locals.companyId, req.body);
      sendSuccess(res, { company }, COMPANY_AUTH_MESSAGES.PROFILE_UPDATED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async getPasskeyRegisterOptions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const options = await this.passkeyService.generateRegistrationOptions(this.getCompanyId(req, res));
      sendSuccess(res, options, COMPANY_AUTH_MESSAGES.PASSKEY_REG_OPTIONS_GENERATED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async verifyPasskeyRegistration(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const passkey = await this.passkeyService.verifyRegistration(
        this.getCompanyId(req, res),
        req.body.response,
        req.body.deviceName
      );
      sendSuccess(res, passkey, COMPANY_AUTH_MESSAGES.PASSKEY_REGISTERED, HTTP_STATUS.CREATED);
    } catch (error) {
      next(error);
    }
  }

  public async getPasskeyLoginOptions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const options = await this.passkeyService.generateLoginOptions(req.body.email);
      sendSuccess(res, options, COMPANY_AUTH_MESSAGES.PASSKEY_AUTH_OPTIONS_GENERATED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async verifyPasskeyLogin(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.passkeyService.verifyLogin(
        req.body.email,
        req.body.response,
        req.body.clientTimestamp,
        req.ip,
        req.headers['user-agent']
      );
      res.cookie(REFRESH_COOKIE_NAME, result.refreshToken, getRefreshCookieOptions(req));
      const data = {
        requiresPasswordChange: false,
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        company: result.company,
      };
      sendSuccess(res, data, COMPANY_AUTH_MESSAGES.PASSKEY_LOGIN_SUCCESS, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async listPasskeys(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const passkeys = await this.passkeyService.listPasskeys(this.getCompanyId(req, res));
      sendSuccess(res, passkeys, COMPANY_AUTH_MESSAGES.PASSKEYS_RETRIEVED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async revokePasskey(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      await this.passkeyService.revokePasskey(this.getCompanyId(req, res), req.params.id);
      sendSuccess(res, null, COMPANY_AUTH_MESSAGES.PASSKEY_REVOKED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.authService.requestPasswordReset(req.body, req.ip, req.headers['user-agent']);
      sendSuccess(res, null, result.message, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async verifyResetToken(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.authService.verifyResetToken(req.body.token);
      if (!result.valid) {
        sendSuccess(res, { valid: false }, result.message || COMPANY_AUTH_ERRORS.RESET_TOKEN_INVALID, HTTP_STATUS.OK);
        return;
      }
      sendSuccess(res, result, COMPANY_AUTH_MESSAGES.RESET_TOKEN_VERIFIED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  public async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.authService.resetPassword(req.body, req.ip, req.headers['user-agent']);
      res.clearCookie(REFRESH_COOKIE_NAME, { httpOnly: true, path: '/api/v1/company/auth' });
      sendSuccess(res, null, result.message, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }
}
