/**
 * ==============================================================================
 * Admin Orders Module Types & Contracts
 * File: admin-orders.types.ts
 *
 * Implements ADM-012 (US-032) Phone / WhatsApp Manual Order Intake.
 * Adheres strictly to GEMINI.md Clean Architecture & SOLID standards.
 * Pure domain interfaces without any @prisma/client coupling.
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';

/**
 * Order status lifecycle state enum
 */
export enum OrderStatus {
  DRAFT = 'DRAFT',
  RECEIVED = 'RECEIVED',
  ACCEPTED = 'ACCEPTED',
  ASSIGNED = 'ASSIGNED',
  ONGOING = 'ONGOING',
  DELIVERED = 'DELIVERED',
  CLOSED = 'CLOSED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
}

/**
 * Order ingestion channel source enum
 */
export enum OrderSource {
  B2B_PORTAL = 'B2B_PORTAL',
  PHONE_WHATSAPP = 'PHONE_WHATSAPP',
}

/**
 * Summary DTO of a Corporate Company client
 */
export interface AdminCompanySummaryDto {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  isActive: boolean;
  driverSplitPercent?: number;
  companySplitPercent?: number;
}

/**
 * DTO for incoming manual order intake request
 */
export interface CreateAdminOrderDto {
  companyId: string;
  source?: OrderSource;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  scheduledAt: string | Date;
  vehicleNeeded: string;
  automatic?: boolean;
  isElectric?: boolean;
  contactName: string;
  contactPhone: string;
  notes?: string | null;
  tripType?: string;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  customChecklistConfig?: Array<{ id: string; label: string; required: boolean }> | null;
  amount?: number | null;
}

export type OrderAnalyticsTimeframe = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR';

export interface OrderAnalyticsQueryDto {
  timeframe?: OrderAnalyticsTimeframe;
  startDate?: string;
  endDate?: string;
  companyId?: string;
}

export interface OrderAnalyticsBucketRecord {
  bucketTime: Date;
  completed: number;
  rejected: number;
  cancelled: number;
  pending: number;
  confirmed: number;
  total?: number;
}

export interface OrderAnalyticsCounts {
  completed: number;
  rejected: number;
  cancelled: number;
  pending: number;
  confirmed: number;
  total?: number;
}

export interface OrderAnalyticsPointDto extends OrderAnalyticsCounts {
  label: string;
  timestamp: string;
  total: number;
}

export interface OrderAnalyticsResponseDto {
  timeframe: OrderAnalyticsTimeframe;
  summary: {
    totalOrders: number;
    completedOrders: number;
    rejectedOrders: number;
    cancelledOrders: number;
    pendingOrders: number;
    confirmedOrders: number;
    fulfillmentRate: number;
    rejectionRate: number;
    cancellationRate: number;
    trendPercentage: number;
    peakPeriod: { label: string; count: number };
  };
  points: OrderAnalyticsPointDto[];
}

export interface OrderAnalyticsRange {
  startDate: Date;
  endDate: Date;
  precedingStartDate: Date;
  precedingEndDate: Date;
  timeframe: OrderAnalyticsTimeframe;
  companyId?: string;
}

/**
 * Serialized HTTP JSON Response DTO for an Admin Order
 */
export interface AdminOrderResponseDto {
  id: string;
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string;
  tripType: string;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  customChecklistConfig?: Array<{ id: string; label: string; required: boolean }> | null;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  scheduledAt: string;
  vehicleNeeded: string;
  automatic: boolean;
  isElectric: boolean;
  contactName: string;
  contactPhone: string;
  notes: string | null;
  distanceKm: number | null;
  etaMinutes: number | null;
  amount: number | null;
  fareConfirmedAt: string | null;
  fareConfirmedBy: string | null;
  fareAdjustmentNote: string | null;
  deliveryOtp: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Properties required to construct an AdminOrderEntity
 */
export interface AdminOrderProps {
  id: string;
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string;
  tripType: string;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  customChecklistConfig?: Array<{ id: string; label: string; required: boolean }> | null;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  scheduledAt: Date;
  vehicleNeeded: string;
  automatic: boolean;
  isElectric: boolean;
  contactName: string;
  contactPhone: string;
  notes: string | null;
  distanceKm: number | null;
  etaMinutes: number | null;
  amount: number | null;
  fareConfirmedAt: Date | null;
  fareConfirmedBy: string | null;
  fareAdjustmentNote: string | null;
  deliveryOtp: string | null;
  rejectionReason?: string | null;
  rejectionNotedAt?: Date | null;
  isPayrollFrozen?: boolean;
  payrollFrozenAt?: Date | null;
  payrollFrozenBy?: string | null;
  frozenDriverShare?: number | null;
  frozenCompanyShare?: number | null;
  splitPayoutAllocated?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Domain Entity encapsulating Order invariants for Admin operations
 */
export class AdminOrderEntity {
  constructor(private readonly props: AdminOrderProps) {}

  public get id(): string { return this.props.id; }
  public get code(): string { return this.props.code; }
  public get status(): OrderStatus { return this.props.status; }
  public get source(): OrderSource { return this.props.source; }
  public get companyId(): string { return this.props.companyId; }
  public get tripType(): string { return this.props.tripType; }
  public get pickupAddress(): string { return this.props.pickupAddress; }
  public get pickupLatitude(): number { return this.props.pickupLatitude; }
  public get pickupLongitude(): number { return this.props.pickupLongitude; }
  public get dropAddress(): string { return this.props.dropAddress; }
  public get dropLatitude(): number { return this.props.dropLatitude; }
  public get dropLongitude(): number { return this.props.dropLongitude; }
  public get scheduledAt(): Date { return this.props.scheduledAt; }
  public get vehicleNeeded(): string { return this.props.vehicleNeeded; }
  public get automatic(): boolean { return this.props.automatic; }
  public get isElectric(): boolean { return this.props.isElectric; }
  public get contactName(): string { return this.props.contactName; }
  public get contactPhone(): string { return this.props.contactPhone; }
  public get notes(): string | null { return this.props.notes; }
  public get distanceKm(): number | null { return this.props.distanceKm; }
  public get etaMinutes(): number | null { return this.props.etaMinutes; }
  public get amount(): number | null { return this.props.amount; }
  public get fareConfirmedAt(): Date | null { return this.props.fareConfirmedAt; }
  public get fareConfirmedBy(): string | null { return this.props.fareConfirmedBy; }
  public get fareAdjustmentNote(): string | null { return this.props.fareAdjustmentNote; }
  public get deliveryOtp(): string | null { return this.props.deliveryOtp; }
  public get rejectionReason(): string | null { return this.props.rejectionReason ?? null; }
  public get rejectionNotedAt(): Date | null { return this.props.rejectionNotedAt ?? null; }
  public get isPayrollFrozen(): boolean { return this.props.isPayrollFrozen ?? false; }
  public get payrollFrozenAt(): Date | null { return this.props.payrollFrozenAt ?? null; }
  public get payrollFrozenBy(): string | null { return this.props.payrollFrozenBy ?? null; }
  public get frozenDriverShare(): number | null { return this.props.frozenDriverShare ?? null; }
  public get frozenCompanyShare(): number | null { return this.props.frozenCompanyShare ?? null; }
  public get splitPayoutAllocated(): boolean { return this.props.splitPayoutAllocated ?? false; }
  public get createdAt(): Date { return this.props.createdAt; }
  public get updatedAt(): Date { return this.props.updatedAt; }

