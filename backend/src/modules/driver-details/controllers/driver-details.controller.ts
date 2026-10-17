import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { IDriverDetailsService } from '../services/driver-details.service.js';

export class DriverDetailsController {
  constructor(private readonly service: IDriverDetailsService) {}

  async getMyDetails(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.getMyDetails(res.locals.driverId as string), 'Driver details retrieved');
  }
}
