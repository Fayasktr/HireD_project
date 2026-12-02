/**
 * ==============================================================================
 * In-Memory Admin Expenses Repository Test Helper (ADM-023 / US-055)
 * File: tests/helpers/in-memory-admin-expenses.repository.ts
 *
 * Facilitates high-speed, zero-IO unit & integration testing without PostgreSQL overhead.
 * ==============================================================================
 */

import {
  AdminExpenseEntity,
  IAdminExpensesRepository,
  ListExpensesQueryDto,
  UpdateExpenseReviewInput,
} from '../../src/modules/admin-expenses/types/admin-expenses.types.js';

export class InMemoryAdminExpensesRepository implements IAdminExpensesRepository {
  public expenses = new Map<string, AdminExpenseEntity>();

  public clear(): void {
    this.expenses.clear();
  }

  public seedExpense(expense: AdminExpenseEntity): void {
    this.expenses.set(expense.id, { ...expense });
  }

  public seedExpenses(expenses: AdminExpenseEntity[]): void {
    for (const exp of expenses) {
      this.expenses.set(exp.id, { ...exp });
    }
  }

  public async findById(id: string): Promise<AdminExpenseEntity | null> {
    const record = this.expenses.get(id);
    if (!record) return null;
    return JSON.parse(JSON.stringify(record));
  }

  public async findMany(
    query: ListExpensesQueryDto
  ): Promise<{ expenses: AdminExpenseEntity[]; total: number }> {
    let list = Array.from(this.expenses.values());

    if (query.status) {
      list = list.filter((e) => e.status === query.status);
    }
    if (query.tripId) {
      list = list.filter((e) => e.tripId === query.tripId);
    }
    if (query.driverId) {
      list = list.filter((e) => e.driverId === query.driverId);
    }
    if (query.type) {
      list = list.filter((e) => e.type === query.type);
    }

    const sortBy = query.sortBy ?? 'createdAt';
    const sortOrder = query.sortOrder ?? 'desc';

    list.sort((a, b) => {
      let valA: number;
      let valB: number;

      if (sortBy === 'amount') {
        valA = parseFloat(a.amount);
        valB = parseFloat(b.amount);
      } else {
        valA = new Date(a.createdAt).getTime();
        valB = new Date(b.createdAt).getTime();
      }

      return sortOrder === 'asc' ? valA - valB : valB - valA;
    });

    const total = list.length;
    const page = query.page && query.page > 0 ? query.page : 1;
    const limit = query.limit && query.limit > 0 ? query.limit : 20;
    const skip = (page - 1) * limit;
    const paginated = list.slice(skip, skip + limit);

    return {
      expenses: JSON.parse(JSON.stringify(paginated)),
      total,
    };
  }

  public async updateReview(
    id: string,
    input: UpdateExpenseReviewInput
  ): Promise<AdminExpenseEntity> {
    const existing = this.expenses.get(id);
    if (!existing) {
      throw new Error(`Expense with ID ${id} not found in memory repository`);
    }

    const updated: AdminExpenseEntity = {
      ...existing,
      status: input.status,
      approvedAmount: input.approvedAmount,
      rejectionReason: input.rejectionReason,
      reviewedBy: input.reviewedBy,
      reviewedAt: input.reviewedAt,
      auditNotes: input.auditNotes,
      updatedAt: new Date(),
    };

    this.expenses.set(id, updated);
    return JSON.parse(JSON.stringify(updated));
  }

  public async countByStatus(): Promise<{
    totalSubmitted: number;
    totalApproved: number;
    totalRejected: number;
  }> {
    let totalSubmitted = 0;
    let totalApproved = 0;
    let totalRejected = 0;

    for (const exp of this.expenses.values()) {
      if (exp.status === 'SUBMITTED') totalSubmitted++;
      else if (exp.status === 'APPROVED') totalApproved++;
      else if (exp.status === 'REJECTED') totalRejected++;
    }

    return { totalSubmitted, totalApproved, totalRejected };
  }
}