  /**
   * Serializes entity to clean external Response DTO without internal leaks
   */
  public toJSON(): AdminOrderResponseDto {
    return {
      id: this.props.id,
      code: this.props.code,
      status: this.props.status,
      source: this.props.source,
      companyId: this.props.companyId,
      tripType: this.props.tripType,
      pickupAddress: this.props.pickupAddress,
      pickupLatitude: this.props.pickupLatitude,
      pickupLongitude: this.props.pickupLongitude,
      dropAddress: this.props.dropAddress,
      dropLatitude: this.props.dropLatitude,
      dropLongitude: this.props.dropLongitude,
      scheduledAt: this.props.scheduledAt.toISOString(),
      vehicleNeeded: this.props.vehicleNeeded,
      automatic: this.props.automatic,
      isElectric: this.props.isElectric,
      contactName: this.props.contactName,
      contactPhone: this.props.contactPhone,
      notes: this.props.notes,
      distanceKm: this.props.distanceKm,
      etaMinutes: this.props.etaMinutes,
      amount: this.props.amount,
      fareConfirmedAt: this.props.fareConfirmedAt ? this.props.fareConfirmedAt.toISOString() : null,
      fareConfirmedBy: this.props.fareConfirmedBy,
      fareAdjustmentNote: this.props.fareAdjustmentNote,
      deliveryOtp: this.props.deliveryOtp,
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
    };
  }

  /**
   * Serializes entity to clean external AcceptedOrderResponseDto (ADM-015 / US-035)
   */
  public toAcceptedJSON(): AcceptedOrderResponseDto {
    return {
      id: this.props.id,
      code: this.props.code,
      status: this.props.status,
      amount: this.props.amount !== null ? Number(this.props.amount) : 0,
      deliveryOtp: this.props.deliveryOtp ?? '',
      fareConfirmedAt: this.props.fareConfirmedAt ? this.props.fareConfirmedAt.toISOString() : '',
      fareAdjustmentNote: this.props.fareAdjustmentNote,
    };
  }

  /**
   * Serializes entity to clean external RejectedOrderResponseDto (ADM-016 / US-036)
   */
  public toRejectedJSON(emailDispatched: boolean): RejectedOrderResponseDto {
    return {
      id: this.props.id,
      code: this.props.code,
      status: this.props.status,
      rejectionReason: this.props.rejectionReason ?? '',
      rejectionNotedAt: this.props.rejectionNotedAt
        ? this.props.rejectionNotedAt.toISOString()
        : new Date().toISOString(),
      emailDispatched,
    };
  }

  /**
   * Serializes entity to clean external AdjustedFareResponseDto (ADM-017 / US-039)
   */
  public toAdjustedFareJSON(previousAmount: number | null): AdjustedFareResponseDto {
    return {
      id: this.props.id,
      code: this.props.code,
      status: this.props.status,
      amount: this.props.amount !== null ? Number(this.props.amount) : 0,
      previousAmount: previousAmount !== null ? Number(previousAmount) : null,
      fareAdjustmentNote: this.props.fareAdjustmentNote ?? '',
      fareConfirmedAt: this.props.fareConfirmedAt ? this.props.fareConfirmedAt.toISOString() : '',
    };
  }
}

/**
 * DTO for accepting an order and confirming commercial fare (ADM-015 / US-035)
 */
export interface AcceptAdminOrderDto {
  amount: number;
  note?: string | null;
  driverId?: string | null;
}

/**
 * Data required by the repository to accept an order and record fare details
 */
export interface AcceptOrderRepoInput {
  status: OrderStatus;
  amount: number;
  deliveryOtp: string;
  fareConfirmedAt: Date;
  fareAdjustmentNote: string | null;
}

/**
 * Serialized HTTP JSON Response DTO for an accepted order (ADM-015 / US-035)
 */
export interface AcceptedOrderResponseDto {
  id: string;
  code: string;
  status: OrderStatus;
  amount: number;
  deliveryOtp: string;
  fareConfirmedAt: string;
  fareAdjustmentNote: string | null;
  trip?: DispatchedTripDetailsDto;
}

/**
 * DTO for rejecting an order with mandatory reason (ADM-016 / US-036)
 */
export interface RejectAdminOrderDto {
  reason: string;
}

/**
 * Data required by the repository to reject an order and record reason (ADM-016 / US-036)
 */
export interface RejectOrderRepoInput {
  status: OrderStatus;
  rejectionReason: string;
  rejectionNotedAt: Date;
}

/**
 * Serialized HTTP JSON Response DTO for a rejected order (ADM-016 / US-036)
 */
export interface RejectedOrderResponseDto {
  id: string;
  code: string;
  status: OrderStatus;
  rejectionReason: string;
  rejectionNotedAt: string;
  emailDispatched: boolean;
}

/**
 * DTO for adjusting an order's commercial fare prior to settlement (ADM-017 / US-039)
 */
export interface AdjustAdminOrderFareDto {
  amount: number;
  reason: string;
}

/**
 * Data required by the repository to adjust an order's fare and record audit note (ADM-017 / US-039)
 */
export interface AdjustFareRepoInput {
  amount: number;
  fareAdjustmentNote: string;
  fareConfirmedAt: Date;
}

/**
 * Serialized HTTP JSON Response DTO for adjusted commercial fare (ADM-017 / US-039)
 */
export interface AdjustedFareResponseDto {
  id: string;
  code: string;
  status: OrderStatus;
  amount: number;
  previousAmount: number | null;
  fareAdjustmentNote: string;
  fareConfirmedAt: string;
}

/**
 * DTO for directly assigning a driver and dispatching an order (ADM-018 / US-041)
 */
export interface DispatchAdminOrderDto {
  driverId: string;
  scheduledAt?: string | Date;
}

/**
 * Serialized HTTP JSON details of the initialized trip resulting from dispatch (ADM-018 / US-041)
 */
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

/**
 * Serialized HTTP JSON Response DTO for direct driver dispatch (ADM-018 / US-041)
 */
export interface DispatchOrderResponseDto {
  orderId: string;
  orderCode: string;
  orderStatus: OrderStatus;
  trip: DispatchedTripDetailsDto;
}

/**
 * Candidate driver details queried for dispatch validation (ADM-018 / US-041)
 */
export interface DispatchCandidateDriverDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  vehicleNumber: string | null;
  status: string;
  unavailableDates: Array<{ unavailableDate: Date | string }>;
  activeTrips: Array<{ id: string; status: string; scheduledAt: Date }>;
}

/**
 * Data required by the repository to atomically create a Trip from an Order (ADM-018 / US-041)
 */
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
}

