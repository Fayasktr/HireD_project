import {
  AcceptOrderRepoInput,
  AdminOrderEntity,
  OrderStatus,
} from './admin-orders.analytics.types';

export interface AvailabilityWarningDto {
  code: 'DRIVER_LEAVE_PENDING' | 'DRIVER_AVAILABILITY_OVERRIDDEN';
  message: string;
  leaveRequestId?: string;
}

export interface DispatchDriverLeaveRecordDto {
  id: string;
  forDate: Date | string;
  responseStatus: 'NOT_MARKED' | 'YES' | 'NO';
  requestStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
}

export interface DispatchAdminOrderDto {
  driverId: string;
  scheduledAt?: string | Date;
  opsOverrideConfirm?: boolean;
  amount?: number | null;
  note?: string | null;
}

export interface DispatchedTripDetailsDto {
  id: string;
  code: string;
  status: string;
  driverId: string;
  driverName: string;
  driverPhone: string;
  vehicleNumber: string;
  scheduledAt: string;
  dropOtp: string;
}

export interface DispatchOrderResponseDto {
  orderId: string;
  orderCode: string;
  orderStatus: OrderStatus;
  trip: DispatchedTripDetailsDto;
  availabilityWarning?: AvailabilityWarningDto;
}

export interface DispatchCandidateDriverDto {
  regionIds?: string[];
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  vehicleNumber: string | null;
  status: string;
  driverType?: string | null;
  unavailableDates?: Array<{ unavailableDate: Date | string }>;
  leaveRequests?: DispatchDriverLeaveRecordDto[];
  activeTrips: Array<{
    id: string;
    code?: string;
    status: string;
    scheduledAt: Date;
    scheduledStartAt?: Date | null;
    scheduledEndAt?: Date | null;
    execution?: { startedAt: Date | null } | null;
    route?: {
      etaMinutes: number;
      destinationLatitude: { toString(): string };
      destinationLongitude: { toString(): string };
    } | null;
  }>;
}

export type CandidateDriverAvailabilityStatus =
  | 'AVAILABLE'
  | 'PENDING_LEAVE'
  | 'UNMARKED'
  | 'BUSY';

export interface CandidateDriverConflictTripDto {
  id: string;
  code: string;
  scheduledAt: string;
  expectedCompletionAt: string | null;
  estimatedPickupArrivalAt: string | null;
}

export interface CandidateDriverItemDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  vehicleModel: string | null;
  vehiclePlate: string | null;
  vehicleNumber: string | null;
  rating: number | null;
  driverType: string | null;
  availabilityStatus: CandidateDriverAvailabilityStatus;
  availabilityLabel: string;
  isSelectable: boolean;
  requiresOverride: boolean;
  conflictTrip: CandidateDriverConflictTripDto | null;
}

export interface ListCandidateDriversQueryDto {
  pickupLatitude?: number;
  pickupLongitude?: number;
  scheduledAt?: Date;
  excludeTripId?: string;
  regionId?: string;
  regionIds?: string[];
}

export interface CreateTripFromOrderRepoInput {
  driverId: string;
  driverName: string;
  driverPhone: string;
  vehicleNumber: string;
  scheduledAt: Date;
  deliveryOtp: string;
  routeShortLabel?: string | null;
  updateOrderScheduledAt?: boolean;
  acceptance?: Pick<AcceptOrderRepoInput, 'amount' | 'fareConfirmedAt' | 'fareAdjustmentNote'>;
  fareUpdate?: {
    amount: number;
    fareConfirmedAt: Date;
    fareAdjustmentNote: string;
    creditDelta: number;
    companyId: string | null;
  };
}

export interface DispatchedOrderResult {
  order: AdminOrderEntity;
  trip: DispatchedTripDetailsDto;
}

export interface ReassignTripDto {
  newDriverId: string;
  reason: string;
  opsOverrideConfirm?: boolean;
}

export interface ReassignedTripDriverDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  vehicleNumber: string | null;
}

export interface ReassignedTripResponseDto {
  tripId: string;
  tripCode: string;
  orderId: string | null;
  status: string;
  previousDriverId: string;
  newDriver: ReassignedTripDriverDto;
  reassignmentReason: string;
  reassignedAt: string;
  availabilityWarning?: AvailabilityWarningDto;
}

