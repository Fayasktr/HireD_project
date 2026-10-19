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
  REJECTED = 'REJECTED',
  CANCELLED = 'CANCELLED',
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
  amount?: number | null;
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
 * Serialized HTTP JSON Response item for an Order in the Triage Inbox
 */
export interface TriageOrderItemDto {
  id: string;
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string;
  company: TriageCompanySummaryDto | null;
  tripType: string;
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
  deliveryOtp: string | null;
  slaBadge: TriageSlaBadge;
  createdAt: string;
  updatedAt: string;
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
      tripType: base.tripType,
      pickupAddress: base.pickupAddress,
      pickupLatitude: base.pickupLatitude,
      pickupLongitude: base.pickupLongitude,
      dropAddress: base.dropAddress,
      dropLatitude: base.dropLatitude,
      dropLongitude: base.dropLongitude,
      scheduledAt: base.scheduledAt,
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
      slaBadge: this.computeSla(now),
      createdAt: base.createdAt,
      updatedAt: base.updatedAt,
    };
  }
}

/**
 * Abstract Repository interface for Admin Orders (Dependency Inversion)
 */
export interface IAdminOrdersRepository {
  findCompanyById(companyId: string): Promise<AdminCompanySummaryDto | null>;
  createOrder(data: CreateAdminOrderRepoInput): Promise<AdminOrderEntity>;
  existsByCode(code: string): Promise<boolean>;
  findTriageOrders(params: FindTriageOrdersParams): Promise<TriageOrderEntity[]>;
  countTriageOrders(params: CountTriageOrdersParams): Promise<number>;
}

/**
 * Abstract Service interface for Admin Orders (Dependency Inversion)
 */
export interface IAdminOrdersService {
  createOrder(dto: CreateAdminOrderDto): Promise<AdminOrderResponseDto>;
  getTriageOrders(query: ListTriageOrdersQueryDto, now?: Date): Promise<TriageOrdersResponseDto>;
}

/**
 * Abstract Controller interface for Admin Orders (Dependency Inversion)
 */
export interface IAdminOrdersController {
  createOrder(req: Request, res: Response, next: NextFunction): Promise<void>;
  getTriageOrders(req: Request, res: Response, next: NextFunction): Promise<void>;
}