/**
 * Aggregate result of atomic order dispatch returned by the repository (ADM-018 / US-041)
 */
export interface DispatchedOrderResult {
  order: AdminOrderEntity;
  trip: DispatchedTripDetailsDto;
}

/**
 * Data required by the repository to persist an order
 */
export interface CreateAdminOrderRepoInput {
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string;
  tripType: string;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  customChecklistConfig?: Array<{ id: string; label: string; required: boolean }> | null;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  scheduledAt: Date;
  vehicleNeeded: string;
  automatic: boolean;
  isElectric: boolean;
  contactName: string;
  contactPhone: string;
  notes: string | null;
  distanceKm: number | null;
  etaMinutes: number | null;
  amount: number | null;
  fareConfirmedAt: Date | null;
  deliveryOtp: string | null;
}

/**
 * SLA Urgency Badge classification for triage prioritization
 */
export type TriageSlaBadge = 'URGENT' | 'NORMAL' | 'ADVANCE';

/**
 * Summary DTO of a Corporate Company embedded in a triage order
 */
export interface TriageCompanySummaryDto {
  id: string;
  companyName: string;
  contactPerson: string;
  contactPhone: string;
}

/**
 * Vehicle selected for a triage order, when one has been specified.
 */
export interface TriageVehicleSummaryDto {
  vehicleType: string;
  fuelType: string;
  vehicleNumber: string;
  makeAndModel: string;
}

export interface TriageTripSummaryDto {
  id: string;
  code: string;
  status: string;
  driverId: string;
  driverName?: string | null;
  driverPhone?: string | null;
}

/**
 * Serialized HTTP JSON Response item for an Order in the Triage Inbox
 */
export interface TriageOrderItemDto {
  id: string;
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string;
  company: TriageCompanySummaryDto | null;
  vehicle: TriageVehicleSummaryDto | null;
  tripType: string;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  customChecklistConfig?: Array<{ id: string; label: string; required: boolean }> | null;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  scheduledAt: string | null;
  vehicleNeeded: string;
  automatic: boolean;
  isElectric: boolean;
  contactName: string;
  contactPhone: string;
  notes: string | null;
  distanceKm: number | null;
  etaMinutes: number | null;
  amount: number | null;
  fareConfirmedAt: string | null;
  deliveryOtp: string | null;
  slaBadge: TriageSlaBadge | null;
  createdAt: string;
  updatedAt: string;
  tripId?: string | null;
  trip?: TriageTripSummaryDto | null;
  driverId?: string | null;
  driverName?: string | null;
  driverPhone?: string | null;
}

/**
 * Pagination metadata for triage orders query
 */
export interface TriageOrdersPaginationDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Top-level paginated response DTO for Triage Inbox
 */
export interface TriageOrdersResponseDto {
  items: TriageOrderItemDto[];
  pagination: TriageOrdersPaginationDto;
}

/**
 * Query parameters for filtering and paginating triage orders
 */
export interface ListTriageOrdersQueryDto {
  page?: number;
  limit?: number;
  status?: 'ALL_TRIAGE' | OrderStatus;
  companyId?: string;
  vehicleNeeded?: string;
  date?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
  sort?: 'asc' | 'desc';
}

/**
 * Repository filter parameters for counting triage orders
 */
export interface CountTriageOrdersParams {
  status?: 'ALL_TRIAGE' | OrderStatus;
  companyId?: string;
  vehicleNeeded?: string;
  date?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
}

/**
 * Repository query parameters for fetching paginated triage orders
 */
export interface FindTriageOrdersParams extends CountTriageOrdersParams {
  skip: number;
  take: number;
  sort?: 'asc' | 'desc';
}

/**
 * Properties required to construct a TriageOrderEntity
 */
export interface TriageOrderProps extends AdminOrderProps {
  company: TriageCompanySummaryDto | null;
  vehicle?: TriageVehicleSummaryDto | null;
  hasScheduledAt?: boolean;
  tripId?: string | null;
  trip?: TriageTripSummaryDto | null;
  driverId?: string | null;
  driverName?: string | null;
  driverPhone?: string | null;
}

/**
 * Domain Entity encapsulating triage order invariants, SLA computation, and serialization
 */
export class TriageOrderEntity extends AdminOrderEntity {
  constructor(private readonly triageProps: TriageOrderProps) {
    super(triageProps);
  }

  public get company(): TriageCompanySummaryDto | null {
    return this.triageProps.company;
  }

  public get vehicle(): TriageVehicleSummaryDto | null {
    return this.triageProps.vehicle ?? null;
  }

  public get tripId(): string | null {
    return this.triageProps.tripId ?? null;
  }

  public get trip(): TriageTripSummaryDto | null {
    return this.triageProps.trip ?? null;
  }

  public get driverId(): string | null {
    return this.triageProps.driverId ?? null;
  }

  public get driverName(): string | null {
    return this.triageProps.driverName ?? null;
  }

  public get driverPhone(): string | null {
    return this.triageProps.driverPhone ?? null;
  }

  /**
   * Computes the SLA urgency badge relative to a reference timestamp (default: now)
   * - URGENT: scheduledAt <= 2h from now (including past due / immediate)
   * - NORMAL: scheduledAt between 2h and 24h from now
   * - ADVANCE: scheduledAt > 24h from now
   */
  public computeSla(now: Date = new Date()): TriageSlaBadge {
    const diffMs = this.scheduledAt.getTime() - now.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);

