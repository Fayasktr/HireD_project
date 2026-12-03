import { OrderSource, OrderStatus as PrismaOrderStatus } from '@prisma/client';
import type { DispatchedTripDetailsDto } from './admin-orders.dispatch.types';

export { OrderSource };
export type { DispatchedTripDetailsDto };

/** Admin-orders API status contract: extends Prisma OrderStatus with legacy DTO aliases mapped via toPrismaOrderStatus/fromPrismaOrderStatus. */
export const OrderStatus = {
  ...PrismaOrderStatus,
  ASSIGNED: 'ASSIGNED',
  DELIVERED: 'DELIVERED',
  CLOSED: 'CLOSED',
} as const;

export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];

export interface AdminCompanySummaryDto {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  isActive: boolean;
  regionIds?: string[];
  driverSplitPercent?: number;
  companySplitPercent?: number;
}

export interface CreateAdminOrderDto {
  pickupRegionId?: string;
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
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  customChecklistConfig?: Array<{ id: string; label: string; required: boolean }> | null;
  amount?: number | null;
}

export interface CreateAdminOrderRepoInput {
  pickupRegionId?: string;
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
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
  estimatedAmount?: number | null;
  fareConfirmedAt: Date | null;
  deliveryOtp: string | null;
  isCreditHeld?: boolean;
  creditHeldReason?: string | null;
}

export type OrderAnalyticsTimeframe = 'DAY' | 'WEEK' | 'MONTH' | 'YEAR';

export interface OrderAnalyticsQueryDto {
  regionIds?: string[];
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
  regionIds?: string[];
  startDate: Date;
  endDate: Date;
  precedingStartDate: Date;
  precedingEndDate: Date;
  timeframe: OrderAnalyticsTimeframe;
  companyId?: string;
}

export interface OrderVehicleSummaryDto {
  id?: string;
  vehicleType: string;
  fuelType: string;
  transmission?: string;
  vehicleNumber: string;
  makeAndModel: string;
}

export interface OrderCustomChecklistItemDto {
  id?: string;
  label: string;
  type?: string;
  required: boolean;
}

export interface OrderDraftVehicleDataDto {
  primary?: Record<string, unknown> | null;
  secondary?: Record<string, unknown> | null;
}

export interface OrderCategoryDetailsDto {
  category: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  entityType: 'B2B' | 'B2C';
  b2cType: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired: boolean;
  yardRuleRequired: boolean;
  deliveryDetails?: {
    yardRuleRequired: boolean;
    reportingAt: string | null;
    receiverName: string;
    receiverPhone: string;
    receiverEmail: string | null;
    additionalPhones: string[];
    deliveryOtp: string | null;
  };
  returnDetails?: {
    collectionPointAddress: string;
    collectionPointShortName: string | null;
    yardAddress: string;
    yardShortName: string | null;
    yardRuleRequired: boolean;
    reportingAt: string | null;
    yardReceiverName: string;
    yardReceiverPhone: string;
    yardReceiverEmail: string | null;
    additionalPhones: string[];
    yardReceiverOtp: string | null;
  };
  vehicleChangeDetails?: {
    primaryVehicle: OrderVehicleSummaryDto | null;
    secondaryVehicle: OrderVehicleSummaryDto | null;
    yardRuleRequired: boolean;
    reportingAt: string | null;
    receiverName: string;
    receiverPhone: string;
    receiverEmail: string | null;
    additionalPhones: string[];
    handoverChecklist?: Record<string, unknown> | null;
    keyHandoverConfirmed?: boolean;
    primaryVehiclePhotos?: unknown;
    secondaryVehiclePhotos?: unknown;
  };
  otherWorksDetails?: {
    workType: string | null;
    otpRequired: boolean;
    yardRuleRequired: boolean;
    reportingAt: string | null;
    customChecklistConfig: OrderCustomChecklistItemDto[] | null;
    customChecklistItems?: unknown;
    receiverName: string;
    receiverPhone: string;
    receiverEmail: string | null;
    additionalPhones: string[];
  };
  b2cDetails?: {
    b2cType: 'ONE_WAY' | 'ROUND_TRIP';
    customerName: string;
    customerPhone: string;
    customerEmail: string | null;
    extraContactPhone: string | null;
    additionalPhones: string[];
    b2cLinkOtp: string | null;
    trackingToken?: string | null;
    packageId?: string | null;
    packageName?: string | null;
    customerRating?: number | null;
    customerFeedback?: string | null;
  };
}

