import type { IRouteDistanceProvider } from '@shared/routing/route-distance.provider.js';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage.js';
import { INotificationService, noopNotificationService } from '@modules/notifications/index.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port.js';
import {
  ITripSupportContactResolver,
  noopTripSupportContactResolver,
  TripSupportContact,
} from '@shared/ports/trip-support-contact.port.js';
import { IDriverTripsRepository } from '../repositories/driver-trips.repository.js';
import {
  AddTripExpenseDto,
  CloseSelfieUploadResult,
  CloseTripDto,
  CreateDriverConcernDto,
  DriverConcern,
  DriverTrip,
  DriverTripsResult,
  ExpenseReceiptUploadResult,
  RaiseTripConcernDto,
  RequestCloseSelfieUploadDto,
  RequestExpenseReceiptUploadDto,
  RequestStartSelfieUploadDto,
  RequestTripEvidenceUploadDto,
  StartSelfieUploadResult,
  StartTripDto,
  SubmitDiscrepancyExplanationDto,
  SubmitDiscrepancyExplanationResult,
  TripEvidenceUploadResult,
  TripHistoryDetails,
  TripHistoryPage,
  TripHistoryQuery,
  VerifyCloseSelfieDto,
} from '../types/driver-trips.types.js';
import { DriverConcernService } from './driver-concern.service.js';
import { DriverTripLifecycleService } from './driver-trip-lifecycle.service.js';
import { TripCategoryPolicyService } from './trip-category-policy.service.js';
import { TripExpenseService } from './trip-expense.service.js';
import { TripHistoryQueryService } from './trip-history-query.service.js';
import { TripOdometerCrosscheckService } from './trip-odometer-crosscheck.service.js';
import { TripPresentationMapper } from './trip-presentation.mapper.js';
import { TripSelfieService } from './trip-selfie.service.js';
import { TripStatePolicy } from './trip-state.policy.js';

export interface IDriverTripsService {
  getMyTrips(driverId: string): Promise<DriverTripsResult>;
  getTripSupportContact(driverId: string, tripId: string): Promise<TripSupportContact | null>;
  raiseConcern(driverId: string, tripId: string, dto: RaiseTripConcernDto): Promise<void>;
  requestStartSelfieUpload(driverId: string, tripId: string, dto: RequestStartSelfieUploadDto): Promise<StartSelfieUploadResult>;
  requestCloseSelfieUpload(driverId: string, tripId: string, dto: RequestCloseSelfieUploadDto): Promise<CloseSelfieUploadResult>;
  requestEvidenceUpload(driverId: string, tripId: string, dto: RequestTripEvidenceUploadDto): Promise<TripEvidenceUploadResult>;
  verifyCloseSelfie(driverId: string, tripId: string, dto: VerifyCloseSelfieDto): Promise<void>;
  startTrip(driverId: string, tripId: string, dto: StartTripDto): Promise<DriverTrip>;
  closeTrip(driverId: string, tripId: string, dto: CloseTripDto): Promise<DriverTrip>;
  submitDiscrepancyExplanation(
    driverId: string,
    tripId: string,
    dto: SubmitDiscrepancyExplanationDto,
  ): Promise<SubmitDiscrepancyExplanationResult>;
  requestExpenseReceiptUpload(driverId: string, tripId: string, dto: RequestExpenseReceiptUploadDto): Promise<ExpenseReceiptUploadResult>;
  addExpense(driverId: string, tripId: string, dto: AddTripExpenseDto): Promise<void>;
  createConcern(driverId: string, tripId: string, dto: CreateDriverConcernDto): Promise<DriverConcern>;
  getConcern(driverId: string, concernId: string): Promise<DriverConcern>;
  getHistory(driverId: string, query: TripHistoryQuery): Promise<TripHistoryPage>;
  getHistoryDetails(driverId: string, tripId: string): Promise<TripHistoryDetails>;
}

export class DriverTripsService implements IDriverTripsService {
  private readonly lifecycle: DriverTripLifecycleService;
  private readonly selfie: TripSelfieService;
  private readonly expense: TripExpenseService;
  private readonly concern: DriverConcernService;
  private readonly history: TripHistoryQueryService;

