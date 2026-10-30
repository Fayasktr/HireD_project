export type TripStatus = 'assigned' | 'ongoing' | 'closed';

export interface Coordinates {
  latitude: number;
  longitude: number;
}

export interface DriverTrip {
  id: string;
  code: string;
  driverId: string;
  status: TripStatus;
  scheduledAt: string;
  scheduledLabel: string;
  isToday: boolean;
  startLocked: boolean;
  latestConcern: DriverConcern | null;
  pickup: Coordinates;
  destination: Coordinates;
  pickupAddress: string;
  dropAddress: string;
  routeShortLabel: string | null;
  company: string;
  vehicleNeeded: string;
  distanceKm: number;
  etaMinutes: number;
  contactName: string;
  contactPhone: string;
  contactCompanyLabel: string;
  notes: string | null;
  startedAt: string | null;
  completedAt: string | null;
  walletCreditAmount: number | null;
  hasCloseSelfie: boolean;
}

export interface DriverTripsResult {
  trips: DriverTrip[];
}

export interface StartTripDto {
  selfiePath: string;
  location?: Coordinates | null;
}

export interface CloseTripDto {
  otp: string;
  confirmZeroExpenses?: boolean;
  location?: Coordinates | null;
}

export type TripConcernReason = 'scheduleConflict' | 'familyEmergency' | 'vehicleIssue' | 'unableToReachPickup' | 'other';

export interface RaiseTripConcernDto {
  reason: TripConcernReason;
  description: string | null;
}

export type DriverConcernType = 'PRE_TRIP' | 'EMERGENCY';
export type DriverConcernReason =
  | 'SCHEDULE_CONFLICT' | 'FAMILY_EMERGENCY' | 'VEHICLE_ISSUE'
  | 'UNABLE_TO_REACH_PICKUP' | 'ACCIDENT' | 'FLAT_TIRE'
  | 'VEHICLE_BREAKDOWN' | 'MEDICAL_EMERGENCY' | 'POLICE_ISSUE' | 'OTHER';
export type DriverConcernStatus = 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';

export interface CreateDriverConcernDto {
  type: DriverConcernType;
  reason: DriverConcernReason;
  description: string;
  location?: Coordinates;
}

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
