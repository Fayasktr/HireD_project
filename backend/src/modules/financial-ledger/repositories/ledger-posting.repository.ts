import { createHash, randomUUID } from 'node:crypto';
import { Prisma, TransactionCategory, TransactionPartyType, TransactionType } from '@prisma/client';
import { ConflictError, NotFoundError } from '../../../shared/errors/app.error.js';
import { ledgerAmount } from '../services/ledger-money.js';

export interface LedgerPosting {
  partyType: TransactionPartyType;
  partyId: string;
  type: TransactionType;
  category: TransactionCategory;
  amount: string | Prisma.Decimal;
  referenceType: string;
  referenceId: string;
  idempotencyKey: string;
  description: string;
  createdById?: string | null;
  notes?: string | null;
  utrNumber?: string | null;
  paymentMethod?: string | null;
  gatewayRef?: string | null;
  reversalOfId?: string | null;
  createdAt?: Date;
}

/** Caller supplies its domain transaction. No independent commit or mutable balance. */
export async function postLedgerEntry(tx: Prisma.TransactionClient, input: LedgerPosting) {
  const amount = ledgerAmount(input.amount).toFixed(2);
  const canonical = {
    partyType: input.partyType, partyId: input.partyId, type: input.type,
    category: input.category, amount, currency: 'INR', referenceType: input.referenceType,
    referenceId: input.referenceId, description: input.description,
    createdById: input.createdById ?? null, notes: input.notes ?? null,
    utrNumber: input.utrNumber ?? null, paymentMethod: input.paymentMethod ?? null,
    gatewayRef: input.gatewayRef ?? null, reversalOfId: input.reversalOfId ?? null,
  };
  const requestHash = createHash('sha256').update(JSON.stringify(canonical)).digest('hex');
  const id = randomUUID();
  // INSERT ON CONFLICT DO NOTHING avoids updating an immutable posted entry.
  await tx.financialTransaction.createMany({
    data: [{ ...canonical, id, transactionCode: `TXN-${id}`, idempotencyKey: input.idempotencyKey,
      requestHash, driverId: input.partyType === 'DRIVER' ? input.partyId : null,
      companyId: input.partyType === 'COMPANY' ? input.partyId : null,
      ...(input.createdAt ? { createdAt: input.createdAt } : {}),
    }],
    skipDuplicates: true,
  });
  const entry = await tx.financialTransaction.findUnique({ where: { idempotencyKey: input.idempotencyKey } });
  if (!entry || entry.requestHash !== requestHash) {
    throw new ConflictError('Ledger idempotency key or reversal conflicts with an existing posting');
  }
  return entry;
}

/** A full reversal is a new opposite posting, preserving the original audit trail. */
export async function reverseLedgerEntry(
  tx: Prisma.TransactionClient,
  id: string,
  adminId: string,
  input: { idempotencyKey: string; reason: string },
) {
  const original = await tx.financialTransaction.findUnique({ where: { id } });
  if (!original) throw new NotFoundError('Transaction', id);
  if (original.reversalOfId) throw new ConflictError('A reversal cannot itself be reversed');
  return postLedgerEntry(tx, {
    partyType: original.partyType, partyId: original.partyId,
    type: original.type === 'CREDIT' ? 'DEBIT' : 'CREDIT', category: original.category,
    amount: original.amount, referenceType: 'REVERSAL', referenceId: original.id,
    reversalOfId: original.id, idempotencyKey: input.idempotencyKey,
    description: 'Full reversal of financial transaction', notes: input.reason, createdById: adminId,
  });
}

export async function postTripEarning(
  tx: Prisma.TransactionClient,
  trip: { id: string; driverId: string },
  amount: string | Prisma.Decimal,
  createdAt?: Date,
) {
  return postLedgerEntry(tx, {
    partyType: 'DRIVER', partyId: trip.driverId, type: 'CREDIT', category: 'TRIP_EARNING',
    amount, referenceType: 'TRIP', referenceId: trip.id,
    idempotencyKey: `earning:${trip.id}:${trip.driverId}`,
    description: 'Driver trip earning', createdAt,
  });
}

export async function postDriverPayout(tx: Prisma.TransactionClient, input: {
  batchId: string; driverId: string; amount: string | Prisma.Decimal; adminId: string; createdAt?: Date;
}) {
  return postLedgerEntry(tx, {
    partyType: 'DRIVER', partyId: input.driverId, type: 'DEBIT', category: 'DRIVER_PAYOUT',
    amount: input.amount, referenceType: 'PAYOUT_BATCH', referenceId: input.batchId,
    idempotencyKey: `payout:${input.batchId}:${input.driverId}`, description: 'Driver payout settlement',
    createdById: input.adminId, createdAt: input.createdAt,
  });
}
