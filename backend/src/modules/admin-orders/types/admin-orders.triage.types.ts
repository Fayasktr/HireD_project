import {
  AdminOrderEntity,
  AdminOrderProps,
  AdminOrderResponseDto,
  OrderSource,
  OrderStatus,
} from './admin-orders.analytics.types.js';

export type TriageSlaBadge = 'URGENT' | 'NORMAL' | 'ADVANCE';

export interface TriageCompanySummaryDto {
  id: string;
  companyName: string;
  contactPerson: string;
  contactPhone: string;
}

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

export interface TriageOrderItemDto {
  id: string;
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string;
  company: TriageCompanySummaryDto | null;
  vehicle: TriageVehicleSummaryDto | null;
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
  estimatedAmount?: number | null;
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

export interface TriageOrdersPaginationDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface TriageOrdersResponseDto {
  items: TriageOrderItemDto[];
  pagination: TriageOrdersPaginationDto;
}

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
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP';
  regionId?: string;
  regionIds?: string[];
  includeCompleted?: boolean;
  isBackdated?: boolean;
  hasDiscrepancy?: boolean;
  isDiscrepancyHeld?: boolean;
  sort?: 'asc' | 'desc';
}

export interface CountTriageOrdersParams {
  status?: 'ALL_TRIAGE' | OrderStatus;
  companyId?: string;
  vehicleNeeded?: string;
  date?: string;
  fromDate?: string;
  toDate?: string;
  search?: string;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP';
  regionId?: string;
  regionIds?: string[];
  includeCompleted?: boolean;
  isBackdated?: boolean;
  hasDiscrepancy?: boolean;
  isDiscrepancyHeld?: boolean;
}

export interface FindTriageOrdersParams extends CountTriageOrdersParams {
  skip: number;
  take: number;
  sort?: 'asc' | 'desc';
}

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

export class TriageOrderEntity extends AdminOrderEntity {
  constructor(private readonly triageProps: TriageOrderProps) {
    super(triageProps);
  }

  public get company(): TriageCompanySummaryDto | null { return this.triageProps.company; }
  public get vehicle(): TriageVehicleSummaryDto | null { return this.triageProps.vehicle ?? null; }
  public get tripId(): string | null { return this.triageProps.tripId ?? null; }
  public get trip(): TriageTripSummaryDto | null { return this.triageProps.trip ?? null; }
  public get driverId(): string | null { return this.triageProps.driverId ?? null; }
  public get driverName(): string | null { return this.triageProps.driverName ?? null; }
  public get driverPhone(): string | null { return this.triageProps.driverPhone ?? null; }

  public computeSla(now: Date = new Date()): TriageSlaBadge {
    const diffHours = (this.scheduledAt.getTime() - now.getTime()) / (1000 * 60 * 60);
    if (diffHours <= 2) return 'URGENT';
    if (diffHours <= 24) return 'NORMAL';
    return 'ADVANCE';
  }

  public toTriageJSON(now: Date = new Date()): TriageOrderItemDto {
    const base = this.toJSON();
    return {
      ...base,
      company: this.triageProps.company,
      vehicle: this.triageProps.vehicle ?? null,
      scheduledAt: this.triageProps.hasScheduledAt === false ? null : base.scheduledAt,
      slaBadge: this.triageProps.hasScheduledAt === false ? null : this.computeSla(now),
      tripId: this.triageProps.tripId ?? null,
      trip: this.triageProps.trip ?? null,
      driverId: this.triageProps.driverId ?? null,
      driverName: this.triageProps.driverName ?? null,
      driverPhone: this.triageProps.driverPhone ?? null,
    };
  }
}

export interface AdminOrderDetailCompanyDto {
  id: string;
  companyName: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
}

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

export interface AdminOrderDetailDto
  extends Omit<
    AdminOrderResponseDto,
    'vehicleNeeded' | 'automatic' | 'isElectric' | 'contactName' | 'contactPhone'
  > {
  company: AdminOrderDetailCompanyDto | null;
  vehicle: TriageVehicleSummaryDto | null;
  secondaryVehicle: TriageVehicleSummaryDto | null;
  trip: AdminOrderDetailTripDto | null;
  cancellationFee: number | null;
  cancellationReason: string | null;
  cancelledAt: string | null;
  cancelledBy: string | null;
  rejectionReason: string | null;
  rejectionNotedAt: string | null;
}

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
  availabilityStatus?: 'AVAILABLE' | 'LEAVE_PENDING' | 'NOT_MARKED';
}

export interface OrderDetailsWithSuggestionsDto {
  order: AdminOrderDetailDto;
  suggestedDrivers: SuggestedDriverDto[];
}

export interface FindMatchingDriversParams {
  vehicleNeeded: string;
  scheduledAt: Date | null;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
}

export interface AdminOrderDetailProps extends AdminOrderProps {
  company: AdminOrderDetailCompanyDto | null;
  vehicle?: TriageVehicleSummaryDto | null;
  secondaryVehicle?: TriageVehicleSummaryDto | null;
  trip: AdminOrderDetailTripDto | null;
  cancellationFee?: number | null;
  cancellationReason?: string | null;
  cancelledAt?: Date | null;
  cancelledBy?: string | null;
  rejectionReason?: string | null;
  rejectionNotedAt?: Date | null;
}

export class AdminOrderDetailEntity extends AdminOrderEntity {
  constructor(private readonly detailProps: AdminOrderDetailProps) {
    super(detailProps);
  }

  public get company(): AdminOrderDetailCompanyDto | null { return this.detailProps.company; }
  public get trip(): AdminOrderDetailTripDto | null { return this.detailProps.trip; }
  public get vehicle(): TriageVehicleSummaryDto | null { return this.detailProps.vehicle ?? null; }
  public get secondaryVehicle(): TriageVehicleSummaryDto | null {
    return this.detailProps.secondaryVehicle ?? null;
  }
  public get cancellationFee(): number | null { return this.detailProps.cancellationFee ?? null; }
  public get cancellationReason(): string | null { return this.detailProps.cancellationReason ?? null; }
  public get cancelledAt(): Date | null { return this.detailProps.cancelledAt ?? null; }
  public get cancelledBy(): string | null { return this.detailProps.cancelledBy ?? null; }
  public get rejectionReason(): string | null { return this.detailProps.rejectionReason ?? null; }
  public get rejectionNotedAt(): Date | null { return this.detailProps.rejectionNotedAt ?? null; }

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
      secondaryVehicle: this.secondaryVehicle,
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
