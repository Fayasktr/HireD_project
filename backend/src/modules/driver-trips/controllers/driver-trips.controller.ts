import { Request, Response } from 'express';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { IDriverTripsService } from '../services/driver-trips.service.js';
import { parseAddTripExpenseRequest, parseCloseTripRequest, parseExpenseReceiptUploadRequest, parseRaiseTripConcernRequest, parseStartSelfieUploadRequest, parseStartTripRequest } from '../validations/driver-trips.validation.js';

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

  async closeTrip(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseCloseTripRequest(req.params.tripId, req.body);
    const trip = await this.service.closeTrip(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, trip, 'Trip closed successfully');
  }

  async raiseConcern(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseRaiseTripConcernRequest(req.params.tripId, req.body);
    await this.service.raiseConcern(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, { ok: true }, 'Concern raised successfully');
  }

  async requestStartSelfieUpload(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseStartSelfieUploadRequest(req.params.tripId, req.body);
    const upload = await this.service.requestStartSelfieUpload(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, upload, 'Start selfie upload URL created');
  }

  async requestExpenseReceiptUpload(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseExpenseReceiptUploadRequest(req.params.tripId, req.body);
    const upload = await this.service.requestExpenseReceiptUpload(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, upload, 'Expense receipt upload URL created');
  }

  async addExpense(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseAddTripExpenseRequest(req.params.tripId, req.body);
    await this.service.addExpense(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, { ok: true }, 'Expense added successfully');
  }
}
