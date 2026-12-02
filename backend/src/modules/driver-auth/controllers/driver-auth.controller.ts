import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { driverLoginSchema, driverLogoutSchema, refreshDriverTokenSchema, registerDeviceTokenSchema, registerDriverSchema, resetDriverPasswordSchema, sendOtpSchema, verifyDriverPasswordResetOtpSchema, verifyOtpSchema } from '../validations/driver-auth.validation.js';
import { IDriverAuthService } from '../services/driver-auth.service.js';
export class DriverAuthController {
  constructor(private readonly service: IDriverAuthService) {}
  async sendOtp(req: Request, res: Response): Promise<void> {
    // Validate the phone before asking Twilio to send an OTP.
    const { phone } = sendOtpSchema.parse(req.body);
    await this.service.sendOtp(phone);
    sendSuccess(res, undefined, 'OTP sent');
  }
  async verify(req: Request, res: Response): Promise<void> {
    const dto = verifyOtpSchema.parse(req.body);
    await this.service.verifyOtp(dto);
    sendSuccess(res, { verified: true }, 'OTP verified');
  }
  async sendPasswordResetOtp(req: Request, res: Response): Promise<void> {
    const { phone } = sendOtpSchema.parse(req.body);
    await this.service.sendPasswordResetOtp(phone);
    sendSuccess(res, undefined, 'If this phone number is registered, an OTP has been sent');
  }
  async verifyPasswordResetOtp(req: Request, res: Response): Promise<void> {
    const dto = verifyDriverPasswordResetOtpSchema.parse(req.body);
    sendSuccess(res, await this.service.verifyPasswordResetOtp(dto), 'Password reset OTP verified');
  }
  async resetPassword(req: Request, res: Response): Promise<void> {
    const dto = resetDriverPasswordSchema.parse(req.body);
    await this.service.resetPassword(dto);
    sendSuccess(res, undefined, 'Password reset successfully. Please log in.');
  }
  async register(req: Request, res: Response): Promise<void> {
    // Validate the request before calling the business layer.
    const dto = registerDriverSchema.parse(req.body);
    sendSuccess(res, await this.service.register(dto), 'Driver registration submitted', 201);
  }
  async login(req: Request, res: Response): Promise<void> {
    const dto = driverLoginSchema.parse(req.body);
    sendSuccess(res, await this.service.login(dto, req.ip, req.get('user-agent')?.slice(0, 512)), 'Driver login successful');
  }
  async refresh(req: Request, res: Response): Promise<void> {
    const dto = refreshDriverTokenSchema.parse(req.body);
    sendSuccess(res, await this.service.refresh(dto, req.ip, req.get('user-agent')?.slice(0, 512)), 'Driver session refreshed');
  }
  async logout(req: Request, res: Response): Promise<void> {
    const dto = driverLogoutSchema.parse(req.body);
    await this.service.logout(dto);
    sendSuccess(res, undefined, 'Driver logged out');
  }
  async registerDeviceToken(req: Request, res: Response): Promise<void> {
    const dto = registerDeviceTokenSchema.parse(req.body);
    await this.service.registerDeviceToken(res.locals.driverId, dto);
    sendSuccess(res, { registered: true }, 'Device token registered');
  }
  async getMe(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getProfile(res.locals.driverId), 'Driver profile retrieved');
  }
}