export interface ReassignTripRepoInput {
  newDriverId: string;
  auditNote: string;
}

export interface AdminTripProps {
  pickupRegionId?: string | null;
  id: string;
  code: string;
  orderId: string | null;
  companyId?: string | null;
  driverId: string;
  status: string;
  scheduledAt: Date;
  notes?: string | null;
  closureNote?: string | null;
  pickupLatitude?: number;
  pickupLongitude?: number;
  startedAt?: Date | null;
  endedAt?: Date | null;
  isBackdated?: boolean;
  creatorAdminId?: string | null;
  backdatedApprovedById?: string | null;
}

export class AdminTripEntity {
  constructor(private readonly tripProps: AdminTripProps) {}

  public get id(): string { return this.tripProps.id; }
  public get code(): string { return this.tripProps.code; }
  public get orderId(): string | null { return this.tripProps.orderId; }
  public get companyId(): string | null { return this.tripProps.companyId ?? null; }
  public get driverId(): string { return this.tripProps.driverId; }
  public get pickupRegionId(): string | null { return this.tripProps.pickupRegionId ?? null; }
  public get status(): string { return this.tripProps.status; }
  public get scheduledAt(): Date { return this.tripProps.scheduledAt; }
  public get notes(): string | null { return this.tripProps.notes ?? null; }
  public get pickupLatitude(): number | undefined { return this.tripProps.pickupLatitude; }
  public get pickupLongitude(): number | undefined { return this.tripProps.pickupLongitude; }
  public get closureNote(): string | null { return this.tripProps.closureNote ?? null; }
  public get startedAt(): Date | null { return this.tripProps.startedAt ?? null; }
  public get endedAt(): Date | null { return this.tripProps.endedAt ?? null; }
  public get isBackdated(): boolean { return this.tripProps.isBackdated ?? false; }
  public get creatorAdminId(): string | null { return this.tripProps.creatorAdminId ?? null; }
  public get backdatedApprovedById(): string | null { return this.tripProps.backdatedApprovedById ?? null; }
}

export interface CreateDirectTripDto {
  clientName: string;
  contactPersonName: string;
  contactPersonPhone: string;
  billingReference?: string | null;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  scheduledDatetime: Date;
  vehicleType?: string;
  vehicleName?: string | null;
  vehicleNumber?: string | null;
  transmission?: string | null;
  tripAmount: number;
  driverSplitPercent: number;
  driverId: string;
  companyId?: string | null;
  pickupRegionId?: string | null;
  opsOverrideConfirm?: boolean;
  creatorAdminId?: string;
  manualEvidence?: boolean;
  isBackdated?: boolean;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  customChecklistConfig?: Array<{ id: string; label: string; required: boolean }> | null;
}

export interface DirectTripResponseDto {
  id: string;
  code: string;
  status: 'ASSIGNED';
  orderId: string | null;
  orderCode: string | null;
  isBackdated?: boolean;
  backdatedStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
  company: {
    id: string | null;
    name: string;
    contactPerson: string | null;
    contactPhone: string | null;
  };
  driver: {
    id: string;
    name: string;
    phone: string;
  };
  vehicle: {
    model: string | null;
    registrationNumber: string | null;
    transmission: string | null;
    vehicleNeeded: string;
  };
  route: {
    pickupAddress: string;
    dropAddress: string;
    pickupCoordinates: { latitude: number; longitude: number };
    destinationCoordinates: { latitude: number; longitude: number };
    distanceKm: number;
    etaMinutes: number;
  };
  timing: {
    scheduledAt: string;
    startedAt: string | null;
    completedAt: string | null;
  };
  commercial: {
    tripAmount: number;
    driverSplitPercent: number;
    companySplitPercent: number;
    driverShareAmount: number;
    companyShareAmount: number;
  };
  dropOtp: string;
  billingReference: string | null;
  notes: string | null;
  availabilityWarning?: AvailabilityWarningDto;
  createdAt: string;
  updatedAt: string;
}

