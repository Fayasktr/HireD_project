import type { B2BOtpChannel } from '@shared/utils/otp.util.js';

export type B2BTripCategory = 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS';

export type ChecklistStepType = 'checkbox' | 'photo' | 'number' | 'text';

export interface CustomChecklistItem {
  id?: string;
  label: string;
  type?: ChecklistStepType;
  required: boolean;
}

export interface SecondaryVehicleSummary {
  id: string;
  makeAndModel: string;
  registrationNumber: string;
}

export interface InlineVehicleInput {
  makeAndModel: string;
  registrationNumber: string;
  vehicleType: 'car' | 'pickup' | 'van' | 'traveller';
  transmission: 'automatic' | 'manual';
  fuelType: 'diesel' | 'petrol' | 'electric' | 'cng';
}

export interface DraftVehicleData {
  primary?: Partial<InlineVehicleInput> | null;
  secondary?: Partial<InlineVehicleInput> | null;
}

export interface TripExpenseSummary {
  id: string;
  type: string;
  amount: number;
  description: string | null;
  status: string;
  approvedAmount: number | null;
  rejectionReason: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

// trip type enum
export enum TripType {
  POINT_TO_POINT = 'POINT_TO_POINT',
}

// order status enum
export enum OrderStatus {
  DRAFT = 'DRAFT',
  RECEIVED = 'RECEIVED',
  ACCEPTED = 'ACCEPTED',
  DRIVER_ASSIGNED = 'DRIVER_ASSIGNED',
  ONGOING = 'ONGOING',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
  COMPLETED = 'COMPLETED',
  HELD_FOR_CREDIT_APPROVAL = 'HELD_FOR_CREDIT_APPROVAL',
}

// order source enum
export enum OrderSource {
  B2B_PORTAL = 'B2B_PORTAL',
  PHONE_WHATSAPP = 'PHONE_WHATSAPP',
}

/** Status totals used by the company trip-request list pagination. */
export type CompanyTripRequestStatusCounts = {
  [OrderStatus.RECEIVED]: number;
  [OrderStatus.ACCEPTED]: number;
  [OrderStatus.DRIVER_ASSIGNED]: number;
  [OrderStatus.ONGOING]: number;
  [OrderStatus.REJECTED]: number;
  [OrderStatus.CANCELLED]: number;
  [OrderStatus.COMPLETED]: number;
  [OrderStatus.HELD_FOR_CREDIT_APPROVAL]: number;
};

import { computeReportingAt } from '../../../shared/utils/schedule-date.util.js';

// trip request entity properties
export interface CompanyTripRequestProps {
  id: string;
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string | null;
  companyName: string | null;
  pickupRegionId?: string | null;
  pickupRegion?: { id: string; name: string; code: string } | null;
  pickupAddress: string | null;
  pickupLatitude: number | null;
  pickupLongitude: number | null;
  dropAddress: string | null;
  dropLatitude: number | null;
  dropLongitude: number | null;
  scheduledAt: Date | null;
  scheduledStartAt?: Date | null;
  scheduledEndAt?: Date | null;
  reportingAt?: Date | null;
  vehicleId: string | null;
  vehicleMakeAndModel: string | null;
  vehicleRegistrationNumber: string | null;
  vehicleNeeded: string | null;
  transmission: string | null;
  fuelType: string | null;
  automatic: boolean;
  isElectric: boolean;
  draftVehicleData?: DraftVehicleData | null;
  contactName: string | null;
  contactPhone: string | null;
  additionalPhones?: string[];
  contactEmail?: string | null;
  notes: string | null;
  distanceKm: number | null;
  etaMinutes: number | null;
  assignment: TripAssignment | null;
  cancellationFee?: number | null;
  cancellationReason?: string | null;
  rejectionReason?: string | null;
  cancelledAt?: Date | null;
  cancelledBy?: string | null;
  isCreditHeld?: boolean;
  creditHeldReason?: string | null;
  category?: B2BTripCategory | string | null;
  secondaryVehicleId?: string | null;
  secondaryVehicle?: SecondaryVehicleSummary | null;
  workType?: string | null;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  customChecklistConfig?: CustomChecklistItem[] | null;
  tripAmount?: number | null;
  estimatedAmount?: number | null;
  expenses?: TripExpenseSummary[];
  createdAt: Date;
  updatedAt: Date;

}

/** Read-only dispatch information available to the company that owns an order. */
export interface TripAssignment {
  tripId: string;
  tripCode: string;
  status: string;
  driver: {
    id: string;
    fullName: string;
    phone: string;
    vehicleTypes: string[];
    fuelTypes: string[];
    gearTypes: string[];
  };
}

// domain entity for company trip request
export class CompanyTripRequestEntity {
  constructor(private readonly props: CompanyTripRequestProps) {}
  public get category(): string { return this.props.category ?? 'DELIVERY'; }
  public get secondaryVehicleId(): string | null { return this.props.secondaryVehicleId ?? null; }
  public get secondaryVehicle(): SecondaryVehicleSummary | null { return this.props.secondaryVehicle ?? null; }
  public get workType(): string | null { return this.props.workType ?? null; }
  public get otpRequired(): boolean { return this.props.otpRequired ?? true; }
  public get yardRuleRequired(): boolean { return this.props.yardRuleRequired ?? true; }
  public get customChecklistConfig(): CustomChecklistItem[] | null { return this.props.customChecklistConfig ?? null; }
  public get tripAmount(): number | null { return this.props.tripAmount ?? null; }
  public get estimatedAmount(): number | null { return this.props.estimatedAmount ?? null; }
  public get expenses(): TripExpenseSummary[] { return this.props.expenses ?? []; }

