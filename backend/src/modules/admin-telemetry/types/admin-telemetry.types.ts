/**
 * ==============================================================================
 * Admin Telemetry Types & DTO Contracts (ADM-020 / US-047)
 * File: admin-telemetry.types.ts (Full Dot Notation per agent.md)
 * Live Operations Oversight & Telemetry: Active Ongoing Trips Monitor Desk
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';

/**
 * Supported active trip filter statuses
 */
export type LiveTripFilterStatus =
  | 'ONGOING'
  | 'ASSIGNED'
  | 'ALL_ACTIVE'
  | 'CLOSED'
  | 'UNASSIGNED'
  | 'CANCELLED';

/**
 * Raw coordinates structure
 */
export interface CoordinatesDto {
  latitude: number;
  longitude: number;
}

/**
 * Driver information exposed on the live monitor desk
 * Zero credential leakage: No password hashes or auth tokens
 */
export interface LiveTripDriverDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  driverType?: string | null;
  vehicleTypes: string[];
  fuelTypes: string[];
  gearTypes: string[];
  status: string;
}

/**
 * Vehicle information attached to the trip/order
 */
export interface LiveTripVehicleDto {
  id: string | null;
  registrationNumber: string | null;
  model: string | null;
  vehicleNeeded: string;
  fuelType: string | null;
  transmission: string | null;
}

/**
 * Origin and destination route details
 */
export interface LiveTripRouteDto {
  pickupAddress: string;
  dropAddress: string;
  pickupCoordinates: CoordinatesDto;
  destinationCoordinates: CoordinatesDto;
  distanceKm: number;
  routeShortLabel: string | null;
}

/**
 * Real-time telemetry snapshot and dynamic ETAs
 */
export interface LiveTripTelemetryDto {
  currentLatitude: number | null;
  currentLongitude: number | null;
  lastPingAt: string | null;
  etaMinutesRemaining: number;
  distanceRemainingKm: number | null;
}

/**
 * Trip timing lifecycle and delay calculations
 */
export interface LiveTripTimingDto {
  scheduledAt: string;
  startedAt: string | null;
  elapsedMinutes: number | null;
  etaMinutes: number;
  isDelayed: boolean;
}

/**
 * In-transit concern alert details
 */
export interface LiveTripConcernDto {
  isPending: boolean;
  type: string | null;
  reason: string | null;
  description: string | null;
  raisedAt: string | null;
}

/**
 * Company client representation
 */
export interface LiveTripCompanyDto {
  id: string | null;
  name: string;
  contactPerson: string | null;
  contactPhone: string | null;
}

export interface LiveTripCategoryViewDto {
  category: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  entityType: 'B2B' | 'B2C';
  b2cType: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired: boolean;
  returnDetails?: {
    collectionPointAddress: string;
    collectionPointEtaMinutes: number;
    collectionPointArrivedAt: string | null;
    yardAddress: string;
    yardReceiverName: string | null;
    yardReceiverPhone: string | null;
    yardReceiverOtp: string | null;
  };
  vehicleChangeDetails?: {
    primaryVehiclePhotos: unknown;
    secondaryVehiclePhotos: unknown;
    handoverChecklist: Record<string, unknown> | null;
    keyHandoverConfirmed: boolean;
  };
  otherWorksDetails?: {
    customChecklistConfig: unknown;
    customChecklistItems: unknown;
    otpRequired: boolean;
  };
  b2cDetails?: {
    b2cType: 'ONE_WAY' | 'ROUND_TRIP';
    customerName: string | null;
    customerPhone: string | null;
    customerEmail: string | null;
    extraContactPhone: string | null;
    trackingToken: string | null;
    b2cLinkOtp: string | null;
    customerRating?: number | null;
    customerFeedback?: string | null;
    isOnTime?: boolean | null;
  };
}

export interface LiveTripCommercialDto {
  tripAmount: number | null;
  driverSplitPercent: number | null;
  companySplitPercent: number | null;
  walletCreditAmount: number | null;
  payoutStatus: string | null;
  payoutHoldStatus: string;
  appliedDriverType?: string | null;
}

export interface TripProofPhotoDto {
  key: string;
  viewUrl: string | null;
}

