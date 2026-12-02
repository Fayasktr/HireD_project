import { randomUUID } from 'node:crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import { ConflictError, NotFoundError, BadRequestError } from '../../../shared/errors/app.error.js';
import { postDriverPayout, postTripEarning } from '../../financial-ledger/repositories/ledger-posting.repository.js';
import { monthRange } from './monthly-payout.validation.js';
export class MonthlyPayoutRepository {
    constructor(private readonly db: PrismaClient) { }
    private async read(tx: Prisma.TransactionClient, driverId: string, month: string, regionIds?: string[]) {
        const driver = await tx.driver.findUnique({
            where: { id: driverId, ...(regionIds ? { AND: [this.driverScope(regionIds)] } : {}) },
            select: {
                id: true,
                driverType: true,
                monthlySalary: true,
                salaryPayoutPercent: true,
                user: { select: { fullName: true } },
            },
        });
        if (!driver)
            throw new NotFoundError('Driver', driverId);
        const { start, end } = monthRange(month);
        const trips = await tx.trip.findMany({
            where: {
                driverId,
                ...(regionIds ? { pickupRegionId: { in: regionIds } } : {}),
                status: 'CLOSED',
                OR: [{ isBackdated: false }, { isBackdated: true, backdatedApprovedById: { not: null } }],
                closure: { outcome: 'COMPLETED' },
                execution: { completedAt: { gte: start, lt: end } },
            },
            include: {
                execution: true,
                commercial: true,
                expenses: true,
                odometerVerification: true,
                payoutSnapshot: true,
            },
            orderBy: { execution: { completedAt: 'asc' } },
        });
        const state = regionIds ? null : await tx.driverMonthlyPayout.findUnique({ where: { driverId_month: { driverId, month } } });
        const salaryAccrual = !regionIds && (tx as any).driverSalaryAccrual?.findUnique
            ? await tx.driverSalaryAccrual.findUnique({ where: { driverId_month: { driverId, month } } })
            : null;
        const movement = regionIds ? [] : await tx.financialTransaction.groupBy({ by: ['type'], where: { partyType: 'DRIVER', partyId: driverId }, _sum: { amount: true } });
        const wallet = movement.reduce((sum, row) => row.type === 'CREDIT' ? sum.plus(row._sum.amount ?? 0) : sum.minus(row._sum.amount ?? 0), new Prisma.Decimal(0));
        return { driver, trips, state, wallet: regionIds ? null : wallet, salaryAccrual };
    }
    async detail(driverId: string, month: string, regionIds?: string[]) { return this.db.$transaction(tx => this.read(tx, driverId, month, regionIds), { isolationLevel: 'RepeatableRead' }); }
    private driverScope(regionIds?: string[]): Prisma.DriverWhereInput {
        return regionIds ? {
            OR: [{ regionId: { in: regionIds } }, { assignedRegions: { some: { regionId: { in: regionIds } } } }],
        } : {};
    }
    async driverIds(search?: string, regionIds?: string[]) {
        return this.db.driver.findMany({ where: { ...this.driverScope(regionIds), ...(search ? { user: { fullName: { contains: search, mode: 'insensitive' } } } : {}) }, select: { id: true }, orderBy: [{ user: { fullName: 'asc' } }, { id: 'asc' }] });
    }
    async action(driverId: string, month: string, adminId: string, hold: boolean, reason?: string) {
        for (let attempt = 0; attempt < 3; attempt++) {
            try {
                return await this.db.$transaction(async (tx) => {
                    const data = await this.read(tx, driverId, month);
                    if (!data.trips.length)
                        throw new BadRequestError('No completed trips exist for this payout period');
                    const pending = data.trips.filter(t => !t.commercial?.payoutBatchId && t.commercial?.walletCreditAmount?.gt(0) &&
                        (t.payoutSnapshot?.driverType === 'OUTSOURCED' || t.commercial.appliedDriverType === 'OUTSOURCED'
                            ? t.commercial.payoutStatus === 'CREDITED' && Boolean(t.commercial.payoutCreditedAt)
                            : [null, 'CREDITED', 'DECIDED_BY_ADMIN'].includes(t.commercial.payoutStatus)));
                    const settled = data.trips.some(t => !!t.commercial?.payoutBatchId);
                    if (hold) {
                        if (!pending.length && settled)
                            throw new ConflictError('Settled payouts cannot be placed on hold');
                        if (!data.state?.onHold)
                            await tx.driverMonthlyPayout.upsert({ where: { driverId_month: { driverId, month } }, create: { driverId, month, onHold: true, heldAt: new Date(), heldByAdminId: adminId, holdReason: reason }, update: { onHold: true, heldAt: new Date(), heldByAdminId: adminId, holdReason: reason ?? null } });
                    }
                    else {
                        if (data.state?.onHold)
                            throw new ConflictError('Payout is on hold');
                        if (data.trips.some(t => !t.commercial?.payoutBatchId && (!t.commercial || t.commercial.walletCreditAmount === null || t.commercial.payoutStatus === 'NONE')))
                            throw new ConflictError('Some trip earnings are not finalized');
                        if (!pending.length) {
                            if (!settled)
                                throw new BadRequestError('No credited earnings available for settlement');
                            return { data };
                        }
                        const amount = pending.reduce((sum, t) => sum.plus(t.commercial!.walletCreditAmount!), new Prisma.Decimal(0));
                        const id = randomUUID();
                        for (const t of pending)
                            await postTripEarning(tx, { id: t.id, driverId }, t.commercial!.walletCreditAmount!);
                        const batch = await tx.driverPayoutBatch.create({ data: { id, batchNumber: `PO-${id}`, settledByAdminId: adminId, totalAmount: amount, tripsCount: pending.length, driversCount: 1, idempotencyKey: `monthly:${driverId}:${month}:${id}`, items: { create: { driverId, amount, tripsCount: pending.length } } } });
                        await postDriverPayout(tx, { batchId: batch.id, driverId, amount, adminId });
                        const claimed = await tx.tripCommercial.updateMany({ where: { tripId: { in: pending.map(t => t.id) }, payoutBatchId: null }, data: { payoutBatchId: batch.id, payoutStatus: 'SETTLED', settledPayoutAt: batch.settledAt } });
                        if (claimed.count !== pending.length)
                            throw new ConflictError('Earnings changed during settlement');
                        await tx.driverMonthlyPayout.upsert({ where: { driverId_month: { driverId, month } }, create: { driverId, month, settledAt: batch.settledAt, settledByAdminId: adminId, settlementAmount: amount }, update: { settledAt: batch.settledAt, settledByAdminId: adminId, settlementAmount: { increment: amount } } });
                        return { data: await this.read(tx, driverId, month), payout: { batchId: batch.id, amount } };
                    }
                    return { data: await this.read(tx, driverId, month) };
                }, { isolationLevel: 'Serializable' });
            }
            catch (error) {
                if (error instanceof Prisma.PrismaClientKnownRequestError && ['P2034', 'P2002'].includes(error.code)) {
                    if (attempt < 2)
                        continue;
                    throw new ConflictError('Payout changed concurrently; retry the request');
                }
                throw error;
            }
        }
        throw new ConflictError('Unable to complete payout operation');
    }
}