  // return copy with updated estimated amount
  public withEstimatedAmount(estimatedAmount: number | null): CompanyTripRequestEntity {
    return new CompanyTripRequestEntity({ ...this.props, estimatedAmount });
  }

  public get id(): string { return this.props.id; }
  public get code(): string { return this.props.code; }
  public get status(): OrderStatus { return this.props.status; }
  public get source(): OrderSource { return this.props.source; }
  public get companyId(): string | null { return this.props.companyId; }
  public get companyName(): string | null { return this.props.companyName; }
  public get pickupRegionId(): string | null { return this.props.pickupRegionId ?? null; }
  public get pickupRegion(): { id: string; name: string; code: string } | null { return this.props.pickupRegion ?? null; }
  public get pickupAddress(): string | null { return this.props.pickupAddress; }
  public get pickupLatitude(): number | null { return this.props.pickupLatitude; }
  public get pickupLongitude(): number | null { return this.props.pickupLongitude; }
  public get dropAddress(): string | null { return this.props.dropAddress; }
  public get dropLatitude(): number | null { return this.props.dropLatitude; }
  public get dropLongitude(): number | null { return this.props.dropLongitude; }
  public get scheduledAt(): Date | null { return this.props.scheduledAt; }
  public get scheduledStartAt(): Date | null { return this.props.scheduledStartAt ?? this.props.scheduledAt; }
  public get scheduledEndAt(): Date | null { return this.props.scheduledEndAt ?? null; }
  public get reportingAt(): Date | null {
    if (this.props.reportingAt) return this.props.reportingAt;
    const start = this.scheduledStartAt;
    return start ? computeReportingAt(start) : null;
  }
  public get vehicleId(): string | null { return this.props.vehicleId; }
  public get vehicleMakeAndModel(): string | null { return this.props.vehicleMakeAndModel; }
  public get vehicleRegistrationNumber(): string | null { return this.props.vehicleRegistrationNumber; }
  public get vehicleNeeded(): string | null { return this.props.vehicleNeeded; }
  public get transmission(): string | null { return this.props.transmission; }
  public get fuelType(): string | null { return this.props.fuelType; }
  public get automatic(): boolean { return this.props.automatic; }
  public get isElectric(): boolean { return this.props.isElectric; }
  public get draftVehicleData(): DraftVehicleData | null { return this.props.draftVehicleData ?? null; }
  public get contactName(): string | null { return this.props.contactName; }
  public get contactPhone(): string | null { return this.props.contactPhone; }
  public get additionalPhones(): string[] { return this.props.additionalPhones ?? []; }
  public get contactEmail(): string | null { return this.props.contactEmail ?? null; }
  public get notes(): string | null { return this.props.notes; }
  public get distanceKm(): number | null { return this.props.distanceKm; }
  public get etaMinutes(): number | null { return this.props.etaMinutes; }
  public get assignment(): TripAssignment | null { return this.props.assignment; }
  public get cancellationFee(): number | null { return this.props.cancellationFee ?? null; }
  public get cancellationReason(): string | null { return this.props.cancellationReason ?? null; }
  public get rejectionReason(): string | null { return this.props.rejectionReason ?? null; }
  public get cancelledAt(): Date | null { return this.props.cancelledAt ?? null; }
  public get cancelledBy(): string | null { return this.props.cancelledBy ?? null; }
  public get isCreditHeld(): boolean { return this.props.isCreditHeld ?? false; }
  public get creditHeldReason(): string | null { return this.props.creditHeldReason ?? null; }
  public get createdAt(): Date { return this.props.createdAt; }
  public get updatedAt(): Date { return this.props.updatedAt; }