export interface AdminOrderResponseDto {
  id: string;
  pickupRegionId?: string | null;
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  workType?: string | null;
  customChecklistConfig?: OrderCustomChecklistItemDto[] | null;
  pickupAddress: string;
  pickupShortName?: string | null;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropShortName?: string | null;
  dropLatitude: number;
  dropLongitude: number;
  scheduledAt: string | null;
  scheduledStartAt?: string | null;
  scheduledEndAt?: string | null;
  reportingAt?: string | null;
  vehicleId?: string | null;
  vehicle?: OrderVehicleSummaryDto | null;
  secondaryVehicleId?: string | null;
  secondaryVehicle?: OrderVehicleSummaryDto | null;
  draftVehicleData?: OrderDraftVehicleDataDto | null;
  vehicleNeeded: string;
  automatic: boolean;
  isElectric: boolean;
  contactName: string;
  contactPhone: string;
  additionalPhones?: string[];
  contactEmail?: string | null;
  notes: string | null;
  distanceKm: number | null;
  etaMinutes: number | null;
  amount: number | null;
  estimatedAmount?: number | null;
  fareConfirmedAt: string | null;
  fareConfirmedBy: string | null;
  fareAdjustmentNote: string | null;
  deliveryOtp: string | null;
  yardReceiverOtp?: string | null;
  b2cLinkOtp?: string | null;
  rejectionReason?: string | null;
  rejectionNotedAt?: string | null;
  isCreditHeld?: boolean;
  creditHeldReason?: string | null;
  categoryDetails?: OrderCategoryDetailsDto;
  createdAt: string;
  updatedAt: string;
}

export interface AdminOrderProps {
  pickupRegionId?: string | null;
  id: string;
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  workType?: string | null;
  customChecklistConfig?: OrderCustomChecklistItemDto[] | null;
  pickupAddress: string;
  pickupShortName?: string | null;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropShortName?: string | null;
  dropLatitude: number;
  dropLongitude: number;
  scheduledAt: Date;
  scheduledStartAt?: Date | null;
  scheduledEndAt?: Date | null;
  reportingAt?: Date | null;
  vehicleId?: string | null;
  vehicle?: OrderVehicleSummaryDto | null;
  secondaryVehicleId?: string | null;
  secondaryVehicle?: OrderVehicleSummaryDto | null;
  draftVehicleData?: OrderDraftVehicleDataDto | null;
  vehicleNeeded: string;
  automatic: boolean;
  isElectric: boolean;
  contactName: string;
  contactPhone: string;
  additionalPhones?: string[];
  contactEmail?: string | null;
  notes: string | null;
  distanceKm: number | null;
  etaMinutes: number | null;
  amount: number | null;
  estimatedAmount?: number | null;
  fareConfirmedAt: Date | null;
  fareConfirmedBy: string | null;
  fareAdjustmentNote: string | null;
  deliveryOtp: string | null;
  yardReceiverOtp?: string | null;
  b2cLinkOtp?: string | null;
  rejectionReason?: string | null;
  rejectionNotedAt?: Date | null;
  isPayrollFrozen?: boolean;
  payrollFrozenAt?: Date | null;
  payrollFrozenBy?: string | null;
  frozenDriverShare?: number | null;
  frozenCompanyShare?: number | null;
  splitPayoutAllocated?: boolean;
  isCreditHeld?: boolean;
  creditHeldReason?: string | null;
  categoryDetails?: OrderCategoryDetailsDto;
  createdAt: Date;
  updatedAt: Date;
}

export class AdminOrderEntity {
  constructor(private readonly props: AdminOrderProps) {}

