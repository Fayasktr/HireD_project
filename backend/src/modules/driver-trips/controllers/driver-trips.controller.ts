import { Request, Response } from 'express';
import { sendSuccess } from '@/shared/utils/response.util.js';
import { IDriverTripsService } from '../services/driver-trips.service.js';
import {
  parseAddTripExpenseRequest,
  parseClosureEvidenceRequest,
  parseCloseSelfieUploadRequest,
  parseCloseTripRequest,
  parseConcernId,
  parseEmptyTripRequest,
  parseExpenseReceiptUploadRequest,
  parseStartSelfieUploadRequest,
  parseStartTripRequest,
  parseSubmitDiscrepancyExplanationRequest,
  parseTripEvidenceUploadRequest,
  parseTripHistoryQuery,
  parseTripId,
  parseUpdateChecklistItemRequest,
  parseVerifyCloseSelfieRequest,
} from '../validations/driver-trips.validation.js';

export class DriverTripsController {
  constructor(private readonly service: IDriverTripsService) {}

  async getMyTrips(_req: Request, res: Response): Promise<void> {
    const trips = await this.service.getMyTrips(res.locals.driverId as string);
    sendSuccess(res, trips, 'Trips retrieved successfully');
  }

  async getTripSupportContact(req: Request, res: Response): Promise<void> {
    const tripId = parseTripId(req.params.tripId);
    const contact = await this.service.getTripSupportContact(res.locals.driverId as string, tripId);
    sendSuccess(res, contact, 'Trip support contact retrieved successfully');
  }

  async getHistory(req: Request, res: Response): Promise<void> {
    const history = await this.service.getHistory(res.locals.driverId as string, parseTripHistoryQuery(req.query));
    res.status(200).json(history);
  }

  async getHistoryDetails(req: Request, res: Response): Promise<void> {
    const details = await this.service.getHistoryDetails(res.locals.driverId as string, req.params.tripId);
    res.status(200).json(details);
  }

  async startTrip(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseStartTripRequest(req.params.tripId, req.body);
    const trip = await this.service.startTrip(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, trip, 'Trip started successfully');
  }

  async saveChecklistItem(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseUpdateChecklistItemRequest(req.params.tripId, req.body);
    const customChecklistItems = await this.service.saveChecklistItem(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, { customChecklistItems }, 'Trip checklist item saved');
  }

  async closeTrip(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseCloseTripRequest(req.params.tripId, req.body);
    const trip = await this.service.closeTrip(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, trip, 'Trip closed successfully');
  }

  async confirmZeroExpenses(req: Request, res: Response): Promise<void> {
    const tripId = parseEmptyTripRequest(req.params.tripId, req.body);
    const progress = await this.service.confirmZeroExpenses(res.locals.driverId as string, tripId);
    sendSuccess(res, progress, 'Trip expense confirmation saved');
  }

  async saveClosureEvidence(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseClosureEvidenceRequest(req.params.tripId, req.body);
    const progress = await this.service.saveClosureEvidence(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, progress, 'Trip closure evidence saved');
  }

  async requestClosureOtp(req: Request, res: Response): Promise<void> {
    const tripId = parseEmptyTripRequest(req.params.tripId, req.body);
    const progress = await this.service.requestClosureOtp(res.locals.driverId as string, tripId);
    sendSuccess(res, progress, 'Trip closure OTP status retrieved');
  }

  async submitDiscrepancyExplanation(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseSubmitDiscrepancyExplanationRequest(req.params.tripId, req.body);
    const result = await this.service.submitDiscrepancyExplanation(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, result, 'Discrepancy explanation submitted successfully');
  }

  async getConcern(req: Request, res: Response): Promise<void> {
    const concern = await this.service.getConcern(res.locals.driverId as string, parseConcernId(req.params.concernId));
    sendSuccess(res, concern, 'Concern retrieved successfully');
  }

  async requestStartSelfieUpload(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseStartSelfieUploadRequest(req.params.tripId, req.body);
    const upload = await this.service.requestStartSelfieUpload(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, upload, 'Start selfie upload URL created');
  }

  async requestEvidenceUpload(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseTripEvidenceUploadRequest(req.params.tripId, req.body);
    const upload = await this.service.requestEvidenceUpload(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, upload, 'Trip evidence upload URL created');
  }

  async requestCloseSelfieUpload(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseCloseSelfieUploadRequest(req.params.tripId, req.body);
    const upload = await this.service.requestCloseSelfieUpload(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, upload, 'End selfie upload URL created');
  }

  async verifyCloseSelfie(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseVerifyCloseSelfieRequest(req.params.tripId, req.body);
    await this.service.verifyCloseSelfie(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, { ok: true }, 'End selfie verified successfully');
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
