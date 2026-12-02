import { CompanyCreditLedgerType, Prisma, PrismaClient } from '@prisma/client';
import { notificationService } from '@modules/notifications/index';
import { BadRequestError } from '@shared/errors/app.error';
import { calculateClientFare } from '@shared/pricing/client-fare-calculator';

export type CreditHoldCompanyNotifier = (payload: {
  companyId: string;
  title: string;
  body: string;
  type: string;
  skipPersist?: boolean;
  data?: Record<string, string>;
}) => Promise<unknown> | void;

type DbClient = PrismaClient | Prisma.TransactionClient;

export const MAX_CREDIT_AMOUNT = 1_000_000_000;

export interface CreditCheckResult {
  exceedsCredit: boolean;
  creditLimit: number;
  usedCredit: number;
  reservedCredit: number;
  availableCredit: number;
}

// load active price chart for company or default
async function findActiveClientPriceChart(db: DbClient, companyId: string) {
  let chart = await db.clientPriceChart.findFirst({
    where: { companyId, isActive: true },
    orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
    include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
  });

  if (!chart) {
    chart = await db.clientPriceChart.findFirst({
      where: { companyId: null, isDefault: true, isActive: true },
      orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
      include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
    });
  }

  return chart && chart.bands.length > 0 ? chart : null;
}

// estimate client billable amount using active price chart for company or global default
export async function estimateClientCharge(
  db: DbClient,
  companyId: string,
  distanceKm: number | null | undefined,
): Promise<number> {
  if (distanceKm == null || !Number.isFinite(distanceKm) || distanceKm <= 0) {
    return 0;
  }

  const chart = await findActiveClientPriceChart(db, companyId);
  if (!chart) {
    return 0;
  }

  const calc = calculateClientFare(chart.bands, distanceKm, chart.pricingMode);
  return calc
    ? new Prisma.Decimal(calc.estimatedTotal)
        .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP)
        .toNumber()
    : 0;
}

// batch estimate client charges for multiple distances using one chart lookup
export async function estimateClientChargesForDistances(
  db: DbClient,
  companyId: string,
  distances: Array<number | null | undefined>,
): Promise<Array<number | null>> {
  const hasValidDistance = distances.some((d) => d != null && Number.isFinite(d) && d > 0);
  if (!hasValidDistance) {
    return distances.map(() => null);
  }

  const chart = await findActiveClientPriceChart(db, companyId);
  if (!chart) {
    return distances.map(() => null);
  }

  return distances.map((distanceKm) => {
    if (distanceKm == null || !Number.isFinite(distanceKm) || distanceKm <= 0) {
      return null;
    }
    const calc = calculateClientFare(chart.bands, distanceKm, chart.pricingMode);
    if (!calc) return null;
    const rounded = new Prisma.Decimal(calc.estimatedTotal)
      .toDecimalPlaces(0, Prisma.Decimal.ROUND_HALF_UP)
      .toNumber();
    return rounded > 0 ? rounded : null;
  });
}

// check whether adding estimatedCharge exceeds company's revolving credit limit
export async function checkCreditAvailability(
  db: DbClient,
  companyId: string,
  estimatedCharge: number,
): Promise<CreditCheckResult> {
  const record = await db.companyCreditLimit.findUnique({ where: { companyId } });
  const creditLimit = record ? Number(record.creditLimit) : 0;
  const usedCredit = record ? Number(record.usedCredit) : 0;
  const reservedCredit = record ? Number(record.reservedCredit) : 0;
  const availableCredit = Number((creditLimit - usedCredit - reservedCredit).toFixed(2));

  if (creditLimit <= 0) {
    return { exceedsCredit: false, creditLimit, usedCredit, reservedCredit, availableCredit };
  }

  const exceedsCredit = usedCredit + reservedCredit + estimatedCharge > creditLimit;
  return { exceedsCredit, creditLimit, usedCredit, reservedCredit, availableCredit };
}

export type CreditAdjustmentType = 'PARTIAL_PAYMENT' | 'CREDIT_NOTE' | 'REFUND';

export interface CompanyCreditSummary {
  creditLimit: number;
  usedCredit: number;
  reservedCredit: number;
  availableCredit: number;
  isCreditExceeded: boolean;
}

interface CreditSnapshot {
  creditLimit: Prisma.Decimal;
  usedCredit: Prisma.Decimal;
  reservedCredit: Prisma.Decimal;
}

