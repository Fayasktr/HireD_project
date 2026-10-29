import { Prisma } from '@prisma/client';
import { BadRequestError } from '../../../shared/errors/app.error.js';

/** Decimal strings only: never round an invalid posting amount silently. */
export function ledgerAmount(value: string | Prisma.Decimal): Prisma.Decimal {
  const text = value.toString();
  if (!/^\d+(\.\d{1,2})?$/.test(text)) throw new BadRequestError('Amount must be an exact positive decimal with at most two decimal places');
  const amount = new Prisma.Decimal(text);
  if (amount.lessThanOrEqualTo(0) || amount.greaterThan('9999999999.99')) {
    throw new BadRequestError('Amount must be positive and fit DECIMAL(12,2)');
  }
  return amount;
}