    if (diffHours <= 2) {
      return 'URGENT';
    }
    if (diffHours <= 24) {
      return 'NORMAL';
    }
    return 'ADVANCE';
  }

  /**
   * Serializes entity to clean external TriageOrderItemDto without internal leaks
   */
  public toTriageJSON(now: Date = new Date()): TriageOrderItemDto {
    const base = this.toJSON();
    return {
      id: base.id,
      code: base.code,
      status: base.status,
      source: base.source,
      companyId: base.companyId,
      company: this.triageProps.company,
      vehicle: this.triageProps.vehicle ?? null,
      tripType: base.tripType,
      pickupAddress: base.pickupAddress,
      pickupLatitude: base.pickupLatitude,
      pickupLongitude: base.pickupLongitude,
      dropAddress: base.dropAddress,
      dropLatitude: base.dropLatitude,
      dropLongitude: base.dropLongitude,
      scheduledAt: this.triageProps.hasScheduledAt === false ? null : base.scheduledAt,
      vehicleNeeded: base.vehicleNeeded,
      automatic: base.automatic,
      isElectric: base.isElectric,
      contactName: base.contactName,
      contactPhone: base.contactPhone,
      notes: base.notes,
      distanceKm: base.distanceKm,
      etaMinutes: base.etaMinutes,
      amount: base.amount,
      fareConfirmedAt: base.fareConfirmedAt,
      deliveryOtp: base.deliveryOtp,
      slaBadge: this.triageProps.hasScheduledAt === false ? null : this.computeSla(now),
      createdAt: base.createdAt,
      updatedAt: base.updatedAt,
      tripId: this.triageProps.tripId ?? null,
      trip: this.triageProps.trip ?? null,
      driverId: this.triageProps.driverId ?? null,
      driverName: this.triageProps.driverName ?? null,
      driverPhone: this.triageProps.driverPhone ?? null,
    };
  }
}

/**
 * Corporate company details embedded in order details inspection
 */
export interface AdminOrderDetailCompanyDto {
  id: string;
  companyName: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
}

/**
 * Associated Trip details embedded in order details inspection
 */
export interface AdminOrderDetailTripDto {
  id: string;
  code: string;
  status: string;
  driverId: string;
  driverName: string;
  driverPhone: string;
  vehicleNumber: string | null;
  scheduledAt: string;
  startedAt: string | null;
  completedAt: string | null;
  notes?: string | null;
  dropOtp?: string | null;
}

/**
 * Serialized HTTP JSON Response DTO for full Order Details inspection (ADM-014 / US-034)
 */
export interface AdminOrderDetailDto
  extends Omit<
    AdminOrderResponseDto,
    'vehicleNeeded' | 'automatic' | 'isElectric' | 'contactName' | 'contactPhone'
  > {
  company: AdminOrderDetailCompanyDto | null;
  vehicle: TriageVehicleSummaryDto | null;
  trip: AdminOrderDetailTripDto | null;
  cancellationFee: number | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  cancelledBy: string | null;
  rejectionReason: string | null;
  rejectionNotedAt: string | null;
}

/**
 * Candidate driver suggested for manual/auto dispatch match
 */
export interface SuggestedDriverDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  zone: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
  activeTripsCount: number;
}

/**
 * Top-level response envelope for GET /api/v1/admin/orders/:id
 */
export interface OrderDetailsWithSuggestionsDto {
  order: AdminOrderDetailDto;
  suggestedDrivers: SuggestedDriverDto[];
}

/**
 * Parameters for finding matching drivers
 */
export interface FindMatchingDriversParams {
  vehicleNeeded: string;
  scheduledAt: Date | null;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
}

/**
 * Properties required to construct an AdminOrderDetailEntity
 */
export interface AdminOrderDetailProps extends AdminOrderProps {
  company: AdminOrderDetailCompanyDto | null;
  vehicle?: TriageVehicleSummaryDto | null;
  trip: AdminOrderDetailTripDto | null;
  cancellationFee?: number | null;
  cancellationReason?: string | null;
  cancelledAt?: Date | null;
  cancelledBy?: string | null;
  rejectionReason?: string | null;
  rejectionNotedAt?: Date | null;
}

/**
 * Domain entity encapsulating full order details with company, trip, and lifecycle auditing
 */
export class AdminOrderDetailEntity extends AdminOrderEntity {
  constructor(private readonly detailProps: AdminOrderDetailProps) {
    super(detailProps);
  }

  public get company(): AdminOrderDetailCompanyDto | null {
    return this.detailProps.company;
  }

  public get trip(): AdminOrderDetailTripDto | null {
    return this.detailProps.trip;
  }

  public get vehicle(): TriageVehicleSummaryDto | null {
    return this.detailProps.vehicle ?? null;
  }

  public get cancellationFee(): number | null {
    return this.detailProps.cancellationFee ?? null;
  }

  public get cancellationReason(): string | null {
    return this.detailProps.cancellationReason ?? null;
  }

  public get cancelledAt(): Date | null {
    return this.detailProps.cancelledAt ?? null;
  }

  public get cancelledBy(): string | null {
    return this.detailProps.cancelledBy ?? null;
  }

  public get rejectionReason(): string | null {
    return this.detailProps.rejectionReason ?? null;
  }

  public get rejectionNotedAt(): Date | null {
    return this.detailProps.rejectionNotedAt ?? null;
  }

  /**
   * Serializes entity to clean external AdminOrderDetailDto without internal leaks
   */
  public toDetailJSON(): AdminOrderDetailDto {
    const {
      vehicleNeeded: _vehicleNeeded,
      automatic: _automatic,
      isElectric: _isElectric,
      contactName: _contactName,
      contactPhone: _contactPhone,
      ...base
    } = this.toJSON();

    return {
      ...base,
      company: this.detailProps.company,
      vehicle: this.vehicle,
      trip: this.detailProps.trip,
      cancellationFee: this.cancellationFee,
      cancellationReason: this.cancellationReason,
      cancelledAt: this.cancelledAt ? this.cancelledAt.toISOString() : null,
      cancelledBy: this.cancelledBy,
      rejectionReason: this.rejectionReason,
      rejectionNotedAt: this.rejectionNotedAt ? this.rejectionNotedAt.toISOString() : null,
    };
  }
}

/**
 * DTO for reassigning a driver to an assigned trip (ADM-019 / US-042)
 */