interface LedgerEntryInput {
  companyId: string;
  type: CompanyCreditLedgerType;
  amount: Prisma.Decimal;
  before: CreditSnapshot;
  after: CreditSnapshot;
  referenceId?: string | null;
  reason?: string | null;
  actorAdminId?: string | null;
}

export interface CreditAdjustmentInput {
  companyId: string;
  type: CreditAdjustmentType;
  amount: number | string | Prisma.Decimal;
  reason: string;
  referenceId?: string | null;
  actorAdminId?: string | null;
}

const ZERO = new Prisma.Decimal(0);

function toSnapshot(
  record: { creditLimit: Prisma.Decimal; usedCredit: Prisma.Decimal; reservedCredit: Prisma.Decimal } | null | undefined,
): CreditSnapshot {
  return {
    creditLimit: record ? new Prisma.Decimal(record.creditLimit) : ZERO,
    usedCredit: record ? new Prisma.Decimal(record.usedCredit) : ZERO,
    reservedCredit: record ? new Prisma.Decimal(record.reservedCredit) : ZERO,
  };
}

// build credit summary from a limit record
export function buildCompanyCreditSummary(
  record: { creditLimit: Prisma.Decimal | number; usedCredit: Prisma.Decimal | number; reservedCredit: Prisma.Decimal | number } | null | undefined,
): CompanyCreditSummary {
  const limit = new Prisma.Decimal(record?.creditLimit ?? 0);
  const used = new Prisma.Decimal(record?.usedCredit ?? 0);
  const reserved = new Prisma.Decimal(record?.reservedCredit ?? 0);
  const available = limit.minus(used).minus(reserved);
  return {
    creditLimit: limit.toNumber(),
    usedCredit: used.toNumber(),
    reservedCredit: reserved.toNumber(),
    availableCredit: Number(available.toFixed(2)),
    isCreditExceeded: available.isNegative(),
  };
}

// write an audit row for a credit change
export async function recordCompanyCreditLedger(db: DbClient, entry: LedgerEntryInput) {
  if (!(db as any).companyCreditLedger?.create) return null;
  return db.companyCreditLedger.create({
    data: {
      companyId: entry.companyId,
      type: entry.type,
      amount: entry.amount,
      previousLimit: entry.before.creditLimit,
      newLimit: entry.after.creditLimit,
      previousUsed: entry.before.usedCredit,
      newUsed: entry.after.usedCredit,
      previousReserved: entry.before.reservedCredit,
      newReserved: entry.after.reservedCredit,
      referenceId: entry.referenceId ?? null,
      reason: entry.reason ?? null,
      createdById: entry.actorAdminId ?? null,
    },
  });
}

// notify staff and the partner when the limit is reached or exceeded
export async function notifyCreditLimitReachedOrExceeded(
  db: DbClient,
  companyId: string,
  summary: CompanyCreditSummary,
): Promise<void> {
  if (summary.creditLimit <= 0 || summary.availableCredit > 0) return;
  if (!(db as any).admin?.findMany || !(db as any).notification?.createMany) return;

  const exceeded = summary.availableCredit < 0;
  const type = exceeded ? 'CREDIT_LIMIT_EXCEEDED' : 'CREDIT_LIMIT_REACHED';
  const title = exceeded ? 'Credit limit exceeded' : 'Credit limit reached';
  const body = `Used ₹${summary.usedCredit.toFixed(2)} and reserved ₹${summary.reservedCredit.toFixed(2)} of ₹${summary.creditLimit.toFixed(2)} credit limit.`;
  const data = { companyId, ...summary };

  const staff = await db.admin.findMany({
    where: {
      role: { in: ['ADMIN', 'SUPER_ADMIN', 'ACCOUNTS'] },
      user: { status: 'ACTIVE' },
    },
    select: { userId: true },
  });

  await db.notification.createMany({
    data: [
      ...staff.map((admin) => ({ userId: admin.userId, companyId, title, body, type, data })),
      { userId: null, companyId, title, body, type, data },
    ],
  });
}

