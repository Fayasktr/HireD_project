/**
 * ==============================================================================
 * Companies Domain Models, Entities & Contracts
 * File: companies.types.ts (Full Dot Notation per agent.md)
 * Part of the Model [M] in Modular MVC Architecture
 * ==============================================================================
 */

import type { CompanyCreditSummary, CreditAdjustmentType } from '@shared/credit/revolving-credit.helper.js';

export interface CompanyRegionSummary {
  id: string;
  name: string;
  code: string;
}

export interface CompanyPriceChartBandSummary {
  id: string;
  minDistanceKm: number;
  maxDistanceKm: number | null;
  ratePerKm: number;
  baseFare: number;
}

export interface CompanyPriceChartSummary {
  id: string;
  name: string;
  effectiveFrom: Date;
  bands: CompanyPriceChartBandSummary[];
}

export interface CreateCompanyPriceChartDto {
  name: string;
  effectiveFrom?: string;
  bands: Array<{
    minDistanceKm: number;
    maxDistanceKm?: number | null;
    ratePerKm: number;
    baseFare?: number;
  }>;
}

export const EMPTY_COMPANY_CREDIT: CompanyCreditSummary = {
  creditLimit: 0,
  usedCredit: 0,
  reservedCredit: 0,
  availableCredit: 0,
  isCreditExceeded: false,
};

