// trip type enum
export enum TripType {
  POINT_TO_POINT = 'POINT_TO_POINT',
}

// order status enum
export enum OrderStatus {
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
  scheduledAt: Date;
  vehicleNeeded: string | null;
  automatic: boolean;
  isElectric: boolean;
  fuelType: string | null;
  contactName: string | null;
  contactPhone: string | null;
  notes: string | null;
  distanceKm: number | null;
  etaMinutes: number | null;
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
  public get scheduledAt(): Date { return this.props.scheduledAt; }
  public get vehicleNeeded(): string | null { return this.props.vehicleNeeded; }
  public get automatic(): boolean { return this.props.automatic; }
  public get isElectric(): boolean { return this.props.isElectric; }
  public get fuelType(): string | null { return this.props.fuelType; }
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
      pickupLatitude: this.props.pickupLatitude,
      pickupLongitude: this.props.pickupLongitude,
      dropLatitude: this.props.dropLatitude,
      dropLongitude: this.props.dropLongitude,
      pickup: this.props.pickupLatitude !== null && this.props.pickupLongitude !== null
        ? [this.props.pickupLatitude, this.props.pickupLongitude]
        : null,
      drop: this.props.dropLatitude !== null && this.props.dropLongitude !== null
        ? [this.props.dropLatitude, this.props.dropLongitude]
        : null,
      pickupAddress: this.props.pickupAddress,
      dropAddress: this.props.dropAddress,
      scheduledAt: this.props.scheduledAt.toISOString(),
      vehicleType: this.props.vehicleNeeded,
      automatic: this.props.automatic,
      isElectric: this.props.isElectric,
      fuelType: this.props.fuelType,
      contactName: this.props.contactName,
      contactPhone: this.props.contactPhone,
      notes: this.props.notes,
      distanceKm: this.props.distanceKm,
      etaMinutes: this.props.etaMinutes,
      createdAt: this.props.createdAt.toISOString(),
      updatedAt: this.props.updatedAt.toISOString(),
    };
  }
}

// dto for creating trip request
export interface CreateCompanyTripRequestDto {
  tripType?: string;
  pickupLatitude?: number;
  pickupLongitude?: number;
  pickup?: [number, number];
  dropLatitude?: number;
  dropLongitude?: number;
  drop?: [number, number];
  date: string;
  time: string;
  note?: string;
  notes?: string;
  vehicleType: string;
  automatic: boolean;
  isElectric?: boolean;
  fuelType?: string;
  contactName?: string;
  contactPhone?: string;
  pickupAddress?: string;
  dropAddress?: string;
}

// repo input to create order
export interface CreateOrderRepoInput {
  code: string;
  companyId: string;
  status: OrderStatus;
  source: OrderSource;
  tripType: string;
  pickupLatitude: number;
  pickupLongitude: number;
  pickupAddress?: string | null;
  dropLatitude: number;
  dropLongitude: number;
  dropAddress?: string | null;
  scheduledAt: Date;
  vehicleNeeded: string;
  automatic: boolean;
  isElectric: boolean;
  fuelType?: string | null;
  contactName?: string | null;
  contactPhone?: string | null;
  notes?: string | null;
}

// query options for listing trip requests
export interface ListCompanyTripRequestsQuery {
  page?: number;
  limit?: number;
  status?: OrderStatus;
}