export interface ReassignTripDto {
  newDriverId: string;
  reason: string;
}

/**
 * Driver summary details returned upon trip reassignment (ADM-019 / US-042)
 */
export interface ReassignedTripDriverDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  vehicleNumber: string | null;
}

/**
 * Serialized HTTP JSON Response DTO for trip driver reassignment (ADM-019 / US-042)
 */
export interface ReassignedTripResponseDto {
  tripId: string;
  tripCode: string;
  orderId: string | null;
  status: string;
  previousDriverId: string;
  newDriver: ReassignedTripDriverDto;
  reassignmentReason: string;
  reassignedAt: string;
}

/**
 * Data required by the repository to persist trip reassignment and append audit note (ADM-019 / US-042)
 */
export interface ReassignTripRepoInput {
  newDriverId: string;
  auditNote: string;
}

/**
 * Properties required to construct an AdminTripEntity (ADM-019 / US-042)
 */
export interface AdminTripProps {
  id: string;
  code: string;
  orderId: string | null;
  driverId: string;
  status: string;
  scheduledAt: Date;
  notes?: string | null;
  closureNote?: string | null;
  startedAt?: Date | null;
  endedAt?: Date | null;
}

/**
 * Domain entity encapsulating Trip invariants for administrative reassignment (ADM-019 / US-042)
 */
export class AdminTripEntity {
  constructor(private readonly tripProps: AdminTripProps) {}

  public get id(): string { return this.tripProps.id; }
  public get code(): string { return this.tripProps.code; }
  public get orderId(): string | null { return this.tripProps.orderId; }
  public get driverId(): string { return this.tripProps.driverId; }
  public get status(): string { return this.tripProps.status; }
  public get scheduledAt(): Date { return this.tripProps.scheduledAt; }
  public get notes(): string | null { return this.tripProps.notes ?? null; }
  public get closureNote(): string | null { return this.tripProps.closureNote ?? null; }
  public get startedAt(): Date | null { return this.tripProps.startedAt ?? null; }
  public get endedAt(): Date | null { return this.tripProps.endedAt ?? null; }
}

/**
 * Abstract Repository interface for Admin Orders (Dependency Inversion)
 */
export interface IAdminOrdersRepository {
  getOrderAnalyticsBuckets(range: OrderAnalyticsRange): Promise<OrderAnalyticsBucketRecord[]>;
  getOrderAnalyticsCounts(startDate: Date, endDate: Date, companyId?: string): Promise<OrderAnalyticsCounts>;
  findCompanyById(companyId: string): Promise<AdminCompanySummaryDto | null>;
  createOrder(data: CreateAdminOrderRepoInput): Promise<AdminOrderEntity>;
  existsByCode(code: string): Promise<boolean>;
  findTriageOrders(params: FindTriageOrdersParams): Promise<TriageOrderEntity[]>;
  countTriageOrders(params: CountTriageOrdersParams): Promise<number>;
  findOrderDetailsById(orderId: string): Promise<AdminOrderDetailEntity | null>;
  findOrderById(orderId: string): Promise<AdminOrderEntity | null>;
  acceptOrder(orderId: string, data: AcceptOrderRepoInput): Promise<AdminOrderEntity>;
  rejectOrder(orderId: string, data: RejectOrderRepoInput): Promise<AdminOrderEntity>;
  adjustFare(orderId: string, data: AdjustFareRepoInput): Promise<AdminOrderEntity>;
  findMatchingDriversForOrder(params: {
    vehicleNeeded: string;
    scheduledAt: Date | null;
    pickupLatitude?: number | null;
    pickupLongitude?: number | null;
  }): Promise<SuggestedDriverDto[]>;
  findDriverForDispatch(driverId: string): Promise<DispatchCandidateDriverDto | null>;
  atomicDispatchOrder(
    orderId: string,
    input: CreateTripFromOrderRepoInput
  ): Promise<DispatchedOrderResult>;
  findTripById(tripId: string): Promise<AdminTripEntity | null>;
  reassignTripDriver(
    tripId: string,
    input: ReassignTripRepoInput
  ): Promise<{ trip: AdminTripEntity; newDriver: ReassignedTripDriverDto }>;
  findOrderAttemptTree(orderId: string): Promise<OrderAttemptTreeDbRecord | null>;
  findOrderRecoveryTree(orderId: string): Promise<OrderRecoveryTreeDbRecord | null>;
  regenerateOrderOtp(orderId: string, input: RegenerateOrderOtpRepoInput): Promise<RegenerateOrderOtpResult>;
  overrideOtpLockout(orderId: string, input: OverrideOtpLockoutRepoInput): Promise<OverrideOtpLockoutResult>;
  findOrderForPayrollFreeze(orderId: string): Promise<OrderPayrollFreezeDbRecord | null>;
  freezeOrderPayroll(orderId: string, input: FreezeOrderPayrollRepoInput): Promise<FreezeOrderPayrollResult>;
  findOrderForSplitPayout(orderId: string): Promise<OrderSplitPayoutDbRecord | null>;
  allocateSplitPayout(orderId: string, input: SplitPayoutRepoInput): Promise<SplitPayoutResponseDto>;
  createDirectTrip(
    dto: CreateDirectTripDto,
    driver: { id: string; fullName: string; phone: string; vehicleNumber?: string | null },
    dropOtp: string,
    distanceKm: number,
    etaMinutes: number
  ): Promise<DirectTripResponseDto>;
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
  createdAt: string;
  updatedAt: string;
}

/**
 * Geographical coordinates for order attempt events (ADM-022 / US-052)
 */
export interface OrderAttemptCoordinatesDto {
  latitude: number;
  longitude: number;
}

/**
 * Sanitized driver DTO for execution attempt nodes (ADM-022 / US-052)
 */
export interface OrderAttemptDriverDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  vehicleNumber?: string | null;
}

/**
 * Sanitized vehicle DTO for execution attempt nodes (ADM-022 / US-052)
 */
export interface OrderAttemptVehicleDto {
  id: string;
  registrationNumber: string;
  makeAndModel: string;
}

/**
 * Chronological lifecycle or parsed event in an execution attempt (ADM-022 / US-052)
 */
export interface OrderAttemptEventDto {
  type: string;
  timestamp: string;
  description: string;
  metadata?: Record<string, unknown> | null;
  coordinates?: OrderAttemptCoordinatesDto | null;
}

/**
 * Single execution attempt node in the order attempt tree (ADM-022 / US-052)
 */
