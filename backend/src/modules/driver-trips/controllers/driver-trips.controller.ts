import { Request, Response } from 'express';
import { sendSuccess } from '@shared/utils/response.util';
import { IDriverTripsService } from '../services/driver-trips.service';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { DRIVER_TRIPS_MESSAGES } from '../constants/driver-trips.constants';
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
} from '../validations/driver-trips.validation';

export class DriverTripsController {
  constructor(private readonly service: IDriverTripsService) {}

  async getMyTrips(_req: Request, res: Response): Promise<void> {
    const trips = await this.service.getMyTrips(res.locals.driverId as string);
    sendSuccess(res, trips, DRIVER_TRIPS_MESSAGES.TRIPS_RETRIEVED);
  }

  async getTripSupportContact(req: Request, res: Response): Promise<void> {
    const tripId = parseTripId(req.params.tripId);
    const contact = await this.service.getTripSupportContact(res.locals.driverId as string, tripId);
    sendSuccess(res, contact, DRIVER_TRIPS_MESSAGES.SUPPORT_CONTACT_RETRIEVED);
  }

  async getHistory(req: Request, res: Response): Promise<void> {
    const history = await this.service.getHistory(res.locals.driverId as string, parseTripHistoryQuery(req.query));
    res.status(HTTP_STATUS.OK).json(history);
  }

  async getHistoryDetails(req: Request, res: Response): Promise<void> {
    const details = await this.service.getHistoryDetails(res.locals.driverId as string, req.params.tripId);
    res.status(HTTP_STATUS.OK).json(details);
  }

  async startTrip(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseStartTripRequest(req.params.tripId, req.body);
    const trip = await this.service.startTrip(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, trip, DRIVER_TRIPS_MESSAGES.TRIP_STARTED);
  }

  async saveChecklistItem(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseUpdateChecklistItemRequest(req.params.tripId, req.body);
    const customChecklistItems = await this.service.saveChecklistItem(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, { customChecklistItems }, DRIVER_TRIPS_MESSAGES.CHECKLIST_ITEM_SAVED);
  }

  async closeTrip(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseCloseTripRequest(req.params.tripId, req.body);
    const trip = await this.service.closeTrip(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, trip, DRIVER_TRIPS_MESSAGES.TRIP_CLOSED);
  }

  async confirmZeroExpenses(req: Request, res: Response): Promise<void> {
    const tripId = parseEmptyTripRequest(req.params.tripId, req.body);
    const progress = await this.service.confirmZeroExpenses(res.locals.driverId as string, tripId);
    sendSuccess(res, progress, DRIVER_TRIPS_MESSAGES.EXPENSE_CONFIRMATION_SAVED);
  }

  async saveClosureEvidence(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseClosureEvidenceRequest(req.params.tripId, req.body);
    const progress = await this.service.saveClosureEvidence(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, progress, DRIVER_TRIPS_MESSAGES.CLOSURE_EVIDENCE_SAVED);
  }

  async requestClosureOtp(req: Request, res: Response): Promise<void> {
    const tripId = parseEmptyTripRequest(req.params.tripId, req.body);
    const progress = await this.service.requestClosureOtp(res.locals.driverId as string, tripId);
    sendSuccess(res, progress, DRIVER_TRIPS_MESSAGES.CLOSURE_OTP_STATUS_RETRIEVED);
  }

  async submitDiscrepancyExplanation(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseSubmitDiscrepancyExplanationRequest(req.params.tripId, req.body);
    const result = await this.service.submitDiscrepancyExplanation(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, result, DRIVER_TRIPS_MESSAGES.DISCREPANCY_EXPLANATION_SUBMITTED);
  }

  async getConcern(req: Request, res: Response): Promise<void> {
    const concern = await this.service.getConcern(res.locals.driverId as string, parseConcernId(req.params.concernId));
    sendSuccess(res, concern, DRIVER_TRIPS_MESSAGES.CONCERN_RETRIEVED);
  }

  async requestStartSelfieUpload(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseStartSelfieUploadRequest(req.params.tripId, req.body);
    const upload = await this.service.requestStartSelfieUpload(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, upload, DRIVER_TRIPS_MESSAGES.START_SELFIE_URL_CREATED);
  }

  async requestEvidenceUpload(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseTripEvidenceUploadRequest(req.params.tripId, req.body);
    const upload = await this.service.requestEvidenceUpload(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, upload, DRIVER_TRIPS_MESSAGES.EVIDENCE_URL_CREATED);
  }

  async requestCloseSelfieUpload(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseCloseSelfieUploadRequest(req.params.tripId, req.body);
    const upload = await this.service.requestCloseSelfieUpload(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, upload, DRIVER_TRIPS_MESSAGES.END_SELFIE_URL_CREATED);
  }

  async verifyCloseSelfie(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseVerifyCloseSelfieRequest(req.params.tripId, req.body);
    await this.service.verifyCloseSelfie(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, { ok: true }, DRIVER_TRIPS_MESSAGES.END_SELFIE_VERIFIED);
  }

  async requestExpenseReceiptUpload(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseExpenseReceiptUploadRequest(req.params.tripId, req.body);
    const upload = await this.service.requestExpenseReceiptUpload(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, upload, DRIVER_TRIPS_MESSAGES.EXPENSE_RECEIPT_URL_CREATED);
  }

  async addExpense(req: Request, res: Response): Promise<void> {
    const { tripId, dto } = parseAddTripExpenseRequest(req.params.tripId, req.body);
    await this.service.addExpense(res.locals.driverId as string, tripId, dto);
    sendSuccess(res, { ok: true }, DRIVER_TRIPS_MESSAGES.EXPENSE_ADDED);
  }
}
