import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util';
import { IDriverOnlineStatusService } from '../services/driver-online-status.service';
import { updateOnlineStatusSchema } from '../validations/driver-online-status.validation';
import { ValidationError } from '@shared/errors/app.error';
import { DRIVER_ONLINE_STATUS_MESSAGES } from '../constants/driver-online-status.constants';

export class DriverOnlineStatusController {
  constructor(private readonly service: IDriverOnlineStatusService) {}

  async get(_req: Request, res: Response): Promise<void> {
    const data = await this.service.get(res.locals.driverId as string);
    sendSuccess(res, data, DRIVER_ONLINE_STATUS_MESSAGES.RETRIEVED);
  }

  async update(req: Request, res: Response): Promise<void> {
    const parsed = updateOnlineStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      throw new ValidationError(
        firstIssue?.message ?? DRIVER_ONLINE_STATUS_MESSAGES.INVALID_STATUS_FALLBACK,
        parsed.error.issues,
      );
    }

    const data = await this.service.update(res.locals.driverId as string, parsed.data);
    sendSuccess(
      res,
      data,
      data.isOnline ? DRIVER_ONLINE_STATUS_MESSAGES.MARKED_ONLINE : DRIVER_ONLINE_STATUS_MESSAGES.MARKED_OFFLINE,
    );
  }
}
