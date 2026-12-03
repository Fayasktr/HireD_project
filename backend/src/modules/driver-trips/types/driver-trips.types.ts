import type { TripSupportContact } from '@shared/ports/trip-support-contact.port';

export type { TripSupportContact };

export type TripStatus = 'assigned' | 'ongoing' | 'closed';
export type TripEntityType = 'B2B' | 'B2C';
export type TripCategory = 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS';
export type B2cTripType = 'ONE_WAY' | 'ROUND_TRIP';
export type DriverType = 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
export type TripPayoutHoldStatus = 'NONE' | 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export type TripEvidenceType =
  | 'START_ODOMETER'
  | 'END_ODOMETER'
  | 'VEHICLE_FRONT'
  | 'VEHICLE_BACK'
  | 'VEHICLE_LEFT'
  | 'VEHICLE_RIGHT'
  | 'SECONDARY_VEHICLE_FRONT'
  | 'SECONDARY_VEHICLE_BACK'
  | 'SECONDARY_VEHICLE_LEFT'
  | 'SECONDARY_VEHICLE_RIGHT'
  | 'CUSTOM_STEP';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface TripVehicleDetails {
  id: string | null;
  makeAndModel: string | null;
  registrationNumber: string | null;
  transmission: string | null;
  fuelType: string | null;
  vehicleType: string | null;
  automatic?: boolean;
  isElectric?: boolean;
}

export interface VehicleChangeRouteLeg {
  leg: 1 | 2;
  role: 'PRIMARY' | 'SECONDARY';
  vehicle: TripVehicleDetails | null;
  pickup: Coordinates;
  destination: Coordinates;
  pickupAddress: string;
  dropAddress: string;
  pickupShortName: string | null;
  dropShortName: string | null;
  routeShortLabel: string | null;
  distanceKm: number;
  etaMinutes: number;
}

export interface VehicleChangeDetailsDto {
  primaryVehicle: TripVehicleDetails | null;
  secondaryVehicle: TripVehicleDetails | null;
  legs: [VehicleChangeRouteLeg, VehicleChangeRouteLeg];
}

export type VehicleChangeLegStatus = 'ASSIGNED' | 'ONGOING' | 'CLOSED';

// Per-leg lifecycle snapshot stored on the trip (`vehicleChangeProgress`).
export interface VehicleChangeLegProgress {
  status: VehicleChangeLegStatus;
  startedAt: string | null;
  completedAt: string | null;
  startOdometerReading: number | null;
  endOdometerReading: number | null;
  odometerDistanceKm: number | null;
  discrepancyPercent: number | null;
  payoutHold: boolean;
  expenseCount: number;
}

export interface VehicleChangeProgressState {
  leg1: VehicleChangeLegProgress;
  leg2: VehicleChangeLegProgress;
}

export interface DriverTripLegDto {
  id: string;
  code: string;
  legIndex: 1 | 2;
  status: TripStatus;
  pickup: Coordinates;
  destination: Coordinates;
  pickupAddress: string;
  dropAddress: string;
  pickupShortName: string | null;
  dropShortName: string | null;
  vehicleNeeded: string;
  distanceKm: number;
  etaMinutes: number;
  routeShortLabel: string | null;
  startedAt: string | null;
  completedAt: string | null;
  otpRequired: boolean;
  hasExpenses: boolean;
  expensesTotal: number;
}

export interface TripExpenseItem {
  id: string;
  type: string;
  amount: number;
  description: string | null;
  receiptPath: string | null;
  status: string;
  createdAt: string;
}

export interface VehicleAnglePhotosDto {
  front: string;
  back: string;
  left: string;
  right: string;
}

export interface HandoverChecklistDto {
  keyHandoverConfirmed: boolean;
  notes?: string | null;
}

export type ChecklistStepType = 'checkbox' | 'photo' | 'number' | 'text';

export interface CustomChecklistConfigItem {
  id: string;
  label: string;
  type?: ChecklistStepType;
  required: boolean;
}

export interface CustomChecklistItemDto {
  id: string;
  label: string;
  type?: ChecklistStepType;
  completed: boolean;
  value?: string | number | null;
  photoPath?: string | null;
}

export type UpdateTripChecklistItemDto = Omit<CustomChecklistItemDto, 'id' | 'label' | 'type'> & {
  id?: string;
  label?: string;
};

