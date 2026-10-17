import { Request, Response } from 'express';
import { BadRequestError } from '../../../shared/errors/app.error.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { availabilityDateSchema, saveAvailabilitySchema } from '../validations/driver-availability.validation.js';
import { IDriverAvailabilityService } from '../services/driver-availability.service.js';

function parse<T>(result: { success: boolean; data?: T; error?: { issues: unknown } }): T {
  if (!result.success) throw new BadRequestError('Invalid availability request', result.error?.issues);
  return result.data as T;
}

export class DriverAvailabilityController {
  constructor(private readonly service: IDriverAvailabilityService) {}

  async get(_req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.get(res.locals.driverId as string));
  }

  async save(req: Request, res: Response): Promise<void> {
    sendSuccess(res, await this.service.save(res.locals.driverId as string, parse(saveAvailabilitySchema.safeParse(req.body))));
  }

  async remove(req: Request, res: Response): Promise<void> {
    const date = parse(availabilityDateSchema.safeParse(req.params.date));
    sendSuccess(res, await this.service.remove(res.locals.driverId as string, date));
  }
}
