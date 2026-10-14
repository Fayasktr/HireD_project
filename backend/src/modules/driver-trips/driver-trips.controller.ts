import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/response.util.js';
import { IDriverTripsService } from './driver-trips.service.js';

export class DriverTripsController {
  constructor(private readonly service: IDriverTripsService) {}

  async getMyTrips(_req: Request, res: Response): Promise<void> {
    const trips = await this.service.getMyTrips(res.locals.driverId as string);
    sendSuccess(res, trips, 'Trips retrieved successfully');
  }
}