  constructor(
    repository: IDriverTripsRepository,
    storage: PrivateObjectStorage,
    now: () => Date = () => new Date(),
    notificationService: INotificationService = noopNotificationService,
    routeDistanceProvider?: IRouteDistanceProvider,
    activityLogger: ITripActivityLogger = noopTripActivityLogger,
    supportContactResolver: ITripSupportContactResolver = noopTripSupportContactResolver,
  ) {
    this.selfie = new TripSelfieService(repository, storage);
    this.lifecycle = new DriverTripLifecycleService(
      repository,
      this.selfie,
      now,
      new TripPresentationMapper(),
      new TripStatePolicy(),
      new TripCategoryPolicyService(),
      new TripOdometerCrosscheckService(),
      notificationService,
      routeDistanceProvider,
      activityLogger,
      supportContactResolver,
    );
    this.expense = new TripExpenseService(repository, storage);
    this.concern = new DriverConcernService(repository, undefined, activityLogger);
    this.history = new TripHistoryQueryService(repository);
  }

  getMyTrips(driverId: string): Promise<DriverTripsResult> {
    return this.lifecycle.getMyTrips(driverId);
  }

  getTripSupportContact(driverId: string, tripId: string): Promise<TripSupportContact | null> {
    return this.lifecycle.getTripSupportContact(driverId, tripId);
  }

  getHistory(driverId: string, query: TripHistoryQuery): Promise<TripHistoryPage> {
    return this.history.getHistory(driverId, query);
  }

  getHistoryDetails(driverId: string, tripId: string): Promise<TripHistoryDetails> {
    return this.history.getHistoryDetails(driverId, tripId);
  }

  raiseConcern(driverId: string, tripId: string, dto: RaiseTripConcernDto): Promise<void> {
    return this.concern.raiseConcern(driverId, tripId, dto);
  }

  createConcern(driverId: string, tripId: string, dto: CreateDriverConcernDto): Promise<DriverConcern> {
    return this.concern.createConcern(driverId, tripId, dto);
  }

  getConcern(driverId: string, concernId: string): Promise<DriverConcern> {
    return this.concern.getConcern(driverId, concernId);
  }

  requestStartSelfieUpload(
    driverId: string,
    tripId: string,
    dto: RequestStartSelfieUploadDto,
  ): Promise<StartSelfieUploadResult> {
    return this.selfie.requestStartSelfieUpload(driverId, tripId, dto);
  }

  requestEvidenceUpload(
    driverId: string,
    tripId: string,
    dto: RequestTripEvidenceUploadDto,
  ): Promise<TripEvidenceUploadResult> {
    return this.selfie.requestEvidenceUpload(driverId, tripId, dto);
  }

  startTrip(driverId: string, tripId: string, dto: StartTripDto): Promise<DriverTrip> {
    return this.lifecycle.startTrip(driverId, tripId, dto);
  }

  requestCloseSelfieUpload(
    driverId: string,
    tripId: string,
    dto: RequestCloseSelfieUploadDto,
  ): Promise<CloseSelfieUploadResult> {
    return this.selfie.requestCloseSelfieUpload(driverId, tripId, dto);
  }

  closeTrip(driverId: string, tripId: string, dto: CloseTripDto): Promise<DriverTrip> {
    return this.lifecycle.closeTrip(driverId, tripId, dto);
  }

  submitDiscrepancyExplanation(
    driverId: string,
    tripId: string,
    dto: SubmitDiscrepancyExplanationDto,
  ): Promise<SubmitDiscrepancyExplanationResult> {
    return this.lifecycle.submitDiscrepancyExplanation(driverId, tripId, dto);
  }

  verifyCloseSelfie(driverId: string, tripId: string, dto: VerifyCloseSelfieDto): Promise<void> {
    return this.selfie.verifyCloseSelfie(driverId, tripId, dto);
  }

  requestExpenseReceiptUpload(
    driverId: string,
    tripId: string,
    dto: RequestExpenseReceiptUploadDto,
  ): Promise<ExpenseReceiptUploadResult> {
    return this.expense.requestExpenseReceiptUpload(driverId, tripId, dto);
  }

  addExpense(driverId: string, tripId: string, dto: AddTripExpenseDto): Promise<void> {
    return this.expense.addExpense(driverId, tripId, dto);
  }
}