export interface TripVehicleAnglesProofDto {
  front?: TripProofPhotoDto | null;
  back?: TripProofPhotoDto | null;
  left?: TripProofPhotoDto | null;
  right?: TripProofPhotoDto | null;
}

export interface TripChecklistEvidenceItemDto {
  id: string;
  label: string;
  completed: boolean;
  photo?: TripProofPhotoDto;
}

export interface LiveTripEvidenceDto {
  startSelfie: TripProofPhotoDto | null;
  closeSelfie: TripProofPhotoDto | null;
  startOdometerReading: number | null;
  startOdometerPhoto: TripProofPhotoDto | null;
  endOdometerReading: number | null;
  endOdometerPhoto: TripProofPhotoDto | null;
  odometerDistanceKm: number | null;
  gpsDistanceKm: number | null;
  discrepancyPercent: number | null;
  gpsSignalPoor: boolean;
  driverExplanation: string | null;
  startVehiclePhotos: TripVehicleAnglesProofDto | TripProofPhotoDto[] | null;
  closeVehiclePhotos: TripVehicleAnglesProofDto | TripProofPhotoDto[] | null;
  secondaryVehiclePhotos: TripVehicleAnglesProofDto | TripProofPhotoDto[] | null;
  backdatedEvidencePhotos: TripProofPhotoDto[];
  handoverChecklist: Record<string, unknown> | null;
  customChecklistItems: TripChecklistEvidenceItemDto[] | null;
  startCoordinates: CoordinatesDto | null;
  endCoordinates: CoordinatesDto | null;
  startedAt: string | null;
  completedAt: string | null;
  endedAt: string | null;
}

