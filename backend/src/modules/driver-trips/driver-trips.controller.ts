import { Request, Response } from 'express';
import { sendSuccess } from '../../shared/utils/response.util.js';
import { IDriverTripsService } from './driver-trips.service.js';
import { parseStartTripRequest } from './driver-trips.validation.js';

export class DriverTripsController {
  constructor(private readonly service: IDriverTripsService) {}

  async getMyTrips(_req: Request, res: Response): Promise<void> {
    const trips = await this.service.getMyTrips(res.locals.driverId as string);
    sendSuccess(res, trips, 'Trips retrieved successfully');
  }

  async startTrip(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseStartTripRequest(req.params.tripId, req.body);
    const trip = await this.service.startTrip(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, trip, 'Trip started successfully');
  }
}