export interface OrderExecutionAttemptNodeDto {
  attemptNumber: number;
  tripId: string;
  tripCode: string;
  status: string;
  outcome?: string | null;
  driver: OrderAttemptDriverDto;
  vehicle?: OrderAttemptVehicleDto | null;
  scheduledAt: string;
  startedAt?: string | null;
  endedAt?: string | null;
  events: OrderAttemptEventDto[];
  concerns?: Array<{
    id: string;
    type: string;
    reason: string;
    description: string;
    status: string;
    createdAt: string;
    coordinates?: OrderAttemptCoordinatesDto | null;
  }>;
}

/**
 * Full serialized HTTP response DTO for GET /api/v1/admin/orders/:id/attempts (ADM-022 / US-052)
 */
export interface OrderAttemptTreeResponseDto {
  orderId: string;
  orderCode: string;
  orderStatus: string;
  companyName: string | null;
  pickupAddress: string | null;
  dropAddress: string | null;
  totalAttempts: number;
  progression: string;
  attempts: OrderExecutionAttemptNodeDto[];
}

/**
 * Repository return type for order attempt tree reconstruction (ADM-022 / US-052)
 */
export interface OrderAttemptTreeDbRecord {
  id: string;
  code: string;
  status: string;
  createdAt: Date;
  scheduledAt: Date | null;
  pickupAddress?: string | null;
  dropAddress?: string | null;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  dropLatitude?: number | null;
  dropLongitude?: number | null;
  vehicleId?: string | null;
  vehicle?: {
    id: string;
    registrationNumber: string;
    makeAndModel: string;
  } | null;
  company?: {
    id: string;
    companyName: string;
  } | null;
  trip?: {
    id: string;
    code: string;
    status: string;
    outcome?: string | null;
    driverId: string;
    driver: {
      id: string;
      driverCode: string;
      fullName: string;
      phone: string;
      vehicleNumber?: string | null;
    };
    scheduledAt: Date;
    startedAt?: Date | null;
    completedAt?: Date | null;
    endedAt?: Date | null;
    startLatitude?: number | null;
    startLongitude?: number | null;
    endLatitude?: number | null;
    endLongitude?: number | null;
    notes?: string | null;
    closureNote?: string | null;
    concerns?: Array<{
      id: string;
      type: string;
      reason: string;
      description: string;
      status: string;
      createdAt: Date;
      latitude?: number | null;
      longitude?: number | null;
    }>;
  } | null;
  trips?: Array<{
    id: string;
    code: string;
    status: string;
    outcome?: string | null;
    driverId: string;
    driver: {
      id: string;
      driverCode: string;
      fullName: string;
      phone: string;
      vehicleNumber?: string | null;
    };
    scheduledAt: Date;
    startedAt?: Date | null;
    completedAt?: Date | null;
    endedAt?: Date | null;
    startLatitude?: number | null;
    startLongitude?: number | null;
    endLatitude?: number | null;
    endLongitude?: number | null;
    notes?: string | null;
    closureNote?: string | null;
    concerns?: Array<{
      id: string;
      type: string;
      reason: string;
      description: string;
      status: string;
      createdAt: Date;
      latitude?: number | null;
      longitude?: number | null;
    }>;
  }>;
}

/**
 * Abstract Service interface for Admin Orders (Dependency Inversion)
 */
export interface IAdminOrdersService {
  getOrderAnalytics(query: OrderAnalyticsQueryDto, now?: Date): Promise<OrderAnalyticsResponseDto>;
  createOrder(dto: CreateAdminOrderDto): Promise<AdminOrderResponseDto>;
  getTriageOrders(query: ListTriageOrdersQueryDto, now?: Date): Promise<TriageOrdersResponseDto>;
  getOrderDetailsWithSuggestions(orderId: string): Promise<OrderDetailsWithSuggestionsDto>;
  acceptOrder(orderId: string, dto: AcceptAdminOrderDto): Promise<AcceptedOrderResponseDto>;
  rejectOrder(orderId: string, dto: RejectAdminOrderDto): Promise<RejectedOrderResponseDto>;
  adjustFare(orderId: string, dto: AdjustAdminOrderFareDto): Promise<AdjustedFareResponseDto>;
  dispatchOrder(orderId: string, dto: DispatchAdminOrderDto): Promise<DispatchOrderResponseDto>;
  reassignTrip(tripId: string, dto: ReassignTripDto): Promise<ReassignedTripResponseDto>;
  getOrderAttemptTree(orderId: string): Promise<OrderAttemptTreeResponseDto>;
  getOrderRecoveryTree(orderId: string): Promise<OrderRecoveryTreeResponseDto>;
  regenerateOrderOtp(orderId: string, dto: RegenerateOrderOtpDto, adminId: string): Promise<RegenerateOrderOtpResponseDto>;
  overrideOtpLockout(orderId: string, dto: OverrideOtpLockoutDto, adminId: string): Promise<OverrideOtpLockoutResponseDto>;
  freezeOrderPayroll(orderId: string, dto: FreezeOrderPayrollDto, adminId: string): Promise<FreezeOrderPayrollResponseDto>;
  allocateSplitPayout(orderId: string, dto: SplitPayoutDto, adminId: string): Promise<SplitPayoutResponseDto>;
  createDirectTrip(dto: CreateDirectTripDto): Promise<DirectTripResponseDto>;
}

/**
 * Abstract Controller interface for Admin Orders (Dependency Inversion)
 */
export interface IAdminOrdersController {
  getOrderAnalytics(req: Request, res: Response, next: NextFunction): Promise<void>;
  createOrder(req: Request, res: Response, next: NextFunction): Promise<void>;
  getTriageOrders(req: Request, res: Response, next: NextFunction): Promise<void>;
  getOrderDetails(req: Request, res: Response, next: NextFunction): Promise<void>;
  acceptOrder(req: Request, res: Response, next: NextFunction): Promise<void>;
  rejectOrder(req: Request, res: Response, next: NextFunction): Promise<void>;
  adjustFare(req: Request, res: Response, next: NextFunction): Promise<void>;
  dispatchOrder(req: Request, res: Response, next: NextFunction): Promise<void>;
  reassignTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
  createDirectTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
  getOrderAttemptTree(req: Request, res: Response, next: NextFunction): Promise<void>;
  getRecoveryTree(req: Request, res: Response, next: NextFunction): Promise<void>;
  regenerateOrderOtp(req: Request, res: Response, next: NextFunction): Promise<void>;
  overrideOtpLockout(req: Request, res: Response, next: NextFunction): Promise<void>;
  freezeOrderPayroll(req: Request, res: Response, next: NextFunction): Promise<void>;
  allocateSplitPayout(req: Request, res: Response, next: NextFunction): Promise<void>;
}