export interface LiveTripExpenseDto {
  id: string;
  type: string;
  amount: number;
  description: string | null;
  status: string;
  approvedAmount: number | null;
  rejectionReason: string | null;
  receiptPath: string | null;
  receiptViewUrl: string | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface LiveTripClosureDto {
  outcome: string | null;
  closedBy: string | null;
  closureNote: string | null;
  closureNotedAt: string | null;
}

export interface LiveTripPayoutSnapshotDto {
  driverType: string;
  distanceKm: number;
  baseRate: number;
  applicablePercent: number;
  isAfterEightPm: boolean;
  calculatedAmount: number;
  outsourcedAmount: number | null;
  isHeldForReview: boolean;
  holdReason: string | null;
  releasedAt: string | null;
}

export interface LiveTripReviewDto {
  rating: number;
  comment: string | null;
  createdAt: string;
}

/**
 * Complete Live Trip Data Transfer Object (DTO)
 */
type OutsourcedShareStatus = 'MISSING' | 'ADMIN_CONFIRMATION' | 'LEAD_HEAD_SIGN_OFF' | 'AGREED' | 'REJECTED';

export interface LiveTripDto {
  isDashboardDelayed?: boolean;
  id: string;
  code: string;
  status: 'ASSIGNED' | 'ONGOING' | 'CLOSED' | 'CANCELLED';
  orderId: string | null;
  orderCode: string | null;
  orderStatus?: string | null;
  recoveryOrderId?: string | null;
  requiresRescueDriver?: boolean;
  company: LiveTripCompanyDto;
  contact?: {
    name: string | null;
    phone: string | null;
    email: string | null;
    additionalPhones: string[];
  };
  driver: LiveTripDriverDto;
  vehicle: LiveTripVehicleDto;
  route: LiveTripRouteDto;
  telemetry: LiveTripTelemetryDto;
  timing: LiveTripTimingDto;
  concern: LiveTripConcernDto;
  startSelfieVerified: boolean;
  closeSelfieVerified: boolean;
  dropOtp: string | null;
  yardReceiverOtp?: string | null;
  b2cLinkOtp?: string | null;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  customChecklistConfig?: unknown;
  b2cDetail?: {
    customerName: string;
    customerPhone: string;
    customerEmail: string | null;
    extraContactPhone: string | null;
    trackingToken: string;
    customerRating: number | null;
    customerFeedback: string | null;
    isOnTime: boolean | null;
    invoicedAt: string | null;
  } | null;
  notes: string | null;
  pickupRegionId?: string | null;
  isEditable?: boolean;
  editLockReason?: string | null;
  isAmountEditable?: boolean;
  amountEditLockReason?: string | null;
  isBackdated?: boolean;
  manualEvidence?: boolean;
  backdatedApprovedById?: string | null;
  backdatedRejectedById?: string | null;
  backdatedJustification?: string | null;
  backdatedRejectionReason?: string | null;
  categoryView?: LiveTripCategoryViewDto;
  commercial?: LiveTripCommercialDto | null;
  odometerVerification?: {
    isDiscrepancyHeld: boolean;
    discrepancyPercent: number | null;
    odometerDistanceKm: number | null;
    gpsDistanceKm: number | null;
    startOdometerReading?: number | null;
    endOdometerReading?: number | null;
    startOdometerPhotoKey?: string | null;
    endOdometerPhotoKey?: string | null;
    driverExplanation?: string | null;
    resolvedAt?: string | null;
    resolutionNote?: string | null;
  } | null;
  evidence?: LiveTripEvidenceDto;
  closure?: LiveTripClosureDto | null;
  expenses?: LiveTripExpenseDto[];
  outsourcedShareStatus?: OutsourcedShareStatus;
  payoutSnapshot?: LiveTripPayoutSnapshotDto | null;
  review?: LiveTripReviewDto | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Operational dashboard aggregate counters
 */
export interface LiveTripsSummaryDto {
  totalOngoing: number;
  totalAssigned: number;
  totalDelayed: number;
}

/**
 * Pagination metadata
 */
export interface LiveTripsPaginationDto {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Live Trips list query parameters
 */
export interface LiveTripsQueryDto {
  delayed?: boolean;
  status?: LiveTripFilterStatus;
  companyId?: string;
  driverId?: string;
  search?: string;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP';
  regionId?: string;
  regionIds?: string[];
  date?: string;
  fromDate?: string;
  toDate?: string;
  includeCompleted?: boolean;
  isBackdated?: boolean;
  hasDiscrepancy?: boolean;
  isDiscrepancyHeld?: boolean;
  page?: number;
  limit?: number;
  sortBy?: 'scheduledAt' | 'startedAt' | 'etaMinutes' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Final response payload for GET /api/v1/admin/trips/live
 */
export interface LiveTripsResponseData {
  summary: LiveTripsSummaryDto;
  trips: LiveTripDto[];
  pagination: LiveTripsPaginationDto;
}

/**
 * Raw database record type returned from repository layers
 */
export type DecimalLike = number | string | { toNumber?(): number; toString(): string };

export interface LiveTripRecord {
  isDashboardDelayed?: boolean;
  id: string;
  code: string;
  orderId: string | null;
  driverId: string;
  status: 'ASSIGNED' | 'ONGOING' | 'CLOSED' | 'REASSIGNED' | 'MISSED' | 'CANCELLED';
  scheduledAt: Date;
  pickupLatitude: DecimalLike;
  pickupLongitude: DecimalLike;
  destinationLatitude: DecimalLike;
  destinationLongitude: DecimalLike;
  pickupAddress: string;
  dropAddress: string;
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
  concernReason: string | null;
  concernDescription: string | null;
  concernRaisedAt: Date | null;
  startSelfiePath: string | null;
  closeSelfiePath?: string | null;
  dropOtp: string | null;
  yardReceiverOtp?: string | null;
  b2cLinkOtp?: string | null;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  customChecklistConfig?: unknown;
  vehiclePhotos?: unknown;
  secondaryVehiclePhotos?: unknown;
  closeVehiclePhotos?: unknown;
  handoverChecklist?: unknown;
  customChecklistItems?: unknown;
  startOdometerReading?: DecimalLike | null;
  startOdometerPhotoPath?: string | null;
  endOdometerReading?: DecimalLike | null;
  endOdometerPhotoPath?: string | null;
  odometerDistanceKm?: DecimalLike | null;
  gpsDistanceKm?: DecimalLike | null;
  discrepancyPercent?: DecimalLike | null;
  gpsSignalPoor?: boolean;
  driverExplanation?: string | null;
  endLatitude?: DecimalLike | null;
  endLongitude?: DecimalLike | null;
  endedAt?: Date | null;
  backdatedEvidencePhotos?: unknown;
  isBackdated?: boolean;
  manualEvidence?: boolean;
  pickupRegionId?: string | null;
  isBilledInStatement?: boolean;
  backdatedApprovedById?: string | null;
  backdatedRejectedById?: string | null;
  backdatedJustification?: string | null;
  backdatedRejectionReason?: string | null;
  commercial?: {
    tripAmount: DecimalLike | null;
    driverSplitPercent: DecimalLike | null;
    companySplitPercent: DecimalLike | null;
    walletCreditAmount: DecimalLike | null;
    payoutStatus: string | null;
    payoutHoldStatus: string;
    appliedDriverType?: string | null;
  } | null;
  b2cDetail?: {
    customerName: string;
    customerPhone: string;
    customerEmail: string | null;
    extraContactPhone: string | null;
    trackingToken: string;
    customerRating?: number | null;
    customerFeedback?: string | null;
    isOnTime?: boolean | null;
    invoicedAt?: Date | null;
  } | null;
  odometerVerification?: {
    isDiscrepancyHeld: boolean;
    discrepancyPercent: DecimalLike | null;
    odometerDistanceKm: DecimalLike | null;
    gpsDistanceKm: DecimalLike | null;
    startOdometerReading?: DecimalLike | null;
    endOdometerReading?: DecimalLike | null;
    startOdometerPhotoKey?: string | null;
    endOdometerPhotoKey?: string | null;
    driverExplanation?: string | null;
    resolvedAt?: Date | null;
    resolutionNote?: string | null;
  } | null;
  closure?: {
    outcome: string | null;
    closedBy: string | null;
    closureNote: string | null;
    closureNotedAt: Date | null;
  } | null;
  outsourcedShareStatus?: OutsourcedShareStatus;
  payoutSnapshot?: {
    driverType: string;
    distanceKm: DecimalLike;
    baseRate: DecimalLike;
    applicablePercent: DecimalLike;
    isAfterEightPm: boolean;
    calculatedAmount: DecimalLike;
    outsourcedAmount: DecimalLike | null;
    isHeldForReview: boolean;
    holdReason: string | null;
    releasedAt: Date | null;
  } | null;
  review?: {
    rating: number;
    comment: string | null;
    createdAt: Date;
  } | null;
  contactEmail?: string | null;
  additionalPhones?: string[];
  expenses?: Array<{
    id: string;
    type: string;
    amount: DecimalLike;
    description: string | null;
    status: string;
    approvedAmount: DecimalLike | null;
    rejectionReason: string | null;
    receiptPath: string | null;
    createdAt: Date;
    reviewedAt: Date | null;
  }>;
  startLatitude: DecimalLike | null;
  startLongitude: DecimalLike | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  driver: {
    id: string;
    driverCode: string;
    fullName: string;
    phone: string;
    driverType?: string | null;
    vehicleTypes: string[];
    fuelTypes: string[];
    gearTypes: string[];
    status: string;
  };
  requiresRescueDriver?: boolean;
  recoveryOrderId?: string | null;
  order: {
    id: string;
    code: string;
    status: string;
    companyId: string | null;
    company?: {
      id: string;
      companyName: string;
      contactPerson: string | null;
      contactPhone: string | null;
    } | null;
    vehicle?: {
      id: string;
      makeAndModel: string;
      registrationNumber: string;
      vehicleType: string;
      fuelType: string;
      transmission: string;
    } | null;
  } | null;
  concerns?: Array<{
    id: string;
    type: string;
    reason: string;
    description: string;
    status: string;
    createdAt: Date;
  }>;
}

/**
 * Repository interface contract (Dependency Inversion Principle)
 */
export interface IAdminTelemetryRepository {
  findLiveTrips(query: LiveTripsQueryDto): Promise<{
    records: LiveTripRecord[];
    total: number;
    summary: LiveTripsSummaryDto;
  }>;
  findLiveTripById(tripId: string): Promise<LiveTripRecord | null>;
}

/**
 * Service interface contract
 */
export interface IAdminTelemetryService {
  getLiveTrips(query: LiveTripsQueryDto, viewerRole?: string, canViewPrices?: boolean): Promise<LiveTripsResponseData>;
  getLiveTripById(tripId: string, viewerRole?: string, regionIds?: string[], canViewPrices?: boolean): Promise<LiveTripDto>;
}

/**
 * Controller interface contract
 */
export interface IAdminTelemetryController {
  getLiveTrips(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getLiveTripById(req: Request, res: Response, next?: NextFunction): Promise<void>;
}