export interface CompanyProps {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  notes?: string | null;
  passwordHash: string;
  driverSplitPercent: number;
  companySplitPercent: number;
  isActive: boolean;
  isSuspended?: boolean;
  mustChangePassword?: boolean;
  credit?: CompanyCreditSummary;
  regions?: CompanyRegionSummary[];
  priceChart?: CompanyPriceChartSummary | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface CompanyPublicDto {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  notes: string | null;
  driverSplitPercent: number;
  companySplitPercent: number;
  isActive: boolean;
  isSuspended: boolean;
  mustChangePassword: boolean;
  credit: CompanyCreditSummary;
  regions: CompanyRegionSummary[];
  regionIds: string[];
  priceChart: CompanyPriceChartSummary | null;
  createdAt: Date;
  updatedAt: Date;
}

export class CompanyEntity {
  public readonly id: string;
  public readonly companyName: string;
  public readonly contactPerson: string;
  public readonly contactEmail: string;
  public readonly contactPhone: string;
  public readonly address: string;
  public readonly notes: string | null;
  public readonly passwordHash: string;
  public readonly driverSplitPercent: number;
  public readonly companySplitPercent: number;
  public readonly isActive: boolean;
  public readonly isSuspended: boolean;
  public readonly mustChangePassword: boolean;
  public readonly credit: CompanyCreditSummary;
  public readonly regions: CompanyRegionSummary[];
  public readonly regionIds: string[];
  public readonly priceChart: CompanyPriceChartSummary | null;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(props: CompanyProps) {
    this.id = props.id;
    this.companyName = props.companyName;
    this.contactPerson = props.contactPerson;
    this.contactEmail = props.contactEmail.toLowerCase().trim();
    this.contactPhone = props.contactPhone.trim();
    this.address = props.address.trim();
    this.notes = props.notes ?? null;
    this.passwordHash = props.passwordHash;
    this.driverSplitPercent = Number(props.driverSplitPercent);
    this.companySplitPercent = Number(props.companySplitPercent);
    this.isActive = props.isActive;
    this.isSuspended = props.isSuspended ?? false;
    this.mustChangePassword = props.mustChangePassword ?? false;
    this.credit = props.credit ?? EMPTY_COMPANY_CREDIT;
    this.regions = props.regions ?? [];
    this.regionIds = this.regions.map((r) => r.id);
    this.priceChart = props.priceChart ?? null;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  /**
   * Sanitized public representation stripping password hash
   */
  public toJSON(): CompanyPublicDto {
    return {
      id: this.id,
      companyName: this.companyName,
      contactPerson: this.contactPerson,
      contactEmail: this.contactEmail,
      contactPhone: this.contactPhone,
      address: this.address,
      notes: this.notes,
      driverSplitPercent: this.driverSplitPercent,
      companySplitPercent: this.companySplitPercent,
      isActive: this.isActive,
      isSuspended: this.isSuspended,
      mustChangePassword: this.mustChangePassword,
      credit: this.credit,
      regions: this.regions,
      regionIds: this.regionIds,
      priceChart: this.priceChart,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
  /**
   * Validates that driver and company splits are positive and sum exactly to 100.00
   */
  public static validateSplitPercentages(driverSplitPercent: number, companySplitPercent: number): boolean {
    const d = Number(driverSplitPercent);
    const c = Number(companySplitPercent);
    if (isNaN(d) || isNaN(c) || d < 0 || d > 100 || c < 0 || c > 100) {
      return false;
    }
    const sum = Number((d + c).toFixed(2));
    return sum === 100.00;
  }

  /**
   * Helper to return a new CompanyEntity with updated splits
   */
  public withUpdatedSplits(driverSplitPercent: number, companySplitPercent: number): CompanyEntity {
    return new CompanyEntity({
      id: this.id,
      companyName: this.companyName,
      contactPerson: this.contactPerson,
      contactEmail: this.contactEmail,
      contactPhone: this.contactPhone,
      address: this.address,
      notes: this.notes,
      passwordHash: this.passwordHash,
      credit: this.credit,
      regions: this.regions,
      priceChart: this.priceChart,
      driverSplitPercent,
      companySplitPercent,
      isActive: this.isActive,
      isSuspended: this.isSuspended,
      mustChangePassword: this.mustChangePassword,
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }

  /**
   * Helper to return a new CompanyEntity with updated active status
   */
  public withUpdatedStatus(isActive: boolean, isSuspended?: boolean): CompanyEntity {
    return new CompanyEntity({
      id: this.id,
      companyName: this.companyName,
      contactPerson: this.contactPerson,
      contactEmail: this.contactEmail,
      contactPhone: this.contactPhone,
      address: this.address,
      notes: this.notes,
      passwordHash: this.passwordHash,
      credit: this.credit,
      regions: this.regions,
      priceChart: this.priceChart,
      driverSplitPercent: this.driverSplitPercent,
      companySplitPercent: this.companySplitPercent,
      isActive,
      isSuspended: isSuspended ?? !isActive,
      mustChangePassword: this.mustChangePassword,
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }

  /**
   * Helper to return a new CompanyEntity with updated profile details
   */
  public withUpdatedDetails(details: UpdateCompanyDetailsDto): CompanyEntity {
    return new CompanyEntity({
      id: this.id,
      companyName: details.companyName !== undefined ? details.companyName : this.companyName,
      contactPerson: details.contactPerson !== undefined ? details.contactPerson : this.contactPerson,
      contactEmail: this.contactEmail,
      contactPhone: details.contactPhone !== undefined ? details.contactPhone : this.contactPhone,
      address: details.address !== undefined ? details.address : this.address,
      notes: details.notes !== undefined ? details.notes : this.notes,
      passwordHash: this.passwordHash,
      credit: this.credit,
      regions: this.regions,
      priceChart: this.priceChart,
      driverSplitPercent: this.driverSplitPercent,
      companySplitPercent: this.companySplitPercent,
      isActive: this.isActive,
      isSuspended: this.isSuspended,
      mustChangePassword: this.mustChangePassword,
      createdAt: this.createdAt,
      updatedAt: new Date(),
    });
  }
}

export interface CreateCompanyDto {
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  notes?: string | null;
  driverSplitPercent?: number;
  companySplitPercent?: number;
  creditLimit?: number;
  regionIds?: string[];
  clientPriceChart?: CreateCompanyPriceChartDto;
}

export interface CreateCompanyResult {
  company: CompanyPublicDto;
  emailDispatched: boolean;
  generatedPassword?: string;
}

export interface CreateCompanyRepoInput {
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  notes?: string | null;
  passwordHash: string;
  driverSplitPercent: number;
  companySplitPercent: number;
  isActive: boolean;
  isSuspended?: boolean;
  creditLimit?: number;
  regionIds?: string[];
  clientPriceChart?: CreateCompanyPriceChartDto;
  createdByAdminId?: string;
}

export interface UpdateCompanyStatusDto {
  isActive?: boolean;
  isSuspended?: boolean;
  status?: 'ACTIVE' | 'SUSPENDED';
  reason?: string;
}

export interface UpdateCompanyDetailsDto {
  companyName?: string;
  contactPerson?: string;
  contactPhone?: string;
  address?: string;
  notes?: string | null;
  regionIds?: string[];
}

export interface UpdateCompanySplitsDto {
  driverSplitPercent: number;
  companySplitPercent: number;
}

export interface ListCompaniesQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
  isSuspended?: boolean;
  status?: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
  regionId?: string;
  regionIds?: string[];
}

export interface FindCompaniesQueryOptions {
  regionIds?: string[];
  skip: number;
  take: number;
  search?: string;
  isActive?: boolean;
  isSuspended?: boolean;
  status?: 'ACTIVE' | 'PENDING' | 'SUSPENDED';
  regionId?: string;
}

export interface CompanyStatusSummary {
  totalCompanies: number;
  activeCompanies: number;
  inactiveCompanies: number;
  invitedCompanies: number;
  pendingCompanies: number;
  suspendedCompanies: number;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  summary?: CompanyStatusSummary;
}

export interface CompanyDirectoryMetrics {
  totalOrders: number;
  completedOrders: number;
  rejectedOrders: number;
  cancelledOrders: number;
  totalTripAmount: number;
  averageTripAmount: number | null;
}

export interface CompanyDirectoryVehicle {
  name: string;
  number: string;
}

export interface CompanyDirectoryItemDto extends CompanyPublicDto, CompanyDirectoryMetrics {
  billingAddress: string;
  contactName: string;
  contactNumber: string;
  payoutSplit: {
    driverPercent: number;
    companyPercent: number;
  };
  vehicles: CompanyDirectoryVehicle[];
}

export interface CompanyCreditAdjustmentDto {
  type: CreditAdjustmentType;
  amount: number;
  reason: string;
  referenceId?: string;
}

export interface CompanyCreditHistoryQueryDto {
  page?: number;
  limit?: number;
  type?: CompanyCreditLedgerTypeValue;
}

export type CompanyCreditLedgerTypeValue =
  | 'INITIAL_LIMIT'
  | 'LIMIT_UPDATED'
  | 'ORDER_RESERVED'
  | 'RESERVATION_RELEASED'
  | 'TRIP_BILLED'
  | 'PAYMENT_RECEIVED'
  | 'PARTIAL_PAYMENT'
  | 'CREDIT_NOTE'
  | 'REFUND';

export interface CompanyCreditLedgerEntryDto {
  id: string;
  companyId: string;
  type: CompanyCreditLedgerTypeValue;
  amount: number;
  previousLimit: number;
  newLimit: number;
  previousUsed: number;
  newUsed: number;
  previousReserved: number;
  newReserved: number;
  referenceId: string | null;
  reason: string | null;
  createdById: string | null;
  createdAt: Date;
}

export interface FindCreditHistoryOptions {
  skip: number;
  take: number;
  type?: CompanyCreditLedgerTypeValue;
}

export interface ICompaniesRepository {
  findById(id: string): Promise<CompanyEntity | null>;
  findByEmail(email: string): Promise<CompanyEntity | null>;
  findByPhone(phone: string): Promise<CompanyEntity | null>;
  findByName(companyName: string): Promise<CompanyEntity | null>;
  findAll(filter?: Record<string, unknown>): Promise<CompanyEntity[]>;
  findAndCountAll(options: FindCompaniesQueryOptions): Promise<{ items: CompanyEntity[]; total: number }>;
  countStatusSummary?(regionIds?: string[]): Promise<CompanyStatusSummary>;
  findDetailsById(id: string): Promise<CompanyDirectoryItemDto | null>;
  create(data: CreateCompanyRepoInput): Promise<CompanyEntity>;
  update(id: string, data: Partial<CompanyProps> | Partial<CompanyEntity> | UpdateCompanyDetailsDto): Promise<CompanyEntity>;
  findActiveRegionIds(regionIds: string[]): Promise<string[]>;
  updateStatus(id: string, isActive: boolean, isSuspended?: boolean): Promise<CompanyEntity>;
  updateSplits(id: string, driverSplitPercent: number, companySplitPercent: number): Promise<CompanyEntity>;
  exists(id: string): Promise<boolean>;
  existsByEmail(email: string): Promise<boolean>;
  applyCreditAdjustment(
    companyId: string,
    dto: CompanyCreditAdjustmentDto,
    actorAdminId?: string
  ): Promise<CompanyCreditSummary>;
  findCreditHistory(
    companyId: string,
    options: FindCreditHistoryOptions
  ): Promise<{ items: CompanyCreditLedgerEntryDto[]; total: number }>;
}

export interface ICompaniesService {
  createCompany(dto: CreateCompanyDto, actorAdminId?: string): Promise<CreateCompanyResult>;
  getCompanyById(id: string): Promise<CompanyEntity>;
  generateCompanyPassword(companyName: string): string;
  updateCompanyStatus(id: string, dto: UpdateCompanyStatusDto): Promise<CompanyPublicDto>;
  updateCompanyDetails(id: string, dto: UpdateCompanyDetailsDto): Promise<CompanyPublicDto>;
  updateCompanySplits(id: string, dto: UpdateCompanySplitsDto): Promise<CompanyPublicDto>;
  getCompanyDetails(id: string): Promise<CompanyDirectoryItemDto>;
  listCompanies(query: ListCompaniesQueryDto): Promise<PaginatedResult<CompanyPublicDto>>;
  getCompanyCreditStatus(id: string): Promise<CompanyCreditSummary>;
  applyCompanyCreditAdjustment(
    id: string,
    dto: CompanyCreditAdjustmentDto,
    actorAdminId?: string
  ): Promise<CompanyCreditSummary>;
  listCompanyCreditHistory(
    id: string,
    query: CompanyCreditHistoryQueryDto
  ): Promise<PaginatedResult<CompanyCreditLedgerEntryDto>>;
}