  // convert to json
  public toJSON() {
    return {
      id: this.props.id,
      code: this.props.code,
      category: this.category,
      secondaryVehicleId: this.secondaryVehicleId,
      secondaryVehicle: this.secondaryVehicle,
      workType: this.workType,
      otpRequired: this.otpRequired,
      yardRuleRequired: this.yardRuleRequired,
      customChecklistConfig: this.customChecklistConfig,
      tripAmount: this.props.tripAmount ?? null,
      estimatedAmount: this.props.estimatedAmount ?? null,
      expenses: this.expenses,
      status: this.props.status,
      source: this.props.source,
      companyId: this.props.companyId,
      companyName: this.props.companyName,
      pickupRegionId: this.props.pickupRegionId ?? null,
      pickupRegion: this.props.pickupRegion ?? null,
      pickupAddress: this.props.pickupAddress,
      pickupLatitude: this.props.pickupLatitude,
      pickupLongitude: this.props.pickupLongitude,
      dropAddress: this.props.dropAddress,
      dropLatitude: this.props.dropLatitude,
      dropLongitude: this.props.dropLongitude,
      scheduledAt: this.props.scheduledAt ? this.props.scheduledAt.toISOString() : null,
      scheduledStartAt: this.scheduledStartAt ? this.scheduledStartAt.toISOString() : null,
      scheduledEndAt: this.scheduledEndAt ? this.scheduledEndAt.toISOString() : null,
      reportingAt: this.reportingAt ? this.reportingAt.toISOString() : null,
      vehicleId: this.props.vehicleId,
      vehicleMakeAndModel: this.props.vehicleMakeAndModel,
      vehicleType: this.props.vehicleNeeded,
      transmission: this.props.transmission,
      fuelType: this.props.fuelType,
      ...(this.props.draftVehicleData ? { draftVehicleData: this.props.draftVehicleData } : {}),
      contactName: this.props.contactName,
      contactPhone: this.props.contactPhone,
      additionalPhones: this.additionalPhones,
      contactEmail: this.contactEmail,
      notes: this.props.notes,
      distanceKm: this.props.distanceKm,
      etaMinutes: this.props.etaMinutes,
      assignment: this.props.assignment,
      cancellationFee: this.props.cancellationFee ?? null,
      cancellationReason: this.props.cancellationReason ?? null,
      cancelledAt: this.props.cancelledAt ? this.props.cancelledAt.toISOString() : null,
      cancelledBy: this.props.cancelledBy ?? null,
      ...(this.props.isCreditHeld !== undefined ? { isCreditHeld: this.props.isCreditHeld } : {}),
      ...(this.props.creditHeldReason !== undefined ? { creditHeldReason: this.props.creditHeldReason } : {}),
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
    };
  }
}

// dto for creating trip request
export interface CreateCompanyTripRequestDto {
  /** Estimated travel duration in minutes. */
  eta?: number;
  /** Estimated travel distance in kilometres. */
  distance?: number;
  pickupAddress: string;
  pickupShortName?: string | null;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropShortName?: string | null;
  dropLatitude: number;
  dropLongitude: number;
  date: string;
  time: string;
  vehicleId?: string;
  newVehicle?: InlineVehicleInput | null;
  note?: string;
  notes?: string;
  vehicleType?: string;
  automatic?: boolean;
  isElectric?: boolean;
  contactName?: string;
  contactPhone?: string;
  additionalPhones?: string[];
  contactEmail?: string | null;
  category?: B2BTripCategory;
  secondaryVehicleId?: string | null;
  newSecondaryVehicle?: InlineVehicleInput | null;
  workType?: string | null;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  customChecklistConfig?: CustomChecklistItem[] | null;
  estimatedAmount?: number;
  pickupRegionId?: string | null;
}

// dto for saving trip request draft
export interface SaveCompanyTripRequestDraftDto {
  pickupAddress?: string;
  pickupShortName?: string | null;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropAddress?: string;
  dropShortName?: string | null;
  dropLatitude?: number;
  dropLongitude?: number;
  date?: string;
  time?: string;
  vehicleId?: string;
  newVehicle?: Partial<InlineVehicleInput> | null;
  note?: string;
  notes?: string;
  vehicleType?: string;
  automatic?: boolean;
  isElectric?: boolean;
  contactName?: string;
  contactPhone?: string;
  additionalPhones?: string[];
  contactEmail?: string | null;
  category?: B2BTripCategory | null;
  secondaryVehicleId?: string | null;
  newSecondaryVehicle?: Partial<InlineVehicleInput> | null;
  workType?: string | null;
  otpRequired?: boolean | null;
  yardRuleRequired?: boolean | null;
  customChecklistConfig?: CustomChecklistItem[] | null;
  estimatedAmount?: number | null;
  pickupRegionId?: string | null;
}

// repo input to create order
export interface CreateOrderRepoInput {
  code: string;
  companyId: string;
  status: OrderStatus;
  source: OrderSource;
  pickupRegionId?: string | null;
  category?: B2BTripCategory | string;
  secondaryVehicleId?: string | null;
  workType?: string | null;
  otpRequired?: boolean;
  yardRuleRequired?: boolean;
  customChecklistConfig?: CustomChecklistItem[] | null;
  pickupAddress?: string | null;
  pickupShortName?: string | null;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  dropAddress?: string | null;
  dropShortName?: string | null;
  dropLatitude?: number | null;
  dropLongitude?: number | null;
  scheduledAt?: Date | null;
  vehicleId?: string | null;
  vehicleNeeded?: string | null;
  automatic?: boolean;
  isElectric?: boolean;
  draftVehicleData?: DraftVehicleData | null;
  contactName?: string | null;
  contactPhone?: string | null;
  additionalPhones?: string[];
  contactEmail?: string | null;
  notes?: string | null;
  distanceKm?: number | null;
  etaMinutes?: number | null;
  estimatedAmount?: number | null;
  isCreditHeld?: boolean;
  creditHeldReason?: string | null;
}

// query options for listing trip requests
export interface ListCompanyTripRequestsQuery {
  page?: number;
  limit?: number;
  status?: OrderStatus | 'COMPLETED';
  category?: B2BTripCategory;
  excludeDrafts?: boolean;
  vehicleId?: string;
  date?: string;
  search?: string;
}

// dto for updating submitted trip request
export interface UpdateCompanyTripRequestDto {
  pickupAddress?: string;
  pickupShortName?: string | null;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropAddress?: string;
  dropShortName?: string | null;
  dropLatitude?: number;
  dropLongitude?: number;
  date?: string;
  time?: string;
  vehicleId?: string;
  newVehicle?: InlineVehicleInput | null;
  note?: string;
  notes?: string;
  vehicleType?: string;
  automatic?: boolean;
  isElectric?: boolean;
  contactName?: string;
  contactPhone?: string;
  additionalPhones?: string[];
  contactEmail?: string | null;
  category?: B2BTripCategory | null;
  secondaryVehicleId?: string | null;
  newSecondaryVehicle?: InlineVehicleInput | null;
  workType?: string | null;
  otpRequired?: boolean | null;
  yardRuleRequired?: boolean | null;
  customChecklistConfig?: CustomChecklistItem[] | null;
  estimatedAmount?: number | null;
  pickupRegionId?: string | null;
}

export interface OrderTrackingStep {
  name: 'ORDER_PLACED' | 'DRIVER_DISPATCHED' | 'IN_TRANSIT' | 'DELIVERED';
  completed: boolean;
  timestamp: string | null;
}

export interface OrderDriverInfo {
  name: string;
  phone: string;
  vehicleModel: string | null;
  vehicleNumber: string | null;
}

export interface OrderTelemetryInfo {
  currentLatitude: number | null;
  currentLongitude: number | null;
  etaMinutesRemaining: number | null;
  distanceRemainingKm: number | null;
}

export interface OrderTrackingDetails {
  orderId: string;
  orderCode: string;
  orderStatus: string;
  currentStep: string;
  steps: OrderTrackingStep[];
  driver: OrderDriverInfo | null;
  telemetry: OrderTelemetryInfo | null;
}

export interface OrderOtpOrderRecord {
  id: string;
  code: string;
  status: OrderStatus;
  companyId: string | null;
  category: string;
  otpRequired: boolean;
  deliveryOtp: string | null;
  yardReceiverOtp: string | null;
  trip: {
    id: string;
    status: string;
    category?: string;
    otpRequired?: boolean;
    dropOtp: string | null;
    yardReceiverOtp: string | null;
  } | null;
}

export interface OrderDeliveryOtpDetails {
  orderId: string;
  orderCode: string;
  category: string;
  otpRequired: boolean;
  otpChannel: B2BOtpChannel;
  deliveryOtp: string | null;
  instructions: string;
}

export interface CompanyCreditEvaluation {
  exceedsCredit: boolean;
  estimatedCharge: number;
  availableCredit: number;
}

export interface CompanyCreditGuardPort {
  checkOrderCreditHold(
    companyId: string,
    distanceKm: number | null | undefined
  ): Promise<CompanyCreditEvaluation>;
  notifyCreditHold(
    companyId: string,
    orderCode: string,
    estimatedCharge: number,
    availableCredit: number
  ): Promise<void>;
  estimateChargesForDistances?(
    companyId: string,
    distances: Array<number | null | undefined>
  ): Promise<Array<number | null>>;
}

export interface CancelOrderRepoInput {
  status: OrderStatus;
  cancellationFee: number;
  cancellationReason: string;
  cancelledAt: Date;
  cancelledBy: string;
}

export interface OrderCancellationResult {
  orderId: string;
  orderCode: string;
  status: string;
  cancellationFee: number;
  cancellationReason: string;
  cancelledAt: string;
}