async function applyCreditChange(
  tx: DbClient,
  params: {
    companyId: string;
    type: CompanyCreditLedgerType;
    amount: Prisma.Decimal;
    next: (before: CreditSnapshot) => Pick<CreditSnapshot, 'usedCredit' | 'reservedCredit'>;
    referenceId?: string | null;
    reason?: string | null;
    actorAdminId?: string | null;
    notify?: boolean;
  },
): Promise<CompanyCreditSummary | null> {
  const existing = await tx.companyCreditLimit.findUnique({ where: { companyId: params.companyId } });
  if (!existing) return null;

  const before = toSnapshot(existing);
  const changed = params.next(before);
  const after: CreditSnapshot = { creditLimit: before.creditLimit, ...changed };

  await tx.companyCreditLimit.update({
    where: { companyId: params.companyId },
    data: { usedCredit: after.usedCredit, reservedCredit: after.reservedCredit },
  });

  await recordCompanyCreditLedger(tx, {
    companyId: params.companyId,
    type: params.type,
    amount: params.amount,
    before,
    after,
    referenceId: params.referenceId,
    reason: params.reason,
    actorAdminId: params.actorAdminId,
  });

  const summary = buildCompanyCreditSummary(after);
  if (params.notify) await notifyCreditLimitReachedOrExceeded(tx, params.companyId, summary);
  return summary;
}

function clampZero(value: Prisma.Decimal): Prisma.Decimal {
  return value.isNegative() ? ZERO : value;
}

// increment reservedCredit when an order is accepted
export async function reserveCompanyCredit(
  tx: DbClient,
  companyId: string,
  amount: number | string | Prisma.Decimal,
): Promise<void> {
  const dec = new Prisma.Decimal(amount);
  if (dec.lte(0)) return;

  await applyCreditChange(tx, {
    companyId,
    type: 'ORDER_RESERVED',
    amount: dec,
    next: (b) => ({ usedCredit: b.usedCredit, reservedCredit: b.reservedCredit.plus(dec) }),
    notify: true,
  });
}

// decrement reservedCredit when an accepted order is cancelled or rejected
export async function releaseReservedCredit(
  tx: DbClient,
  companyId: string,
  amount: number | string | Prisma.Decimal,
): Promise<void> {
  const dec = new Prisma.Decimal(amount);
  if (dec.lte(0)) return;

  await applyCreditChange(tx, {
    companyId,
    type: 'RESERVATION_RELEASED',
    amount: dec,
    next: (b) => ({ usedCredit: b.usedCredit, reservedCredit: clampZero(b.reservedCredit.minus(dec)) }),
  });
}

// transfer credit from reservedCredit to usedCredit on trip completion
export async function convertReservedToUsedCredit(
  tx: DbClient,
  companyId: string,
  reservedAmount: number | string | Prisma.Decimal,
  finalAmount: number | string | Prisma.Decimal,
): Promise<void> {
  const reservedDec = new Prisma.Decimal(reservedAmount);
  const finalDec = new Prisma.Decimal(finalAmount);
  if (reservedDec.lte(0) && finalDec.lte(0)) return;

  await applyCreditChange(tx, {
    companyId,
    type: 'TRIP_BILLED',
    amount: finalDec.gt(0) ? finalDec : ZERO,
    next: (b) => ({
      usedCredit: b.usedCredit.plus(finalDec.gt(0) ? finalDec : 0),
      reservedCredit: clampZero(b.reservedCredit.minus(reservedDec.gt(0) ? reservedDec : 0)),
    }),
    notify: true,
  });
}

// restore revolving credit by decrementing usedCredit on statement bank settlement
export async function restoreUsedCreditOnPayment(
  tx: DbClient,
  companyId: string,
  amountPaid: number | string | Prisma.Decimal,
): Promise<void> {
  const dec = new Prisma.Decimal(amountPaid);
  if (dec.lte(0)) return;

  await applyCreditChange(tx, {
    companyId,
    type: 'PAYMENT_RECEIVED',
    amount: dec,
    next: (b) => ({ usedCredit: clampZero(b.usedCredit.minus(dec)), reservedCredit: b.reservedCredit }),
  });
}

