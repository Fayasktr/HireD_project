import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/response.util.js';
import { registerDriverSchema, sendOtpSchema, verifyOtpSchema } from './driver-auth.validation.js';
import { IDriverAuthService } from './driver-auth.service.js';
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
  async register(req: Request, res: Response): Promise<void> {
    // Validate the request before calling the business layer.
    const dto = registerDriverSchema.parse(req.body);
    sendSuccess(res, await this.service.register(dto), 'Driver registration submitted', 201);
  }
}