export interface DriverPayoutRateConfig {
  perTripAllowance?: number | null;
  commissionPercent?: number | null;
  baseRate?: number | null;
  perKmRate?: number | null;
}

export interface PayoutSnapshot {
  driverType: DriverType;
  tripAmount: string | null;
  driverSplitPercent: string | null;
  perTripAllowance: string | null;
  baseRate: string | null;
  perKmRate: string | null;
  odometerDistanceKm: string;
  appliedCredit: string;
  calculatedAt: string;
  chartId?: string;
  chartName?: string;
  chartEffectiveFrom?: string | null;
}

export interface DriverTrip {
  id: string;
  code: string;
  driverId: string;
  status: TripStatus;
  entityType: TripEntityType;
  category: TripCategory;
  b2cType: B2cTripType | null;
  otpRequired: boolean;
  customChecklistConfig: CustomChecklistConfigItem[] | null;
  customChecklistItems?: CustomChecklistItemDto[];
  /** OTHER_WORKS label from the source order; null for other categories. */
  workType: string | null;
  scheduledAt: string;
  scheduledStartAt?: string | null;
  scheduledEndAt?: string | null;
  reportingAt?: string | null;
  scheduledLabel: string;
  isToday: boolean;
  startLocked: boolean;
  latestConcern: DriverConcern | null;
  pickup: Coordinates;
  destination: Coordinates;
  pickupAddress: string;
  dropAddress: string;
  pickupShortName: string | null;
  dropShortName: string | null;
  routeShortLabel: string | null;
  company: string;
  vehicleNeeded: string;
  vehicle: TripVehicleDetails | null;
  secondaryVehicle?: TripVehicleDetails | null;
  vehicleChangeDetails?: VehicleChangeDetailsDto | null;
  legs?: DriverTripLegDto[];
  distanceKm: number;
  etaMinutes: number;
  contactName: string;
  contactPhone: string;
  contactEmail: string;
  contactCompanyLabel: string;
  notes: string | null;
  startedAt: string | null;
  startLocation: Coordinates | null;
  completedAt: string | null;
  startOdometerReading: number | null;
  endOdometerReading: number | null;
  odometerDistanceKm: number | null;
  gpsDistanceKm: number | null;
  discrepancyPercent: number | null;
  payoutHoldStatus: TripPayoutHoldStatus;
  explanationRequired?: boolean;
  walletCreditAmount: number | null;
  hasCloseSelfie: boolean;
  expenses: TripExpenseItem[];
  closureProgress: TripClosureProgress | null;
  pickupRegionId: string | null;
  supportContact: TripSupportContact | null;
}

export interface DriverTripsResult {
  trips: DriverTrip[];
}

export interface StartTripDto {
  selfiePath: string;
  startOdometerReading: number;
  startOdometerPhotoPath: string;
  vehiclePhotos?: VehicleAnglePhotosDto;
  secondaryVehiclePhotos?: VehicleAnglePhotosDto;
  handoverChecklist?: HandoverChecklistDto;
  customChecklistItems?: CustomChecklistItemDto[];
  location?: Coordinates | null;
  // Vehicle Change only: start one leg at a time (1 = primary, 2 = secondary).
  legIndex?: 1 | 2;
}

export interface ClosureEvidenceDto {
  endOdometerReading: number;
  endOdometerPhotoPath: string;
  vehiclePhotos?: VehicleAnglePhotosDto;
  gpsDistanceKm?: number | null;
  gpsSignalPoor?: boolean;
  driverExplanation?: string | null;
  location?: Coordinates | null;
  legIndex?: 1 | 2;
}

export interface CloseTripDto extends ClosureEvidenceDto {
  otp?: string | null;
  confirmZeroExpenses?: boolean;
}

export interface StagedCloseTripDto {
  otp?: string | null;
  legIndex?: 1 | 2;
  confirmZeroExpenses?: never;
}

export interface TripClosureEmailDelivery {
  status: 'PENDING' | 'SENDING' | 'ACCEPTED' | 'FAILED' | 'UNCERTAIN' | 'EXPIRED';
  expiresAt: Date;
}