  public get id(): string { return this.props.id; }
  public get code(): string { return this.props.code; }
  public get status(): OrderStatus { return this.props.status; }
  public get source(): OrderSource { return this.props.source; }
  public get companyId(): string { return this.props.companyId; }
  public get entityType(): 'B2B' | 'B2C' | undefined { return this.props.entityType; }
  public get category(): AdminOrderProps['category'] { return this.props.category; }
  public get b2cType(): AdminOrderProps['b2cType'] { return this.props.b2cType; }
  public get otpRequired(): boolean | undefined { return this.props.otpRequired; }
  public get yardRuleRequired(): boolean | undefined { return this.props.yardRuleRequired; }
  public get workType(): string | null | undefined { return this.props.workType; }
  public get customChecklistConfig(): OrderCustomChecklistItemDto[] | null | undefined { return this.props.customChecklistConfig; }
  public get pickupRegionId(): string | null { return this.props.pickupRegionId ?? null; }
  public get pickupAddress(): string { return this.props.pickupAddress; }
  public get pickupShortName(): string | null | undefined { return this.props.pickupShortName; }
  public get pickupLatitude(): number { return this.props.pickupLatitude; }
  public get pickupLongitude(): number { return this.props.pickupLongitude; }
  public get dropAddress(): string { return this.props.dropAddress; }
  public get dropShortName(): string | null | undefined { return this.props.dropShortName; }
  public get dropLatitude(): number { return this.props.dropLatitude; }
  public get dropLongitude(): number { return this.props.dropLongitude; }
  public get scheduledAt(): Date { return this.props.scheduledAt; }
  public get scheduledStartAt(): Date | null | undefined { return this.props.scheduledStartAt; }
  public get scheduledEndAt(): Date | null | undefined { return this.props.scheduledEndAt; }
  public get reportingAt(): Date | null | undefined { return this.props.reportingAt; }
  public get vehicleId(): string | null | undefined { return this.props.vehicleId; }
  public get secondaryVehicleId(): string | null | undefined { return this.props.secondaryVehicleId; }
  public get secondaryVehicle(): OrderVehicleSummaryDto | null | undefined { return this.props.secondaryVehicle; }
  public get draftVehicleData(): OrderDraftVehicleDataDto | null | undefined { return this.props.draftVehicleData; }
  public get vehicleNeeded(): string { return this.props.vehicleNeeded; }
  public get automatic(): boolean { return this.props.automatic; }
  public get isElectric(): boolean { return this.props.isElectric; }
  public get contactName(): string { return this.props.contactName; }
  public get contactPhone(): string { return this.props.contactPhone; }
  public get additionalPhones(): string[] | undefined { return this.props.additionalPhones; }
  public get contactEmail(): string | null | undefined { return this.props.contactEmail; }
  public get notes(): string | null { return this.props.notes; }
  public get distanceKm(): number | null { return this.props.distanceKm; }
  public get etaMinutes(): number | null { return this.props.etaMinutes; }
  public get amount(): number | null { return this.props.amount; }
  public get estimatedAmount(): number | null { return this.props.estimatedAmount ?? null; }
  public get fareConfirmedAt(): Date | null { return this.props.fareConfirmedAt; }
  public get fareConfirmedBy(): string | null { return this.props.fareConfirmedBy; }
  public get fareAdjustmentNote(): string | null { return this.props.fareAdjustmentNote; }
  public get deliveryOtp(): string | null { return this.props.deliveryOtp; }
  public get yardReceiverOtp(): string | null | undefined { return this.props.yardReceiverOtp; }
  public get b2cLinkOtp(): string | null | undefined { return this.props.b2cLinkOtp; }
  public get rejectionReason(): string | null { return this.props.rejectionReason ?? null; }
  public get rejectionNotedAt(): Date | null { return this.props.rejectionNotedAt ?? null; }
  public get isPayrollFrozen(): boolean { return this.props.isPayrollFrozen ?? false; }
  public get payrollFrozenAt(): Date | null { return this.props.payrollFrozenAt ?? null; }
  public get payrollFrozenBy(): string | null { return this.props.payrollFrozenBy ?? null; }
  public get frozenDriverShare(): number | null { return this.props.frozenDriverShare ?? null; }
  public get frozenCompanyShare(): number | null { return this.props.frozenCompanyShare ?? null; }
  public get splitPayoutAllocated(): boolean { return this.props.splitPayoutAllocated ?? false; }
  public get isCreditHeld(): boolean { return this.props.isCreditHeld ?? false; }
  public get creditHeldReason(): string | null { return this.props.creditHeldReason ?? null; }
  public get createdAt(): Date { return this.props.createdAt; }
  public get updatedAt(): Date { return this.props.updatedAt; }

