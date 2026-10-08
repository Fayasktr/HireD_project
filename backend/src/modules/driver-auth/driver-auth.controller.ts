import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/response.util.js';
import { registerDriverSchema } from './driver-auth.validation.js';
import { IDriverAuthService } from './driver-auth.service.js';
export class DriverAuthController {
  constructor(private readonly service: IDriverAuthService) {}
  async register(req: Request, res: Response): Promise<void> {
    // Validate the request before calling the business layer.
    const dto = registerDriverSchema.parse(req.body);
    sendSuccess(res, await this.service.register(dto), 'Driver registration submitted', 201);
  }
}
