import { Prisma, PrismaClient } from '@prisma/client';

type DbClient = PrismaClient | Prisma.TransactionClient;

export interface CreditCheckResult {
  exceedsCredit: boolean;
  creditLimit: number;
  usedCredit: number;
  reservedCredit: number;
  availableCredit: number;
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

  if (!chart || chart.bands.length === 0) {
    return 0;
  }

  const band = chart.bands.find((b) => {
    const min = Number(b.minDistanceKm);
    const max = b.maxDistanceKm != null ? Number(b.maxDistanceKm) : Infinity;
    return distanceKm >= min && distanceKm < max;
  });

  if (!band) {
    return 0;
  }

  const baseFare = new Prisma.Decimal(band.baseFare);
  const ratePerKm = new Prisma.Decimal(band.ratePerKm);
  const dist = new Prisma.Decimal(distanceKm);
  return Number(baseFare.plus(dist.mul(ratePerKm)).toFixed(2));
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

// increment reservedCredit when an order is accepted
export async function reserveCompanyCredit(
  tx: DbClient,
  companyId: string,
  amount: number | string | Prisma.Decimal,
): Promise<void> {
  const dec = new Prisma.Decimal(amount);
  if (dec.lte(0)) return;

  const existing = await tx.companyCreditLimit.findUnique({ where: { companyId } });
  if (!existing) return;

  await tx.companyCreditLimit.update({
    where: { companyId },
    data: { reservedCredit: { increment: dec } },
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

  const existing = await tx.companyCreditLimit.findUnique({ where: { companyId } });
  if (!existing) return;

  const nextReserved = existing.reservedCredit.minus(dec);
  await tx.companyCreditLimit.update({
    where: { companyId },
    data: {
      reservedCredit: nextReserved.isNegative() ? new Prisma.Decimal(0) : nextReserved,
    },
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

  const existing = await tx.companyCreditLimit.findUnique({ where: { companyId } });
  if (!existing) return;

  const nextReserved = existing.reservedCredit.minus(reservedDec.gt(0) ? reservedDec : 0);
  const nextUsed = existing.usedCredit.plus(finalDec.gt(0) ? finalDec : 0);

  await tx.companyCreditLimit.update({
    where: { companyId },
    data: {
      reservedCredit: nextReserved.isNegative() ? new Prisma.Decimal(0) : nextReserved,
      usedCredit: nextUsed,
    },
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

  const existing = await tx.companyCreditLimit.findUnique({ where: { companyId } });
  if (!existing) return;

  const nextUsed = existing.usedCredit.minus(dec);
  await tx.companyCreditLimit.update({
    where: { companyId },
    data: {
      usedCredit: nextUsed.isNegative() ? new Prisma.Decimal(0) : nextUsed,
    },
  });
}

// notify ADMIN and ACCOUNTS staff when an order is placed on credit hold
export async function notifyCreditHoldAdmins(
  db: DbClient,
  companyId: string,
  orderCode: string,
  estimatedCharge: number,
  availableCredit: number,
): Promise<void> {
  const staff = await db.admin.findMany({
    where: {
      role: { in: ['ADMIN', 'SUPER_ADMIN', 'ACCOUNTS'] },
      user: { status: 'ACTIVE' },
    },
    select: { userId: true },
  });

  if (staff.length === 0) return;

  await db.notification.createMany({
    data: staff.map((admin) => ({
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
  });
}
