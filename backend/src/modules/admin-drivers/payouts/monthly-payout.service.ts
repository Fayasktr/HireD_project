import { Prisma } from '@prisma/client';
import type { INotificationService } from '@modules/notifications/index.js';
import { notifyDriverPayoutSettlement } from '@modules/admin-drivers/services/driver-payout-notification.service.js';
import { MonthlyPayoutRepository } from './monthly-payout.repository.js';
import { z } from 'zod';
import { monthlyPayoutQuery } from './monthly-payout.validation.js';
type PayoutData = Awaited<ReturnType<MonthlyPayoutRepository['detail']>>;
export function presentMonthlyPayout(data: PayoutData, month: string) {
    let earnings = new Prisma.Decimal(0), expenses = new Prisma.Decimal(0), outstanding = new Prisma.Decimal(0);
    const trips = data.trips.map(t => {
        const amount = t.commercial?.walletCreditAmount ?? new Prisma.Decimal(0);
        const tripExpenses = t.expenses.map(e => ({ id: e.id, type: e.type, description: e.description, status: e.status, amount: e.amount.toFixed(2), approvedAmount: e.approvedAmount?.toFixed(2) ?? null }));
        const expense = t.expenses.reduce((sum, e) => e.status === 'APPROVED' ? sum.plus(e.approvedAmount ?? e.amount) : sum, new Prisma.Decimal(0));
        earnings = earnings.plus(amount);
        expenses = expenses.plus(expense);
        if (!t.commercial?.payoutBatchId && [null, 'CREDITED', 'DECIDED_BY_ADMIN'].includes(t.commercial?.payoutStatus ?? null))
            outstanding = outstanding.plus(amount);
        const odo = (t as any).odometerVerification ?? null;
        const snap = (t as any).payoutSnapshot ?? null;
        return {
            tripId: t.id,
            completedAt: t.execution?.completedAt,
            driverEarnings: amount.toFixed(2),
            earningsSource: 'walletCreditAmount',
            expenses: tripExpenses,
            totalExpenses: expense.toFixed(2),
            netContribution: amount.toFixed(2),
            startOdometerReading: odo?.startOdometerReading != null ? Number(odo.startOdometerReading) : null,
            endOdometerReading: odo?.endOdometerReading != null ? Number(odo.endOdometerReading) : null,
            startOdometerPhotoKey: odo?.startOdometerPhotoKey ?? null,
            endOdometerPhotoKey: odo?.endOdometerPhotoKey ?? null,
            odometerDistanceKm: odo?.odometerDistanceKm != null ? Number(odo.odometerDistanceKm) : null,
            gpsDistanceKm: odo?.gpsDistanceKm != null ? Number(odo.gpsDistanceKm) : null,
            discrepancyPercent: odo?.discrepancyPercent != null ? Number(odo.discrepancyPercent) : null,
            isDiscrepancyHeld: odo?.isDiscrepancyHeld ?? false,
            resolutionNote: odo?.resolutionNote ?? null,
            payoutSnapshot: snap
                ? {
                    driverType: snap.driverType,
                    baseRate: Number(snap.baseRate),
                    applicablePercent: Number(snap.applicablePercent),
                    isAfterEightPm: snap.isAfterEightPm,
                    calculatedAmount: Number(snap.calculatedAmount),
                    outsourcedAmount: snap.outsourcedAmount != null ? Number(snap.outsourcedAmount) : null,
                    isHeldForReview: snap.isHeldForReview,
                }
                : null,
        };
    });
    const fullySettled = !!data.trips.length && data.trips.every(t => !!t.commercial?.payoutBatchId);
    const driver = data.driver as any;
    const accrual = (data as any).salaryAccrual ?? null;
    return {
        driverId: data.driver.id,
        driverName: data.driver.user.fullName,
        driverType: driver.driverType ?? null,
        monthlySalary: driver.monthlySalary != null ? Number(driver.monthlySalary).toFixed(2) : null,
        salaryPayoutPercent: driver.salaryPayoutPercent != null ? Number(driver.salaryPayoutPercent).toFixed(2) : null,
        salaryAccrual: accrual
            ? {
                id: accrual.id,
                month: accrual.month,
                amount: Number(accrual.amount).toFixed(2),
                status: accrual.status,
            }
            : null,
        period: { month, year: Number(month.slice(0, 4)) },
        totalTrips: trips.length,
        totalTripEarnings: earnings.toFixed(2),
        totalExpenses: expenses.toFixed(2),
        netPayoutAmount: earnings.toFixed(2),
        outstandingAmount: outstanding.toFixed(2),
        status: data.state?.onHold ? 'ON_HOLD' : fullySettled ? 'SETTLED' : 'PENDING',
        walletBalance: data.wallet?.toFixed(2) ?? null,
        hold: data.state?.onHold ? { at: data.state.heldAt, adminId: data.state.heldByAdminId, reason: data.state.holdReason } : null,
        settlement: data.state?.settledAt ? { at: data.state.settledAt, adminId: data.state.settledByAdminId, amount: data.state.settlementAmount?.toFixed(2) } : null,
        trips,
    };
}
export class MonthlyPayoutService {
    constructor(
        private readonly repository: MonthlyPayoutRepository,
        private readonly notifications: Pick<INotificationService, 'sendToDriver'>,
    ) { }
    async list(query: z.infer<typeof monthlyPayoutQuery> & { regionIds?: string[] }) {
        const { regionIds } = query;
        const ids = await this.repository.driverIds(query.search, regionIds);
        const items = [];
        for (const { id } of ids) {
            const { trips, ...summary } = presentMonthlyPayout(await this.repository.detail(id, query.month, regionIds), query.month);
            if (query.status === 'ALL' || summary.status === query.status)
                items.push(summary);
        }
        return { items: items.slice((query.page - 1) * query.limit, query.page * query.limit), pagination: { page: query.page, limit: query.limit, total: items.length, totalPages: Math.ceil(items.length / query.limit) } };
    }
    async detail(id: string, month: string, regionIds?: string[]) { return presentMonthlyPayout(await this.repository.detail(id, month, regionIds), month); }
    async action(id: string, month: string, adminId: string, hold: boolean, reason?: string) {
        const { data, payout } = await this.repository.action(id, month, adminId, hold, reason);
        if (payout) await notifyDriverPayoutSettlement(this.notifications, payout.batchId, id, payout.amount.toFixed(2));
        return presentMonthlyPayout(data, month);
    }
}
