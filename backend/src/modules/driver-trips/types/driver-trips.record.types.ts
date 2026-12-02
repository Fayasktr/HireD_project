import {
  B2cTripType,
  ClosureEvidenceDto,
  Coordinates,
  CustomChecklistConfigItem,
  CustomChecklistItemDto,
  DriverConcern,
  HandoverChecklistDto,
  TripCategory,
  TripClosureEmailDelivery,
  TripEntityType,
  TripHistoryQuery,
  TripPayoutHoldStatus,
  VehicleAnglePhotosDto,
} from './driver-trips.types.js';

export type DecimalLike = number | string | { toString(): string };

export interface TripRecord {
  id: string;
  code: string;
  orderId?: string | null;
  pickupRegionId?: string | null;
  driverId: string;
  status: string;
  entityType: TripEntityType;
  category: TripCategory;
  b2cType: B2cTripType | null;
  otpRequired: boolean;
  customChecklistConfig: CustomChecklistConfigItem[] | null;
  customChecklistItems?: CustomChecklistItemDto[];
  /** From linked order when category is OTHER_WORKS; otherwise null. */
  workType: string | null;
  scheduledAt: Date;
  scheduledStartAt?: Date | null;
  scheduledEndAt?: Date | null;
  reportingAt?: Date | null;
  pickupLatitude: DecimalLike;
  pickupLongitude: DecimalLike;
  destinationLatitude: DecimalLike;
  destinationLongitude: DecimalLike;
  pickupAddress: string;
  dropAddress: string;
  pickupShortName?: string | null;
  dropShortName?: string | null;
  routeShortLabel: string | null;
  company: string;
  vehicleNeeded: string;
  distanceKm: DecimalLike;
  etaMinutes: number;
  contactName: string;
  contactPhone: string;
  contactCompanyLabel: string;
  notes: string | null;
  concernPending: boolean;
  latestConcern: DriverConcern | null;
  dropOtp?: string | null;
  yardReceiverOtp?: string | null;
  b2cLinkOtp?: string | null;
  closeSelfiePath: string | null;
  startOdometerReading: DecimalLike | null;
  endOdometerReading: DecimalLike | null;
  odometerDistanceKm: DecimalLike | null;
  gpsDistanceKm: DecimalLike | null;
  discrepancyPercent: DecimalLike | null;
  payoutHoldStatus: TripPayoutHoldStatus;
  startedAt: Date | null;
  startLocation: Coordinates | null;
  completedAt: Date | null;
  walletCreditAmount: DecimalLike | null;
  closureWorkflow?: {
    staged: boolean;
    expenseCount: number;
    zeroExpensesConfirmed: boolean;
    evidence: ClosureEvidenceDto | null;
    emailAvailable: boolean;
    email: TripClosureEmailDelivery | null;
  };
}

export interface CreateTripExpenseInput {
  tripId: string;
  driverId: string;
  type: 'FUEL' | 'TOLL' | 'PARKING' | 'FOOD' | 'ACCOMMODATION';
  amount: number;
  description: string | null;
  receiptPath: string | null;
  receiptContentType?: string | null;
}

export interface StartAssignedTripInput {
  tripId: string;
  driverId: string;
  selfiePath?: string | null;
  startOdometerReading: number;
  startOdometerPhotoPath: string;
  vehiclePhotos?: VehicleAnglePhotosDto | null;
  secondaryVehiclePhotos?: VehicleAnglePhotosDto | null;
  handoverChecklist?: HandoverChecklistDto | null;
  customChecklistItems?: CustomChecklistItemDto[] | null;
  startedAt: Date;
  maxScheduledAt?: Date;
  location?: { latitude: number; longitude: number } | null;
}

export interface CloseOngoingTripInput {
  tripId: string;
  driverId: string;
  otp: string | null;
  otpChannel: 'RECEIVER_OTP' | 'YARD_RECEIVER_OTP' | 'B2C_LINK_OTP' | 'NONE';
  confirmZeroExpenses?: boolean;
  savedEvidence?: ClosureEvidenceDto;
  checkedChecklistItems?: CustomChecklistItemDto[];
  selfiePath?: string | null;
  endOdometerReading: number;
  endOdometerPhotoPath: string;
  closeVehiclePhotos?: VehicleAnglePhotosDto | null;
  odometerDistanceKm: number;
  gpsDistanceKm: number | null;
  discrepancyPercent: number | null;
  gpsSignalPoor: boolean;
  driverExplanation: string | null;
  payoutHoldStatus: TripPayoutHoldStatus;
  completedAt: Date;
  location?: { latitude: number; longitude: number } | null;
  outcome: 'COMPLETED';
  closedBy: 'DRIVER';
  payoutStatus: 'CREDITED' | 'DECIDED_BY_ADMIN';
}

export interface HistoryTripRecord {
  id: string;
  code: string;
  scheduledAt: Date;
  scheduledStartAt?: Date | null;
  scheduledEndAt?: Date | null;
  reportingAt?: Date | null;
  endedAt: Date;
  pickupAddress: string;
  dropAddress: string;
  company: string;
  distanceKm: DecimalLike | null;
  outcome: string | null;
  payoutStatus: string | null;
  walletCreditAmount: DecimalLike | null;
  payoutCreditedAt: Date | null;
  concerns: Array<{
    id: string; type: string; reason: string; description: string;
    status: string; remark: string | null; createdAt: Date; updatedAt?: Date | null;
  }>;
}

export interface HistoryTripDetailsRecord extends HistoryTripRecord {
  startedAt: Date | null;
  closedBy: string | null;
  closureNote: string | null;
  closureNotedAt: Date | null;
  expenses: Array<{
    id: string; type: string; amount: DecimalLike; description: string | null; receiptPath: string | null;
  }>;
}

export interface IDriverTripsRepository {
  findActiveByDriverId(driverId: string): Promise<TripRecord[]>;
  findByIdForDriver(tripId: string, driverId: string): Promise<TripRecord | null>;
  findRegionContextForDriver(tripId: string, driverId: string): Promise<{ id: string; pickupRegionId: string | null } | null>;
  setCloseSelfiePath(tripId: string, driverId: string, objectKey: string, deferOtpEmail?: boolean): Promise<boolean>;
  confirmZeroExpenses(tripId: string, driverId: string, now: Date): Promise<TripRecord | null>;
  saveClosureEvidence(tripId: string, driverId: string, evidence: ClosureEvidenceDto): Promise<TripRecord | null>;
  requestClosureOtp(tripId: string, driverId: string, now: Date): Promise<TripRecord | null>;
  startAssignedTrip(input: StartAssignedTripInput): Promise<TripRecord | null>;
  saveChecklistItem(tripId: string, driverId: string, item: CustomChecklistItemDto): Promise<CustomChecklistItemDto[] | null>;
  closeOngoingTrip(input: CloseOngoingTripInput): Promise<TripRecord | null>;
  saveDiscrepancyExplanation(tripId: string, driverId: string, explanation: string): Promise<boolean>;
  createTripExpense(input: CreateTripExpenseInput): Promise<boolean>;
  findDriverConcernById(concernId: string, driverId: string): Promise<DriverConcern | null>;
  findHistoryByDriverId(driverId: string, query: TripHistoryQuery): Promise<HistoryTripRecord[]>;
  findHistoryDetailsById(tripId: string, driverId: string): Promise<HistoryTripDetailsRecord | null>;
  findAccountsAdminUserIds(): Promise<string[]>;
  findCompanyIdByOrderId?(orderId: string): Promise<string | null>;
}
