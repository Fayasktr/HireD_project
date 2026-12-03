import type { AdjustStatementDto } from '../validations/admin-statements.validation';
/**
 * ==============================================================================
 * Admin Statements Module Types & Contracts (EPIC-16: ADM-035 to ADM-039)
 * File: src/modules/admin-statements/types/admin-statements.types.ts
 * Strict SOLID interfaces, domain entities, DTOs, and Service/Repository contracts
 * ==============================================================================
 */

import { StatementStatus } from '@prisma/client';
import { Request, Response, NextFunction } from 'express';

// ------------------------------------------------------------------------------
// Enums & Literals
// ------------------------------------------------------------------------------

export { StatementStatus };

export const EXPORT_FORMATS = ['pdf', 'csv', 'excel', 'xlsx'] as const;

export type VerificationAction = 'APPROVE' | 'REJECT';

// ------------------------------------------------------------------------------
// Domain Entities
// ------------------------------------------------------------------------------

export interface StatementEntity {
  id: string;
  statementNumber: string;
  companyId: string;
  month: string; // "YYYY-MM"
  status: StatementStatus;
  totalTripAmount: string; // PostgreSQL DECIMAL(12, 2)
  totalDriverShare: string; // PostgreSQL DECIMAL(12, 2)
  totalCompanyShare: string; // PostgreSQL DECIMAL(12, 2)
  tripsCount: number;
  creatorAdminId: string | null;
  firstApproverAdminId?: string | null;
  invoiceTotal?: number | string | null;
  creditNoteTotal?: number | string;
  refundTotal?: number | string;
  outstandingBalance?: number;
  totalExpenses?: number | string;
  firstVerifiedAt: Date | null;
  verifierAdminId: string | null;
  secondVerifiedAt: Date | null;
  publishedAt: Date | null;
  utrNumber?: string | null;
  paymentDate?: Date | null;
  bankName?: string | null;
  amountPaid?: string | null;
  settledAt?: Date | null;
  settledByAdminId?: string | null;
  notes: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface StatementLineItemEntity {
  id: string;
  statementId: string;
  tripId: string;
  tripCode: string;
  driverId: string;
  driverName: string;
  driverCode: string;
  expenses?: Array<{ id: string; type: string; amount: string; approvedAmount: string | null; status: string; description: string | null }>;
  expenseAmount?: string;
  tripAmount: string;
  driverSplitPercent: string;
  companySplitPercent: string;
  driverShare: string;
  companyShare: string;
  completedAt: Date;
  createdAt: Date;
}

/**
 * Raw persisted trip fields eligible for billing.
 * Amount/split resolution belongs to StatementBillingCalculator — not the repository.
 */
export interface EligibleTripEntity {
  id: string;
  code: string;
  driverId: string;
  driverName: string;
  driverCode: string;
  /** Raw trip.tripAmount from DB; null when unset */
  tripAmount: string | null;
  /** Raw trip.driverSplitPercent; null when unset */
  driverSplitPercent: string | null;
  /** Raw trip.companySplitPercent; null when unset */
  companySplitPercent: string | null;
  /** Raw trip.companyShareAmount; null when unset */
  companyShareAmount: string | null;
  /** Raw trip.walletCreditAmount; null when unset */
  walletCreditAmount: string | null;
  /** Reviewed odometer distance in km; null when unset */
  odometerDistanceKm?: string | null;
  /** Pricing mode of the active client price chart */
  clientPricingMode?: 'EXCESS_KM' | 'PROGRESSIVE' | 'TOTAL_KM';
  /** Active client price chart bands for company/global fallback */
  clientPriceChartBands?: Array<{
    minDistanceKm: number;
    maxDistanceKm: number | null;
    ratePerKm: number;
    baseFare: number;
  }>;
  expenses?: StatementLineItemEntity["expenses"];
  completedAt: Date;
}

export interface CompanyBillingInfoEntity {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  driverSplitPercent: string;
  companySplitPercent: string;
}

// ------------------------------------------------------------------------------
// Input DTOs
// ------------------------------------------------------------------------------

export interface GenerateStatementDraftDto {
  companyId: string;
  month: string; // "YYYY-MM"
  notes?: string;
}

export interface ListStatementsQueryDto {
  companyId?: string;
  month?: string; // "YYYY-MM"
  status?: StatementStatus;
  regionIds?: string[];
  page?: number;
  limit?: number;
  requireAllCompanyRegions?: boolean;
}

export interface StatementIdParamDto {
  id: string;
}

export interface SignOffStatementDto {
  notes?: string;
}

export interface VerifyStatementDto {
  action: VerificationAction;
  notes?: string;
}

export interface PublishStatementDto {
  notes?: string;
}

export interface SettleBankPaymentDto {
  utrNumber: string;
  paymentDate: string;
  bankName: string;
  amountPaid: number;
  notes?: string;
}

export interface ListLineItemsQueryDto {
  page?: number;
  limit?: number;
}

// ------------------------------------------------------------------------------
// Output DTOs
// ------------------------------------------------------------------------------

export interface StatementSummaryDto {
  submittedExpenses: number;
  id: string;
  statementNumber: string;
  companyId: string;
  companyName: string;
  month: string;
  status: StatementStatus;
  totalTripAmount: number;
  totalDriverShare: number;
  totalCompanyShare: number;
  tripsCount: number;
  creatorAdminId: string | null;
  creatorAdminEmail?: string;
  verifierAdminId: string | null;
  verifierAdminEmail?: string | null;
  firstApproverAdminId?: string | null;
  invoiceTotal?: number | string | null;
  creditNoteTotal?: number | string;
  refundTotal?: number | string;
  outstandingBalance?: number;
  totalExpenses?: number | string;
  firstVerifiedAt: string | null;
  secondVerifiedAt: string | null;
  publishedAt: string | null;
  utrNumber: string | null;
  paymentDate: string | null;
  bankName: string | null;
  amountPaid: number | null;
  settledAt: string | null;
  settledByAdminId: string | null;
  settledByAdminEmail?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StatementLineItemDto {
  submittedExpenses: number;
  id: string;
  statementId: string;
  tripId: string;
  tripCode: string;
  driverId: string;
  driverName: string;
  driverCode: string;
  expenses?: EligibleTripEntity["expenses"];
  expenseAmount?: number;
  tripAmount: number;
  driverSplitPercent: number;
  companySplitPercent: number;
  driverShare: number;
  companyShare: number;
  completedAt: string;
  createdAt: string;
}

export interface StatementDetailDto extends StatementSummaryDto {
  companyContactPerson: string;
  companyContactEmail: string;
  companyContactPhone: string;
  notes: string | null;
  lineItems: StatementLineItemDto[];
  drivers: Array<{ driverId: string; driverName: string; driverCode: string; tripsCount: number; tripAmount: number; driverShare: number; companyShare: number; expenseAmount: number }>;
}

export interface PaginatedStatementsDto {
  statements: StatementSummaryDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PaginatedLineItemsDto {
  lineItems: StatementLineItemDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface PublishStatementResultDto extends StatementDetailDto {
  emailDispatched: boolean;
  emailRecipient?: string;
}

// ------------------------------------------------------------------------------
// Repository Input / Query Contracts
// ------------------------------------------------------------------------------

export interface CreateStatementDraftInput {
  statementNumber: string;
  companyId: string;
  month: string;
  totalExpenses?: string;
  totalTripAmount: string;
  totalDriverShare: string;
  totalCompanyShare: string;
  tripsCount: number;
  creatorAdminId: string | null;
  notes?: string;
  lineItems: Array<{
    tripId: string;
    tripCode: string;
    driverId: string;
    driverName: string;
    driverCode: string;
    expenses?: StatementLineItemEntity["expenses"];
    expenseAmount?: string;
    tripAmount: string;
    driverSplitPercent: string;
    companySplitPercent: string;
    driverShare: string;
    companyShare: string;
    completedAt: Date;
  }>;
}

export interface UpdateStatementStatusInput {
  approvalRequestId?: string;
  rejectionReviewerId?: string;
  status: StatementStatus;
  expectedStatus?: StatementStatus;
  expectedUpdatedAt?: Date;
  firstApproverAdminId?: string | null;
  firstVerifiedAt?: Date | null;
  verifierAdminId?: string | null;
  secondVerifiedAt?: Date | null;
  publishedAt?: Date | null;
  notes?: string;
}

export interface SettleBankPaymentInput {
  status: 'PAID' | 'PUBLISHED';
  utrNumber: string;
  paymentDate: Date;
  bankName: string;
  amountPaid: string;
  settledAt: Date;
  settledByAdminId: string;
  receiptNotes?: string;
  notes?: string;
}

export interface StatementDetailWithRelations extends StatementEntity {
  company: {
    id: string;
    companyName: string;
    contactPerson: string;
    contactEmail: string;
    contactPhone: string;
  };
  creatorAdmin: {
    id: string;
    email: string;
  } | null;
  verifierAdmin?: {
    id: string;
    email: string;
  } | null;
  settledByAdmin?: {
    id: string;
    email: string;
  } | null;
  lineItems: StatementLineItemEntity[];
}

// ------------------------------------------------------------------------------
// Port Interfaces (Repository, Service, Controller)
// ------------------------------------------------------------------------------

export interface IAdminStatementsRepository {
  findByCompanyAndMonth(companyId: string, month: string): Promise<StatementEntity | null>;
  findById(id: string): Promise<StatementDetailWithRelations | null>;
  companyHasRegionAccess(companyId: string, regionIds: string[], requireAll?: boolean): Promise<boolean>;
  findByUtrNumber(utrNumber: string): Promise<StatementEntity | null>;
  findCompanyById(companyId: string): Promise<CompanyBillingInfoEntity | null>;
  findEligibleTripsForBilling(
    companyId: string,
    companyName: string,
    startDate: Date,
    endDate: Date
  ): Promise<EligibleTripEntity[]>;
  createDraftWithLineItems(input: CreateStatementDraftInput): Promise<StatementDetailWithRelations>;
  updateStatus(id: string, input: UpdateStatementStatusInput): Promise<StatementDetailWithRelations>;
  adjustStatement(id: string, actorId: string, input: AdjustStatementDto): Promise<StatementDetailWithRelations>;
  settleBankPayment(id: string, input: SettleBankPaymentInput): Promise<StatementDetailWithRelations>;
  list(query: ListStatementsQueryDto): Promise<{
    statements: StatementDetailWithRelations[];
    total: number;
  }>;
  findLineItemsByStatementId(
    statementId: string,
    pagination?: { skip?: number; take?: number }
  ): Promise<{ lineItems: StatementLineItemEntity[]; total: number }>;
}

export interface IAdminStatementsService {
  generateStatementDraft(
    creatorAdminId: string | null,
    dto: GenerateStatementDraftDto,
    creatorRole?: string,
    regionIds?: string[]
  ): Promise<StatementDetailDto>;
  listStatements(query: ListStatementsQueryDto): Promise<PaginatedStatementsDto>;
  getStatementById(id: string, regionIds?: string[], requireAll?: boolean): Promise<StatementDetailDto>;
  getStatementLineItems(id: string, query?: ListLineItemsQueryDto, regionIds?: string[], requireAll?: boolean): Promise<PaginatedLineItemsDto>;
  signOffStatement(id: string, creatorAdminId: string, dto: SignOffStatementDto, regionIds?: string[]): Promise<StatementDetailDto>;
  verifyStatement(id: string, verifierAdminId: string, dto: VerifyStatementDto, regionIds?: string[], approvalRequestId?: string): Promise<StatementDetailDto>;
  publishStatement(id: string, adminId: string, dto: PublishStatementDto, regionIds?: string[]): Promise<PublishStatementResultDto>;
  adjustStatement(id: string, actorId: string, input: AdjustStatementDto, regionIds?: string[]): Promise<StatementDetailDto>;
  settleBankPayment(id: string, adminId: string, dto: SettleBankPaymentDto, regionIds?: string[]): Promise<StatementDetailDto>;
  exportStatement(id: string, format?: ExportFormat, regionIds?: string[], requireAll?: boolean): Promise<ExportStatementResultDto>;
  exportStatements(query: ListStatementsQueryDto, format?: ExportFormat): Promise<ExportStatementResultDto>;
}

export type ExportFormat = 'pdf' | 'csv' | 'excel' | 'xlsx';

export interface ExportStatementResultDto {
  buffer: Buffer | string;
  contentType: string;
  filename: string;
}

export interface IAdminStatementsController {
  generateDraft(req: Request, res: Response, next: NextFunction): Promise<void>;
  listStatements(req: Request, res: Response, next: NextFunction): Promise<void>;
  getStatementById(req: Request, res: Response, next: NextFunction): Promise<void>;
  getStatementLineItems(req: Request, res: Response, next: NextFunction): Promise<void>;
  signOffStatement(req: Request, res: Response, next: NextFunction): Promise<void>;
  verifyStatement(req: Request, res: Response, next: NextFunction): Promise<void>;
  publishStatement(req: Request, res: Response, next: NextFunction): Promise<void>;
  adjustStatement(req: Request, res: Response, next: NextFunction): Promise<void>;
  settleBankPayment(req: Request, res: Response, next: NextFunction): Promise<void>;
  exportStatement(req: Request, res: Response, next: NextFunction, formatOverride?: ExportFormat): Promise<void>;
  exportStatements(req: Request, res: Response, next: NextFunction): Promise<void>;
}
