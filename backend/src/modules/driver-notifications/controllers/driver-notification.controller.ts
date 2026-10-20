import { Request, Response, NextFunction } from 'express';
import { DriverNotificationService } from '../services/driver-notification.service.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';

export class DriverNotificationController {
  constructor(private readonly service: DriverNotificationService) {}

  listRecipients = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      sendSuccess(res, { drivers: await this.service.getActiveDriverRecipients() }, 'Active drivers retrieved');
    } catch (error) {
      next(error);
    }
  };

  send = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await this.service.sendToActiveDrivers(req.body, req.body.driverIds);
      sendSuccess(res, result, 'Notification sent');
    } catch (error) {
      next(error);
    }
  };
}