export interface BackdatedTripRecord {
  id: string;
  code: string;
  isBackdated: boolean;
  creatorAdminId?: string | null;
  backdatedApprovedById: string | null;
  backdatedRejectedById?: string | null;
  backdatedRejectionReason?: string | null;
}

export interface TripEditAuditEntry {
  action?: string;
  editedByAdminId: string;
  editedAt: string;
  reason?: string | null;
  changes: Record<string, { from: unknown; to: unknown }>;
}

export interface PreStartTripRecord {
  id: string;
  code: string;
  status: string;
  entityType?: 'B2B' | 'B2C';
  otpRequired?: boolean;
  driverId: string;
  scheduledAt: Date;
  notes: string | null;
  company?: string;
  companyId: string | null;
  orderId?: string | null;
  pickupRegionId?: string | null;
  editAuditLog: TripEditAuditEntry[];
  route: {
    vehicleNeeded: string;
    pickupAddress: string;
    pickupLatitude: number;
    pickupLongitude: number;
    dropAddress: string;
    destinationLatitude: number;
    destinationLongitude: number;
  } | null;
  contact?: {
    contactName: string;
    contactPhone: string;
  } | null;
  b2cDetail?: {
    customerName: string;
    customerPhone: string;
    customerEmail: string | null;
    extraContactPhone: string | null;
  } | null;
}

export interface EditPreStartTripDto {
  vehicleNeeded?: string;
  pickupAddress?: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropAddress?: string;
  dropLatitude?: number;
  dropLongitude?: number;
  driverId?: string;
  pickupRegionId?: string | null;
  contactName?: string;
  contactPhone?: string;
  customerEmail?: string | null;
  extraContactPhone?: string | null;
  scheduledAt?: Date;
  notes?: string | null;
  company?: string;
  otpRequired?: boolean;
  tripAmount?: number;
  customChecklistConfig?: Array<{
    id: string;
    label: string;
    type?: 'checkbox' | 'photo' | 'number' | 'text';
    required?: boolean;
  }> | null;
  driverMessage?: string | null;
  reason?: string;
  opsOverrideConfirm?: boolean;
}

export interface TripAmountRecord {
  id: string;
  code: string;
  status: string;
  entityType: 'B2B' | 'B2C';
  companyId: string | null;
  pickupRegionId: string | null;
  isBilledInStatement: boolean;
  isB2cInvoiced: boolean;
  editAuditLog: TripEditAuditEntry[];
  commercial: {
    tripAmount: number;
    driverSplitPercent: number;
    companySplitPercent: number;
    walletCreditAmount: number;
    companyShareAmount: number;
  } | null;
}

export interface EditTripAmountDto {
  tripAmount: number;
  reason: string;
}

export interface EditTripAmountResultDto {
  id: string;
  code: string;
  previousAmount: number;
  tripAmount: number;
  companyShareAmount: number;
  walletCreditAmount: number;
  reason: string;
  editedByAdminId: string;
  editedAt: string;
}

export interface CreateBackdatedTripDto {
  scheduledAt: Date | string;
  driverId: string;
  clientName: string;
  companyId?: string | null;
  pickupRegionId?: string | null;
  contactPersonName: string;
  contactPersonPhone: string;
  pickupAddress: string;
  dropAddress: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropLatitude?: number;
  dropLongitude?: number;
  vehicleNeeded: string;
  startOdometerReading: number;
  endOdometerReading: number;
  justification: string;
  evidencePhotos?: string[];
  tripAmount?: number;
  driverSplitPercent?: number;
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS';
}

export interface BackdatedReviewItemDto {
  id: string;
  code: string;
  status: string;
  isBackdated: boolean;
  manualEvidence: boolean;
  reviewStatus: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  creatorAdminId: string | null;
  backdatedApprovedById: string | null;
  backdatedRejectedById: string | null;
  justification: string | null;
  rejectionReason: string | null;
  evidencePhotos: string[];
  scheduledAt: string;
  startOdometerReading: number | null;
  endOdometerReading: number | null;
  odometerDistanceKm: number | null;
  vehicleNeeded: string;
  driver: {
    id: string;
    driverCode: string;
    fullName: string;
  };
  createdAt: string;
}

export interface PendingBackdatedReviewsResponseDto {
  items: BackdatedReviewItemDto[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}