/**
 * Incoming DTO for Delivery OTP Invalidation and Re-issuance (ADM-024 / US-059)
 */
export interface RegenerateOrderOtpDto {
  reason: string;
  notes?: string | null;
}

/**
 * Repository input for atomic OTP regeneration & audit persistence
 */
export interface RegenerateOrderOtpRepoInput {
  newOtp: string;
  adminId: string;
  reason: string;
  notes?: string | null;
  auditEntry: string;
  regeneratedAt: Date;
}

/**
 * Database result returned by repository upon atomic OTP regeneration
 */
export interface RegenerateOrderOtpResult {
  orderId: string;
  orderCode: string;
  deliveryOtp: string;
  previousOtpInvalidated: boolean;
  regeneratedAt: string;
  regeneratedBy: string;
  reason: string;
  tripId: string | null;
  tripCode: string | null;
}

/**
 * Sanitized JSON Response DTO returned to caller for POST /api/v1/admin/orders/:id/otp/regenerate
 */
export interface RegenerateOrderOtpResponseDto {
  orderId: string;
  orderCode: string;
  deliveryOtp: string;
  previousOtpInvalidated: boolean;
  regeneratedAt: string;
  regeneratedBy: string;
  reason: string;
  tripId: string | null;
  tripCode: string | null;
}

/**
 * Incoming DTO for Consignee Telephone Identity Verification & OTP Lockout Emergency Override (ADM-025 / US-061)
 */
export interface OverrideOtpLockoutDto {
  telephoneVerified: boolean;
  receiverPhone: string;
  ticketReference?: string | null;
  notes: string;
}

/**
 * Repository input for atomic OTP lockout override & audit persistence
 */
export interface OverrideOtpLockoutRepoInput {
  adminId: string;
  receiverPhone: string;
  ticketReference?: string | null;
  notes: string;
  auditEntry: string;
  overriddenAt: Date;
}

/**
 * Database result returned by repository upon atomic OTP lockout override
 */
export interface OverrideOtpLockoutResult {
  orderId: string;
  orderCode: string;
  lockoutOverridden: boolean;
  telephoneVerified: boolean;
  receiverPhone: string;
  ticketReference: string | null;
  overriddenAt: string;
  overriddenBy: string;
  tripId: string | null;
  tripCode: string | null;
}

/**
 * Sanitized JSON Response DTO returned to caller for POST /api/v1/admin/orders/:id/otp/override-lockout
 */
export interface OverrideOtpLockoutResponseDto {
  orderId: string;
  orderCode: string;
  lockoutOverridden: boolean;
  telephoneVerified: boolean;
  receiverPhone: string;
  ticketReference: string | null;
  overriddenAt: string;
  overriddenBy: string;
  tripId: string | null;
  tripCode: string | null;
}

/**
 * Sanitized driver DTO for recovery tree nodes (ADM-030 / US-067)
 */
export interface RecoveryTreeDriverDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  vehicleNumber?: string | null;
}

/**
 * Interruption and rescue requirement details for a trip node (ADM-030 / US-067)
 */
export interface RecoveryTreeInterruptionDto {
  interruptedAt: string | null;
  reason: string | null;
  requiresRescueDriver: boolean;
  strandedCoordinates: {
    latitude: number;
    longitude: number;
  } | null;
  dispositionCode?: string | null;
  cargoStatus?: string | null;
}

/**
 * Concern raised during a trip in the recovery lifecycle (ADM-030 / US-067)
 */
export interface RecoveryTreeConcernDto {
  id: string;
  type: string;
  reason: string;
  description: string;
  status: string;
  createdAt: string;
  coordinates?: {
    latitude: number;
    longitude: number;
  } | null;
}

/**
 * Recursive tree node representing an execution/rescue trip (ADM-030 / US-067)
 */
export interface RecoveryTreeNodeDto {
  tripId: string;
  tripCode: string;
  status: string;
  outcome?: string | null;
  isRescueTrip: boolean;
  parentTripId?: string | null;
  driver: RecoveryTreeDriverDto;
  scheduledAt: string;
  startedAt?: string | null;
  endedAt?: string | null;
  interruption?: RecoveryTreeInterruptionDto | null;
  concerns: RecoveryTreeConcernDto[];
  childRescueTrips: RecoveryTreeNodeDto[];
}

/**
 * Chronological lifecycle event across the entire recovery lifecycle (ADM-030 / US-067)
 */
export interface RecoveryTimelineEventDto {
  type: string;
  timestamp: string;
  tripCode?: string | null;
  description: string;
  metadata?: Record<string, unknown> | null;
  coordinates?: {
    latitude: number;
    longitude: number;
  } | null;
}

/**
 * Operational resolution classification of the recovery tree (ADM-030 / US-067)
 */
export type RecoveryResolutionStatus =
  | 'UNINTERRUPTED'
  | 'RECOVERED'
  | 'IN_RESCUE'
  | 'FAILED'
  | 'CANCELLED';

/**
 * Full serialized HTTP response DTO for GET /api/v1/admin/orders/:id/recovery-tree (ADM-030 / US-067)
 */
export interface OrderRecoveryTreeResponseDto {
  orderId: string;
  orderCode: string;
  orderStatus: string;
  companyName: string | null;
  pickupAddress: string | null;
  dropAddress: string | null;
  totalTrips: number;
  totalInterruptions: number;
  hasActiveRescue: boolean;
  isRecovered: boolean;
  resolutionStatus: RecoveryResolutionStatus;
  finalDeliveryTripCode: string | null;
  visualProgression: string;
  summary: string;
  rootTrip: RecoveryTreeNodeDto | null;
  timeline: RecoveryTimelineEventDto[];
}

/**
 * Database trip record including driver, concerns, and interruption fields (ADM-030 / US-067)
 */
