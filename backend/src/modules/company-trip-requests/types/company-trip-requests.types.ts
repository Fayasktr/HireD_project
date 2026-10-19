// trip type enum
export enum TripType {
  POINT_TO_POINT = 'POINT_TO_POINT',
}

// order status enum
export enum OrderStatus {
  DRAFT = 'DRAFT',
  RECEIVED = 'RECEIVED',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
}

// order source enum
export enum OrderSource {
  B2B_PORTAL = 'B2B_PORTAL',
  PHONE_WHATSAPP = 'PHONE_WHATSAPP',
}

// trip request entity properties
export interface CompanyTripRequestProps {
  id: string;
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string | null;
  tripType: string;
  pickupAddress: string | null;
  pickupLatitude: number | null;
  pickupLongitude: number | null;
  dropAddress: string | null;
  dropLatitude: number | null;
  dropLongitude: number | null;
  scheduledAt: Date | null;
  vehicleNeeded: string | null;
  automatic: boolean;
  isElectric: boolean;
  contactName: string | null;
  contactPhone: string | null;
  notes: string | null;
  distanceKm: number | null;
  etaMinutes: number | null;
  cancellationFee?: number | null;
  cancellationReason?: string | null;
  cancelledAt?: Date | null;
  cancelledBy?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

// domain entity for company trip request
export class CompanyTripRequestEntity {
  constructor(private readonly props: CompanyTripRequestProps) {}

  public get id(): string { return this.props.id; }
  public get code(): string { return this.props.code; }
  public get status(): OrderStatus { return this.props.status; }
  public get source(): OrderSource { return this.props.source; }
  public get companyId(): string | null { return this.props.companyId; }
  public get tripType(): string { return this.props.tripType; }
  public get pickupAddress(): string | null { return this.props.pickupAddress; }
  public get pickupLatitude(): number | null { return this.props.pickupLatitude; }
  public get pickupLongitude(): number | null { return this.props.pickupLongitude; }
  public get dropAddress(): string | null { return this.props.dropAddress; }
  public get dropLatitude(): number | null { return this.props.dropLatitude; }
  public get dropLongitude(): number | null { return this.props.dropLongitude; }
  public get scheduledAt(): Date | null { return this.props.scheduledAt; }
  public get vehicleNeeded(): string | null { return this.props.vehicleNeeded; }
  public get automatic(): boolean { return this.props.automatic; }
  public get isElectric(): boolean { return this.props.isElectric; }
  public get contactName(): string | null { return this.props.contactName; }
  public get contactPhone(): string | null { return this.props.contactPhone; }
  public get notes(): string | null { return this.props.notes; }
  public get distanceKm(): number | null { return this.props.distanceKm; }
  public get etaMinutes(): number | null { return this.props.etaMinutes; }
  public get createdAt(): Date { return this.props.createdAt; }
  public get updatedAt(): Date { return this.props.updatedAt; }

  // convert to json
  public toJSON() {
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
      scheduledAt: this.props.scheduledAt ? this.props.scheduledAt.toISOString() : null,
      vehicleType: this.props.vehicleNeeded,
      automatic: this.props.automatic,
      isElectric: this.props.isElectric,
      contactName: this.props.contactName,
      contactPhone: this.props.contactPhone,
      notes: this.props.notes,
      distanceKm: this.props.distanceKm,
      etaMinutes: this.props.etaMinutes,
      cancellationFee: this.props.cancellationFee ?? null,
      cancellationReason: this.props.cancellationReason ?? null,
      cancelledAt: this.props.cancelledAt ? this.props.cancelledAt.toISOString() : null,
      cancelledBy: this.props.cancelledBy ?? null,
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
    };
  }
}

// dto for creating trip request
export interface CreateCompanyTripRequestDto {
  tripType?: string;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  date: string;
  time: string;
  note?: string;
  notes?: string;
  vehicleType: string;
  automatic: boolean;
  isElectric: boolean;
  contactName?: string;
  contactPhone?: string;
}

// dto for saving trip request draft
export interface SaveCompanyTripRequestDraftDto {
  tripType?: string;
  pickupAddress?: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  dropAddress?: string;
  dropLatitude?: number;
  dropLongitude?: number;
  date?: string;
  time?: string;
  note?: string;
  notes?: string;
  vehicleType?: string;
  automatic?: boolean;
  isElectric?: boolean;
  contactName?: string;
  contactPhone?: string;
}

// repo input to create order
export interface CreateOrderRepoInput {
  code: string;
  companyId: string;
  status: OrderStatus;
  source: OrderSource;
  tripType: string;
  pickupAddress?: string | null;
  pickupLatitude?: number | null;
  pickupLongitude?: number | null;
  dropAddress?: string | null;
  dropLatitude?: number | null;
  dropLongitude?: number | null;
  scheduledAt?: Date | null;
  vehicleNeeded?: string | null;
  automatic?: boolean;
  isElectric?: boolean;
  contactName?: string | null;
  contactPhone?: string | null;
  notes?: string | null;
  distanceKm?: number | null;
  etaMinutes?: number | null;
}

// query options for listing trip requests
export interface ListCompanyTripRequestsQuery {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  search?: string;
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

export interface OrderDeliveryOtpDetails {
  orderId: string;
  orderCode: string;
  deliveryOtp: string;
  instructions: string;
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