export interface TripClosureProgress {
  expenseCount: number;
  zeroExpensesConfirmed: boolean;
  evidenceSubmitted: boolean;
  otpRequired: boolean;
  emailStatus: TripClosureEmailDelivery['status'] | 'NOT_REQUESTED' | 'UNAVAILABLE' | 'NOT_REQUIRED';
  emailLinkExpiresAt: string | null;
  nextStep: 'EXPENSES' | 'CLOSURE_EVIDENCE' | 'REQUEST_OTP' | 'ENTER_OTP' | 'READY_TO_CLOSE';
}

export interface RequestTripEvidenceUploadDto {
  evidenceType: TripEvidenceType;
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface TripEvidenceUploadResult {
  objectKey: string;
  uploadUrl: string;
  expiresAt: string;
}

export type DriverConcernType = 'PRE_TRIP' | 'EMERGENCY';
export type DriverConcernReason =
  | 'SCHEDULE_CONFLICT' | 'FAMILY_EMERGENCY' | 'VEHICLE_ISSUE'
  | 'UNABLE_TO_REACH_PICKUP' | 'ACCIDENT' | 'FLAT_TIRE'
  | 'VEHICLE_BREAKDOWN' | 'MEDICAL_EMERGENCY' | 'POLICE_ISSUE' | 'OTHER';
export type DriverConcernStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface DriverConcern {
  id: string;
  tripId: string;
  type: DriverConcernType;
  reason: DriverConcernReason;
  description: string;
  status: DriverConcernStatus;
  remark: string | null;
  createdAt: string;
  location: Coordinates | null;
}

export interface RequestStartSelfieUploadDto {
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface StartSelfieUploadResult {
  objectKey: string;
  uploadUrl: string;
  expiresAt: string;
}

export interface RequestCloseSelfieUploadDto {
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface CloseSelfieUploadResult {
  objectKey: string;
  uploadUrl: string;
  expiresAt: string;
}

export interface VerifyCloseSelfieDto {
  selfiePath: string;
  deferOtpEmail?: boolean;
}

export interface SubmitDiscrepancyExplanationDto {
  driverExplanation: string;
}

export interface SubmitDiscrepancyExplanationResult {
  tripId: string;
  payoutHoldStatus: TripPayoutHoldStatus;
  driverExplanation: string;
}

export type TripExpenseType = 'fuel' | 'toll' | 'parking' | 'food' | 'accommodation';

export interface AddTripExpenseDto {
  type: TripExpenseType;
  amount: number;
  description?: string | null;
  receiptPath?: string | null;
}

export interface RequestExpenseReceiptUploadDto {
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface ExpenseReceiptUploadResult {
  objectKey: string;
  uploadUrl: string;
  expiresAt: string;
}

export type HistoryFilter = 'all' | 'completed' | 'issues';
export type TripHistoryOutcome = 'completed' | 'closed_by_admin' | 'released' | 'missed' | 'cancelled';
export type TripHistoryPayoutStatus = 'credited' | 'none' | 'decided_by_admin';
export type TripHistoryIssueType = 'concern' | 'emergency' | 'otp_problem';
export type TripHistoryIssueStatus = 'declined' | 'accepted' | 'closed_by_admin';

export interface TripHistoryQuery { filter: HistoryFilter; from: Date | null; to: Date | null; cursor: string | null; limit: number; }
export interface TripHistoryPayout { amount: number; status: TripHistoryPayoutStatus; credited_at: string | null; }
export interface TripHistoryIssueSummary { type: TripHistoryIssueType; status: TripHistoryIssueStatus; admin_note: string | null; }
export interface TripHistoryItem {
  id: string; trip_code: string; outcome: TripHistoryOutcome; scheduled_at: string; ended_at: string;
  pickup: string; destination: string; company_name: string; distance_km: number | null;
  payout: TripHistoryPayout | null; issue: TripHistoryIssueSummary | null;
}
export interface TripHistoryPage { items: TripHistoryItem[]; next_cursor: string | null; }
export interface TripHistoryDetails extends Omit<TripHistoryItem, 'issue'> {
  started_at: string | null; closed_by: 'driver' | 'admin' | 'none';
  expenses: Array<{ id: string; type: string; amount: number; description: string | null; receipt_url: string | null }>;
  total_expenses: number; fare: number | null; driver_rate_percent: number | null;
  issue: (TripHistoryIssueSummary & { reason: string; message: string; admin_response: string | null; sent_at: string; reviewed_at: string | null }) | null;
  closure_note: { text: string; at: string } | null;
}