export interface OrderRecoveryTreeDbTripRecord {
  id: string;
  code: string;
  status: string;
  outcome?: string | null;
  driverId: string;
  parentTripId?: string | null;
  scheduledAt: Date;
  startedAt?: Date | null;
  completedAt?: Date | null;
  endedAt?: Date | null;
  startLatitude?: number | null;
  startLongitude?: number | null;
  endLatitude?: number | null;
  endLongitude?: number | null;
  strandedLatitude?: number | null;
  strandedLongitude?: number | null;
  requiresRescueDriver?: boolean;
  interruptionReason?: string | null;
  interruptedAt?: Date | null;
  dispositionCode?: string | null;
  cargoStatus?: string | null;
  notes?: string | null;
  closureNote?: string | null;
  driver: {
    id: string;
    driverCode: string;
    fullName: string;
    phone: string;
    vehicleNumber?: string | null;
  };
  concerns?: Array<{
    id: string;
    type: string;
    reason: string;
    description: string;
    status: string;
    createdAt: Date;
    latitude?: number | null;
    longitude?: number | null;
  }>;
}

/**
 * Repository return type for order recovery tree reconstruction (ADM-030 / US-067)
 */
export interface OrderRecoveryTreeDbRecord {
  id: string;
  code: string;
  status: string;
  createdAt: Date;
  scheduledAt?: Date | null;
  pickupAddress?: string | null;
  dropAddress?: string | null;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  dropLatitude?: number | null;
  dropLongitude?: number | null;
  company?: {
    id: string;
    companyName: string;
  } | null;
  vehicle?: {
    id: string;
    registrationNumber: string;
    makeAndModel: string;
  } | null;
  rootTrip: OrderRecoveryTreeDbTripRecord | null;
  allTrips: OrderRecoveryTreeDbTripRecord[];
}


/**
 * Incoming DTO for freezing commercial order amount & revenue snapshot for payroll (ADM-031 / US-068)
 */
export interface FreezeOrderPayrollDto {
  notes?: string | null;
}

/**
 * Serialized HTTP JSON Response DTO for payroll freeze operation (ADM-031 / US-068)
 */
export interface FreezeOrderPayrollResponseDto {
  orderId: string;
  orderCode: string;
  orderStatus: OrderStatus;
  amount: number;
  driverSplitPercent: number;
  companySplitPercent: number;
  frozenDriverShare: number;
  frozenCompanyShare: number;
  isPayrollFrozen: boolean;
  payrollFrozenAt: string;
  payrollFrozenBy: string;
  notes: string | null;
}

/**
 * Database record returned for payroll freeze validation (ADM-031 / US-068)
 */
export interface OrderPayrollFreezeDbRecord {
  id: string;
  code: string;
  status: OrderStatus;
  amount: number | null;
  isPayrollFrozen: boolean;
  payrollFrozenAt: Date | null;
  payrollFrozenBy: string | null;
  frozenDriverShare: number | null;
  frozenCompanyShare: number | null;
  splitPayoutAllocated: boolean;
  notes: string | null;
  company: {
    id: string;
    companyName: string;
    driverSplitPercent: number;
    companySplitPercent: number;
  } | null;
}

/**
 * Repository input for atomic order payroll freeze & revenue snapshot persistence (ADM-031 / US-068)
 */
export interface FreezeOrderPayrollRepoInput {
  adminId: string;
  frozenDriverShare: number;
  frozenCompanyShare: number;
  frozenAt: Date;
  auditNote: string;
}

/**
 * Database result returned by repository upon atomic payroll freeze (ADM-031 / US-068)
 */
export interface FreezeOrderPayrollResult {
  orderId: string;
  orderCode: string;
  orderStatus: OrderStatus;
  amount: number;
  driverSplitPercent: number;
  companySplitPercent: number;
  frozenDriverShare: number;
  frozenCompanyShare: number;
  isPayrollFrozen: boolean;
  payrollFrozenAt: string;
  payrollFrozenBy: string;
  notes: string | null;
}

/**
 * Item in the incoming split payout allocation request (ADM-032 / US-071)
 */
export interface SplitPayoutAllocationItemDto {
  driverId: string;
  tripId: string;
  amount: number;
  notes?: string | null;
}

/**
 * Incoming request body DTO for multi-driver interrupted trip payout pool allocation desk (ADM-032 / US-071)
 */
export interface SplitPayoutDto {
  allocations: SplitPayoutAllocationItemDto[];
  notes?: string | null;
}

/**
 * Detailed individual payout allocation result item in the response (ADM-032 / US-071)
 */
export interface SplitPayoutAllocationResultItemDto {
  driverId: string;
  driverCode: string;
  driverName: string;
  tripId: string;
  tripCode: string;
  amount: number;
  payoutStatus: string;
  payoutCreditedAt: string;
  notes?: string | null;
}

/**
 * Serialized HTTP JSON Response DTO for split payout pool allocation (ADM-032 / US-071)
 */
export interface SplitPayoutResponseDto {
  orderId: string;
  orderCode: string;
  orderStatus: OrderStatus;
  frozenDriverShare: number;
  totalAllocated: number;
  splitPayoutAllocated: boolean;
  allocatedAt: string;
  allocatedBy: string;
  allocations: SplitPayoutAllocationResultItemDto[];
  notes: string | null;
}

/**
 * Database record for a trip participating in split payout (ADM-032 / US-071)
 */
export interface OrderSplitPayoutTripDbRecord {
  id: string;
  code: string;
  driverId: string;
  parentTripId?: string | null;
  status: string;
  completedAt?: Date | null;
  walletCreditAmount?: number | null;
  payoutStatus?: string | null;
  notes?: string | null;
  closureNote?: string | null;
  driver: {
    id: string;
    driverCode: string;
    fullName: string;
  };
}

/**
 * Database record returned for split payout validation and tree lineage check (ADM-032 / US-071)
 */
export interface OrderSplitPayoutDbRecord {
  id: string;
  code: string;
  status: OrderStatus;
  isPayrollFrozen: boolean;
  splitPayoutAllocated: boolean;
  frozenDriverShare: number | null;
  frozenCompanyShare: number | null;
  notes: string | null;
  fareAdjustmentNote: string | null;
  rootTrip: OrderSplitPayoutTripDbRecord | null;
  allTrips: OrderSplitPayoutTripDbRecord[];
}

/**
 * Repository input item for an individual trip payout update (ADM-032 / US-071)
 */
export interface SplitPayoutAllocationRepoItem {
  tripId: string;
  driverId: string;
  amount: number;
  closureNote: string;
  setCompletedAt?: boolean;
  notes?: string | null;
}

/**
 * Repository input for atomic split payout pool allocation persistence (ADM-032 / US-071)
 */
export interface SplitPayoutRepoInput {
  adminId: string;
  allocatedAt: Date;
  auditNote: string;
  allocations: SplitPayoutAllocationRepoItem[];
}
