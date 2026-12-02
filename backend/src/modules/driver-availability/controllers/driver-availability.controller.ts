import { Request, Response } from 'express';
import { sendSuccess } from '@/shared/utils/response.util.js';
import { MarkAvailableDto, SubmitLeaveRequestDto } from '@/modules/leave-requests/index.js';
import { IDriverAvailabilityService } from '../services/driver-availability.service.js';

export class DriverAvailabilityController {
  constructor(private readonly service: IDriverAvailabilityService) {}

  async get(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.get(res.locals.driverId as string));
  }

  async markAvailable(req: Request, res: Response): Promise<void> {
    const result = await this.service.markAvailable(
      res.locals.driverId as string,
      (req.body ?? {}) as MarkAvailableDto,
    );
    sendSuccess(res, result);
  }

  async submitLeave(req: Request, res: Response): Promise<void> {
    const result = await this.service.submitLeave(
      res.locals.driverId as string,
      (req.body ?? {}) as SubmitLeaveRequestDto,
    );
    sendSuccess(res, result, 'Leave request submitted successfully', 201);
  }
}
