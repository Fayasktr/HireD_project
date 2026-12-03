import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util';
import { driverLoginSchema, driverLogoutSchema, refreshDriverTokenSchema, registerDeviceTokenSchema, registerDriverSchema, resetDriverPasswordSchema, sendOtpSchema, verifyDriverPasswordResetOtpSchema, verifyOtpSchema } from '../validations/driver-auth.validation';
import { IDriverAuthService } from '../services/driver-auth.service';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { DRIVER_AUTH_MESSAGES } from '../constants/driver-auth.constants';
export class DriverAuthController {
  constructor(private readonly service: IDriverAuthService) {}
  async sendOtp(req: Request, res: Response): Promise<void> {
    // Validate the phone before asking Twilio to send an OTP.
    const { phone } = sendOtpSchema.parse(req.body);
    await this.service.sendOtp(phone);
    sendSuccess(res, undefined, DRIVER_AUTH_MESSAGES.OTP_SENT);
  }
  async verify(req: Request, res: Response): Promise<void> {
    const dto = verifyOtpSchema.parse(req.body);
    await this.service.verifyOtp(dto);
    sendSuccess(res, { verified: true }, DRIVER_AUTH_MESSAGES.OTP_VERIFIED);
  }
  async sendPasswordResetOtp(req: Request, res: Response): Promise<void> {
    const { phone } = sendOtpSchema.parse(req.body);
    await this.service.sendPasswordResetOtp(phone);
    sendSuccess(res, undefined, DRIVER_AUTH_MESSAGES.FORGOT_PASSWORD_OTP_SENT);
  }
  async verifyPasswordResetOtp(req: Request, res: Response): Promise<void> {
    const dto = verifyDriverPasswordResetOtpSchema.parse(req.body);
    sendSuccess(res, await this.service.verifyPasswordResetOtp(dto), DRIVER_AUTH_MESSAGES.PASSWORD_RESET_OTP_VERIFIED);
  }
  async resetPassword(req: Request, res: Response): Promise<void> {
    const dto = resetDriverPasswordSchema.parse(req.body);
    await this.service.resetPassword(dto);
    sendSuccess(res, undefined, DRIVER_AUTH_MESSAGES.PASSWORD_RESET_SUCCESS);
  }
  async register(req: Request, res: Response): Promise<void> {
    // Validate the request before calling the business layer.
    const dto = registerDriverSchema.parse(req.body);
    sendSuccess(res, await this.service.register(dto), DRIVER_AUTH_MESSAGES.REGISTRATION_SUBMITTED, HTTP_STATUS.CREATED);
  }
  async login(req: Request, res: Response): Promise<void> {
    const dto = driverLoginSchema.parse(req.body);
    sendSuccess(res, await this.service.login(dto, req.ip, req.get('user-agent')?.slice(0, 512)), DRIVER_AUTH_MESSAGES.LOGIN_SUCCESS);
  }
  async refresh(req: Request, res: Response): Promise<void> {
    const dto = refreshDriverTokenSchema.parse(req.body);
    sendSuccess(res, await this.service.refresh(dto, req.ip, req.get('user-agent')?.slice(0, 512)), DRIVER_AUTH_MESSAGES.SESSION_REFRESHED);
  }
  async logout(req: Request, res: Response): Promise<void> {
    const dto = driverLogoutSchema.parse(req.body);
    await this.service.logout(dto);
    sendSuccess(res, undefined, DRIVER_AUTH_MESSAGES.LOGGED_OUT);
  }
  async registerDeviceToken(req: Request, res: Response): Promise<void> {
    const dto = registerDeviceTokenSchema.parse(req.body);
    await this.service.registerDeviceToken(res.locals.driverId, dto);
    sendSuccess(res, { registered: true }, DRIVER_AUTH_MESSAGES.DEVICE_TOKEN_REGISTERED);
  }
  async getMe(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getProfile(res.locals.driverId), DRIVER_AUTH_MESSAGES.PROFILE_RETRIEVED);
  }
}