  public toJSON(): AdminOrderResponseDto {
    const p = this.props;
    const toIsoOrNull = (d: Date | null | undefined) => (d ? d.toISOString() : null);
    return {
      id: p.id, code: p.code, status: p.status, source: p.source, companyId: p.companyId,
      ...(p.entityType !== undefined ? { entityType: p.entityType } : {}),
      ...(p.category !== undefined ? { category: p.category } : {}),
      ...(p.b2cType !== undefined ? { b2cType: p.b2cType } : {}),
      ...(p.otpRequired !== undefined ? { otpRequired: p.otpRequired } : {}),
      ...(p.yardRuleRequired !== undefined ? { yardRuleRequired: p.yardRuleRequired } : {}),
      ...(p.workType !== undefined ? { workType: p.workType } : {}),
      ...(p.customChecklistConfig !== undefined ? { customChecklistConfig: p.customChecklistConfig } : {}),
      pickupRegionId: this.pickupRegionId,
      pickupAddress: p.pickupAddress,
      ...(p.pickupShortName !== undefined ? { pickupShortName: p.pickupShortName } : {}),
      pickupLatitude: p.pickupLatitude, pickupLongitude: p.pickupLongitude,
      dropAddress: p.dropAddress,
      ...(p.dropShortName !== undefined ? { dropShortName: p.dropShortName } : {}),
      dropLatitude: p.dropLatitude, dropLongitude: p.dropLongitude,
      scheduledAt: p.scheduledAt.toISOString(),
      ...(p.scheduledStartAt !== undefined ? { scheduledStartAt: toIsoOrNull(p.scheduledStartAt) } : {}),
      ...(p.scheduledEndAt !== undefined ? { scheduledEndAt: toIsoOrNull(p.scheduledEndAt) } : {}),
      ...(p.reportingAt !== undefined ? { reportingAt: toIsoOrNull(p.reportingAt) } : {}),
      ...(p.vehicleId !== undefined ? { vehicleId: p.vehicleId } : {}),
      ...(p.vehicle !== undefined ? { vehicle: p.vehicle } : {}),
      ...(p.secondaryVehicleId !== undefined ? { secondaryVehicleId: p.secondaryVehicleId } : {}),
      ...(p.secondaryVehicle !== undefined ? { secondaryVehicle: p.secondaryVehicle } : {}),
      ...(p.draftVehicleData !== undefined ? { draftVehicleData: p.draftVehicleData } : {}),
      vehicleNeeded: p.vehicleNeeded, automatic: p.automatic,
      isElectric: p.isElectric, contactName: p.contactName, contactPhone: p.contactPhone,
      ...(p.additionalPhones !== undefined ? { additionalPhones: p.additionalPhones } : {}),
      ...(p.contactEmail !== undefined ? { contactEmail: p.contactEmail } : {}),
      notes: p.notes,
      distanceKm: p.distanceKm, etaMinutes: p.etaMinutes, amount: p.amount,
      ...(p.estimatedAmount !== undefined ? { estimatedAmount: p.estimatedAmount } : {}),
      fareConfirmedAt: p.fareConfirmedAt ? p.fareConfirmedAt.toISOString() : null,
      fareConfirmedBy: p.fareConfirmedBy, fareAdjustmentNote: p.fareAdjustmentNote, deliveryOtp: p.deliveryOtp,
      ...(p.yardReceiverOtp !== undefined ? { yardReceiverOtp: p.yardReceiverOtp } : {}),
      ...(p.b2cLinkOtp !== undefined ? { b2cLinkOtp: p.b2cLinkOtp } : {}),
      ...(p.rejectionReason !== undefined ? { rejectionReason: p.rejectionReason } : {}),
      ...(p.rejectionNotedAt !== undefined ? { rejectionNotedAt: toIsoOrNull(p.rejectionNotedAt) } : {}),
      ...(p.isCreditHeld !== undefined ? { isCreditHeld: p.isCreditHeld } : {}),
      ...(p.creditHeldReason !== undefined ? { creditHeldReason: p.creditHeldReason } : {}),
      ...(p.categoryDetails !== undefined ? { categoryDetails: p.categoryDetails } : {}),
      createdAt: p.createdAt.toISOString(), updatedAt: p.updatedAt.toISOString(),
    };
  }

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

export interface AcceptAdminOrderDto {
  amount?: number | null;
  note?: string | null;
  driverId?: string | null;
  opsOverrideConfirm?: boolean;
}

export interface OrderActorContext {
  id?: string;
  role?: string;
  canViewPrices?: boolean;
  regionIds?: string[];
}

export interface OrderClientFareEstimateDto {
  chartId: string;
  chartName: string;
  source: 'COMPANY_CUSTOM' | 'GLOBAL_DEFAULT';
  pricingMode: 'EXCESS_KM' | 'PROGRESSIVE' | 'TOTAL_KM';
  distanceKm: number;
  baseFare: number;
  ratePerKm: number;
  billableKm: number;
  distanceFare: number;
  estimatedFare: number;
}

export interface OrderDriverPayoutEstimateDto {
  driverId: string;
  driverName: string;
  driverType: 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
  chartId: string | null;
  chartName: string | null;
  distanceKm: number;
  scheduledAt: string;
  isAfterEightPm: boolean;
  timeBandLabel: 'STANDARD' | 'AFTER_8_PM';
  baseRate: number | null;
  applicablePercent: number | null;
  estimatedPayout: number | null;
  requiresManualShare: boolean;
}

export interface OrderEstimateResponseDto {
  orderId: string;
  hasEstimate: boolean;
  priceMasked: boolean;
  clientEstimate: OrderClientFareEstimateDto | null;
  driverPayoutEstimate: OrderDriverPayoutEstimateDto | null;
}

export interface OrderEstimateContextRecord {
  orderId: string;
  companyId: string | null;
  distanceKm: number | null;
  scheduledAt: Date | null;
  storedAmount: number | null;
  storedEstimatedAmount: number | null;
  clientChart: {
    id: string;
    name: string;
    companyId: string | null;
    pricingMode: 'EXCESS_KM' | 'PROGRESSIVE' | 'TOTAL_KM';
    bands: Array<{
      minDistanceKm: number | string;
      maxDistanceKm: number | string | null;
      baseFare: number | string;
      ratePerKm: number | string;
    }>;
  } | null;
  driver: {
    id: string;
    fullName: string;
    driverType: 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
    salaryPayoutPercent: number | string | null;
  } | null;
  driverChart: {
    id: string;
    name: string;
    bands: Array<{
      minDistanceKm: number | string;
      maxDistanceKm: number | string | null;
      standardRate: number | string;
      afterEightRate: number | string;
    }>;
  } | null;
}

export interface AcceptOrderRepoInput {
  status: OrderStatus;
  amount: number;
  deliveryOtp: string;
  fareConfirmedAt: Date;
  fareAdjustmentNote: string | null;
  isCreditHeld?: boolean;
  creditHeldReason?: string | null;
}

export interface UpdateAdminOrderDto {
  pickupRegionId?: string;
  pickupAddress?: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropAddress?: string;
  dropLatitude?: number;
  dropLongitude?: number;
  scheduledAt?: Date | string;
  vehicleNeeded?: string;
  automatic?: boolean;
  isElectric?: boolean;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string | null;
  additionalPhones?: string[];
  workType?: string | null;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  customChecklistConfig?: Array<{
    id: string;
    label: string;
    type?: 'checkbox' | 'photo' | 'number' | 'text';
    required?: boolean;
  }> | null;
  amount?: number | null;
  notes?: string | null;
}

export interface UpdateOrderRepoInput {
  pickupRegionId?: string;
  pickupAddress?: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropAddress?: string;
  dropLatitude?: number;
  dropLongitude?: number;
  scheduledAt?: Date;
  vehicleNeeded?: string;
  automatic?: boolean;
  isElectric?: boolean;
  contactName?: string;
  contactPhone?: string;
  contactEmail?: string | null;
  additionalPhones?: string[];
  workType?: string | null;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  customChecklistConfig?: Array<{
    id: string;
    label: string;
    type?: 'checkbox' | 'photo' | 'number' | 'text';
    required?: boolean;
  }> | null;
  amount?: number | null;
  notes?: string | null;
  distanceKm?: number;
  etaMinutes?: number;
}

export interface CreditDecisionDto {
  action: 'APPROVE' | 'REJECT';
  reason: string;
  amount?: number;
  driverId?: string | null;
  opsOverrideConfirm?: boolean;
}

export interface CreditDecisionResponseDto {
  id: string;
  code: string;
  status: OrderStatus;
  isCreditHeld: boolean;
  creditHeldReason: string | null;
  decision: 'APPROVE' | 'REJECT';
  reason: string;
  decidedByAdminId: string;
}

export interface AcceptedOrderResponseDto {
  id: string;
  code: string;
  status: OrderStatus;
  amount: number;
  deliveryOtp: string;
  fareConfirmedAt: string;
  fareAdjustmentNote: string | null;
  trip?: DispatchedTripDetailsDto;
  availabilityWarning?: {
    code: 'DRIVER_LEAVE_PENDING' | 'DRIVER_AVAILABILITY_OVERRIDDEN';
    message: string;
    leaveRequestId?: string;
  };
}

export interface RejectAdminOrderDto {
  reason: string;
}

export interface RejectOrderRepoInput {
  status: OrderStatus;
  rejectionReason: string;
  rejectionNotedAt: Date;
}

export interface RejectedOrderResponseDto {
  id: string;
  code: string;
  status: OrderStatus;
  rejectionReason: string;
  rejectionNotedAt: string;
  emailDispatched: boolean;
}

export interface AdjustAdminOrderFareDto {
  amount: number;
  reason: string;
}

export interface AdjustFareRepoInput {
  amount: number;
  fareAdjustmentNote: string;
  fareConfirmedAt: Date;
}

export interface AdjustedFareResponseDto {
  id: string;
  code: string;
  status: OrderStatus;
  amount: number;
  previousAmount: number | null;
  fareAdjustmentNote: string;
  fareConfirmedAt: string;
}
