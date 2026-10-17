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
