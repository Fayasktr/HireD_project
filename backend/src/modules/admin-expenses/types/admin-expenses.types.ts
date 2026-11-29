/**
 * ==============================================================================
 * Admin Expenses Module Types & Contracts (ADM-023 / US-055)
 * File: src/modules/admin-expenses/types/admin-expenses.types.ts
 *
 * Provides domain entities, DTOs, Repository interfaces, and Service contracts
 * for In-Transit Trip Expense Audit & Receipt Approval/Rejection Desk.
 * Adheres strictly to GEMINI.md Clean Architecture & SOLID standards.
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';

export type TripExpenseStatus = 'SUBMITTED' | 'APPROVED' | 'REJECTED';

export type TripExpenseType =
  | 'FUEL'
  | 'TOLL'
  | 'PARKING'
  | 'FOOD'
  | 'ACCOMMODATION'
  | 'OTHER';

export interface TripExpenseDriverSummary {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  vehicleType?: string | null;
  vehicleNumber?: string | null;
}

export interface TripExpenseTripSummary {
  id: string;
  code: string;
  status: string;
  routeShortLabel?: string | null;
  company?: string | null;
  pickupAddress?: string | null;
  dropAddress?: string | null;
  startedAt?: Date | string | null;
  completedAt?: Date | string | null;
}

export interface TripExpenseReviewerSummary {
  id: string;
  email: string;
  role: string;
}

export interface AdminExpenseEntity {
  id: string;
  tripId: string;
  driverId: string;
  type: TripExpenseType;
  amount: string; // Decimal string representation e.g. "250.00"
  description: string | null;
  receiptPath: string | null;
  status: TripExpenseStatus;
  approvedAmount: string | null;
  rejectionReason: string | null;
  reviewedBy: string | null;
  reviewedAt: Date | null;
  auditNotes: string | null;
  createdAt: Date;
  updatedAt: Date;
  trip?: TripExpenseTripSummary;
  driver?: TripExpenseDriverSummary;
  reviewer?: TripExpenseReviewerSummary | null;
}

export interface ListExpensesQueryDto {
  regionIds?: string[];
  status?: TripExpenseStatus;
  tripId?: string;
  driverId?: string;
  type?: TripExpenseType;
  page?: number;
  limit?: number;
  sortBy?: 'createdAt' | 'amount';
  sortOrder?: 'asc' | 'desc';
}

export interface ListExpensesResult {
  expenses: AdminExpenseEntity[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
  summary: {
    totalSubmitted: number;
    totalApproved: number;
    totalRejected: number;
  };
}

export interface ReviewExpenseDto {
  decision: 'APPROVED' | 'REJECTED';
  approvedAmount?: number;
  rejectionReason?: string;
  auditNotes?: string;
}

export interface UpdateExpenseReviewInput {
  status: TripExpenseStatus;
  approvedAmount: string | null;
  rejectionReason: string | null;
  reviewedBy: string;
  reviewedAt: Date;
  auditNotes: string | null;
}

export interface IAdminExpensesRepository {
  findById(id: string, regionIds?: string[]): Promise<AdminExpenseEntity | null>;
  findMany(query: ListExpensesQueryDto): Promise<{ expenses: AdminExpenseEntity[]; total: number }>;
  updateReview(id: string, input: UpdateExpenseReviewInput): Promise<AdminExpenseEntity>;
  countByStatus(regionIds?: string[]): Promise<{ totalSubmitted: number; totalApproved: number; totalRejected: number }>;
}

export interface IAdminExpensesService {
  listExpenses(query: ListExpensesQueryDto): Promise<ListExpensesResult>;
  getExpenseById(id: string, regionIds?: string[]): Promise<AdminExpenseEntity>;
  reviewExpense(id: string, reviewerAdminId: string, dto: ReviewExpenseDto): Promise<AdminExpenseEntity>;
}

export interface IAdminExpensesController {
  listExpenses(req: Request, res: Response, next: NextFunction): Promise<void>;
  getExpenseById(req: Request, res: Response, next: NextFunction): Promise<void>;
  reviewExpense(req: Request, res: Response, next: NextFunction): Promise<void>;
}