// partial payment, credit note or refund restores used credit
export async function applyCreditAdjustment(
  tx: DbClient,
  input: CreditAdjustmentInput,
): Promise<CompanyCreditSummary> {
  const dec = new Prisma.Decimal(input.amount);
  if (dec.lte(0)) {
    throw new BadRequestError('Adjustment amount must be greater than zero');
  }

  const existing = await tx.companyCreditLimit.findUnique({ where: { companyId: input.companyId } });
  if (!existing) {
    await tx.companyCreditLimit.create({
      data: {
        companyId: input.companyId,
        creditLimit: ZERO,
        usedCredit: ZERO,
        reservedCredit: ZERO,
        updatedById: input.actorAdminId ?? null,
      },
    });
  }

  const summary = await applyCreditChange(tx, {
    companyId: input.companyId,
    type: input.type,
    amount: dec,
    next: (b) => ({ usedCredit: clampZero(b.usedCredit.minus(dec)), reservedCredit: b.reservedCredit }),
    referenceId: input.referenceId,
    reason: input.reason,
    actorAdminId: input.actorAdminId,
  });

  return summary ?? buildCompanyCreditSummary(null);
}

// adjust reserved or used credit by signed delta when an order or trip fare changes
export async function adjustCompanyCreditDelta(
  tx: DbClient,
  input: {
    companyId: string;
    delta: number | string | Prisma.Decimal;
    target: 'USED' | 'RESERVED';
    referenceId?: string | null;
    reason?: string | null;
    actorAdminId?: string | null;
  },
): Promise<CompanyCreditSummary | null> {
  const deltaDec = new Prisma.Decimal(input.delta);
  if (deltaDec.isZero()) return null;

  const isIncrease = deltaDec.gt(0);
  const absDec = deltaDec.abs();
  const type: CompanyCreditLedgerType = isIncrease
    ? input.target === 'USED'
      ? 'TRIP_BILLED'
      : 'ORDER_RESERVED'
    : 'CREDIT_NOTE';

  return applyCreditChange(tx, {
    companyId: input.companyId,
    type,
    amount: absDec,
    next: (b) =>
      input.target === 'USED'
        ? { usedCredit: clampZero(b.usedCredit.plus(deltaDec)), reservedCredit: b.reservedCredit }
        : { usedCredit: b.usedCredit, reservedCredit: clampZero(b.reservedCredit.plus(deltaDec)) },
    referenceId: input.referenceId,
    reason: input.reason,
    actorAdminId: input.actorAdminId,
    notify: isIncrease,
  });
}

// notify ADMIN and ACCOUNTS staff when an order is placed on credit hold
export async function notifyCreditHoldAdmins(
  db: DbClient,
  companyId: string,
  orderCode: string,
  estimatedCharge: number,
  availableCredit: number,
  sendToCompany?: CreditHoldCompanyNotifier,
): Promise<void> {
  const staff = await db.admin.findMany({
    where: {
      role: { in: ['ADMIN', 'SUPER_ADMIN', 'ACCOUNTS'] },
      user: { status: 'ACTIVE' },
    },
    select: { userId: true },
  });

  const companyNotification = {
    userId: null,
    companyId,
    title: 'Revolving Credit Limit Reached',
    body: `Order ${orderCode} (estimated ₹${estimatedCharge.toFixed(2)}) exceeded your available credit (₹${availableCredit.toFixed(2)} remaining) and is held for Admin approval.`,
    type: 'CREDIT_LIMIT_EXCEEDED',
    data: {
      orderCode,
      companyId,
      estimatedCharge,
      availableCredit,
    },
  };

  await db.notification.createMany({
    data: [
      companyNotification,
      ...staff.map((admin) => ({
        userId: admin.userId,
        companyId,
        title: `Order ${orderCode} held for credit approval`,
        body: `Order ${orderCode} (estimated ₹${estimatedCharge.toFixed(2)}) exceeds available credit (₹${availableCredit.toFixed(2)}).`,
        type: 'ORDER_HELD_FOR_CREDIT',
        data: {
          orderCode,
          companyId,
          estimatedCharge,
          availableCredit,
        },
      })),
    ],
  });

  const notifyCompany = sendToCompany ?? ((payload: Parameters<typeof notificationService.sendToCompany>[0]) => notificationService.sendToCompany(payload));
  if (typeof notifyCompany === 'function') {
    void notifyCompany({
      companyId,
      title: companyNotification.title,
      body: companyNotification.body,
      type: companyNotification.type,
      skipPersist: true,
      data: {
        orderCode,
        companyId,
        estimatedCharge: estimatedCharge.toFixed(2),
        availableCredit: availableCredit.toFixed(2),
      },
    });
  }
}
