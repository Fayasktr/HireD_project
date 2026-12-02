/**
 * ==============================================================================
 * Admin Expenses Service Domain Logic (ADM-023 / US-055)
 * File: src/modules/admin-expenses/services/admin-expenses.service.ts
 *
 * Implements business logic and state machine for In-Transit Trip Expense Audit desk.
 * Strictly enforces all 7 domain invariants:
 * 1. Expense Existence Guard (NotFoundError)
 * 2. Review Immutability (Terminal State Machine: only SUBMITTED can be reviewed)
 * 3. Decision & Action Validation (APPROVED or REJECTED)
 * 4. Approval Rules & Cap Enforcement (approvedAmount <= claimedAmount, defaults to claimed)
 * 5. Rejection Rules & Mandatory Justification (mandatory rejectionReason >= 5 chars, no approvedAmount)
 * 6. Reviewer Audit Trail (reviewedBy, reviewedAt, auditNotes)
 * 7. Enriched Listing & Summary Aggregates (pagination, filtering, status counts)
 * ==============================================================================
 */

import {
  AdminExpenseEntity,
  IAdminExpensesRepository,
  IAdminExpensesService,
  ListExpensesQueryDto,
  ListExpensesResult,
  ReviewExpenseDto,
  TripExpenseStatus,
} from '../types/admin-expenses.types.js';
import {
  NotFoundError,
  ConflictError,
  BadRequestError,
  UnauthorizedError,
} from '../../../shared/errors/app.error.js';

export class AdminExpensesService implements IAdminExpensesService {
  constructor(private readonly repository: IAdminExpensesRepository) {}

  /**
   * ADM-023: List expenses with filtering, pagination, and status counters summary
   */
  public async listExpenses(query: ListExpensesQueryDto): Promise<ListExpensesResult> {
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? Math.min(query.limit, 100) : 20;

    const { expenses, total } = await this.repository.findMany({
      ...query,
      page,
      limit,
    });

    const totalPages = Math.ceil(total / limit) || (total === 0 ? 0 : 1);
    const summary = await this.repository.countByStatus(query.regionIds);

    return {
      expenses,
      pagination: {
        total,
        page,
        limit,
        totalPages,
      },
      summary,
    };
  }

  /**
   * ADM-023: Fetch single expense detail by ID (Invariant 1)
   */
  public async getExpenseById(id: string, regionIds?: string[]): Promise<AdminExpenseEntity> {
    const expense = await this.repository.findById(id, regionIds);
    if (!expense) {
      throw new NotFoundError('Trip expense', id);
    }
    return expense;
  }

  /**
   * ADM-023: Review (Approve / Reject) a trip expense
   * Enforces Invariants 1 through 6
   */
  public async reviewExpense(
    id: string,
    reviewerAdminId: string,
    dto: ReviewExpenseDto
  ): Promise<AdminExpenseEntity> {
    // Invariant 6a: Reviewer Identity
    if (!reviewerAdminId || reviewerAdminId.trim() === '') {
      throw new UnauthorizedError('Please sign in to continue.');
    }

    // Invariant 1: Expense Existence Guard
    const expense = await this.repository.findById(id);
    if (!expense) {
      throw new NotFoundError('Trip expense', id);
    }

    // Invariant 2: Review Immutability (Terminal State Machine)
    if (expense.status !== 'SUBMITTED') {
      throw new ConflictError(
        `Expense has already been reviewed with status '${expense.status}'. Subsequent modifications are prohibited.`
      );
    }

    // Invariant 3: Decision & Action Validation
    if (dto.decision !== 'APPROVED' && dto.decision !== 'REJECTED') {
      throw new BadRequestError('Review decision must be either APPROVED or REJECTED.');
    }

    const reviewedAt = new Date();
    const auditNotes = dto.auditNotes ? dto.auditNotes.trim() : null;

    let targetStatus: TripExpenseStatus;
    let finalApprovedAmount: string | null = null;
    let finalRejectionReason: string | null = null;

    if (dto.decision === 'APPROVED') {
      // Invariant 4: Approval Rules & Cap Enforcement
      targetStatus = 'APPROVED';

      if (dto.rejectionReason && dto.rejectionReason.trim().length > 0) {
        throw new BadRequestError('Rejection reason cannot be provided when approving an expense.');
      }

      const claimedAmountNum = parseFloat(expense.amount);

      if (dto.approvedAmount !== undefined && dto.approvedAmount !== null) {
        if (dto.approvedAmount <= 0) {
          throw new BadRequestError('Approved amount must be greater than zero.');
        }

        // Float rounding tolerance (cents)
        if (dto.approvedAmount > claimedAmountNum + 0.001) {
          throw new BadRequestError(
            `Approved amount (${dto.approvedAmount.toFixed(2)}) cannot exceed claimed amount (${claimedAmountNum.toFixed(2)}).`
          );
        }

        finalApprovedAmount = dto.approvedAmount.toFixed(2);
      } else {
        // Default to full claimed amount if omitted
        finalApprovedAmount = claimedAmountNum.toFixed(2);
      }
    } else {
      // Invariant 5: Rejection Rules & Mandatory Justification
      targetStatus = 'REJECTED';

      if (!dto.rejectionReason || dto.rejectionReason.trim().length < 5) {
        throw new BadRequestError(
          'Rejection reason is required and must be at least 5 characters when rejecting an expense.'
        );
      }

      if (dto.approvedAmount !== undefined && dto.approvedAmount !== null) {
        throw new BadRequestError('Approved amount cannot be specified when rejecting an expense.');
      }

      finalRejectionReason = dto.rejectionReason.trim();
    }

    // Persist through repository
    return this.repository.updateReview(id, {
      status: targetStatus,
      approvedAmount: finalApprovedAmount,
      rejectionReason: finalRejectionReason,
      reviewedBy: reviewerAdminId,
      reviewedAt,
      auditNotes,
    });
  }
}
