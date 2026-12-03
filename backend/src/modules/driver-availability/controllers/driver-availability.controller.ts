import { Request, Response } from 'express';
import { sendSuccess } from '@shared/utils/response.util';
import { MarkAvailableDto, SubmitLeaveRequestDto } from '@modules/leave-requests/index';
import { IDriverAvailabilityService } from '../services/driver-availability.service';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { DRIVER_AVAILABILITY_MESSAGES } from '../constants/driver-availability.constants';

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
    sendSuccess(res, result, DRIVER_AVAILABILITY_MESSAGES.LEAVE_REQUEST_SUBMITTED, HTTP_STATUS.CREATED);
  }
}
