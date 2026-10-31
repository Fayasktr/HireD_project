import { StatementLineItemEntity } from '../types/admin-statements.types.js';

/** Sum submitted claims from the immutable statement snapshot, in minor units. */
export function submittedExpenseTotal(items: StatementLineItemEntity[]): number {
  const cents = items.reduce((total, item) => total + (item.expenses ?? [])
    .filter(expense => expense.status === 'SUBMITTED')
    .reduce((sum, expense) => sum + Math.round(Number(expense.amount) * 100), 0), 0);
  return cents / 100;
}
