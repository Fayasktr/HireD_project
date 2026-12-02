import { Request, Response } from 'express';
import { ValidationError } from '../../../shared/errors/app.error';
import { sendSuccess } from '../../../shared/utils/response.util';
import { IDriverOnlineStatusService } from '../services/driver-online-status.service';
import { updateOnlineStatusSchema } from '../validations/driver-online-status.validation';

export class DriverOnlineStatusController {
  constructor(private readonly service: IDriverOnlineStatusService) {}

  async get(_req: Request, res: Response): Promise<void> {
    const data = await this.service.get(res.locals.driverId as string);
    sendSuccess(res, data, 'Online status retrieved');
  }

  async update(req: Request, res: Response): Promise<void> {
    const parsed = updateOnlineStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0];
      throw new ValidationError(
        firstIssue?.message ?? 'Please choose online or offline.',
        parsed.error.issues,
      );
    }

    const data = await this.service.update(res.locals.driverId as string, parsed.data);
    sendSuccess(
      res,
      data,
      data.isOnline ? 'Driver marked online' : 'Driver marked offline',
    );
  }
}
