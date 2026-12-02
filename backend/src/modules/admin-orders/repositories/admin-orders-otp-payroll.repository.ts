import { Prisma, PrismaClient } from '@prisma/client';
import { rethrowLedgerConflict } from '@/modules/financial-ledger/repositories/ledger-conflict.js';
import { postTripEarning } from '@/modules/financial-ledger/repositories/ledger-posting.repository.js';
import { ConflictError } from '@/shared/errors/app.error.js';
import {
  FreezeOrderPayrollRepoInput,
  FreezeOrderPayrollResult,
  OrderPayrollFreezeDbRecord,
  OrderSplitPayoutDbRecord,
  OrderSplitPayoutTripDbRecord,
  OverrideOtpLockoutRepoInput,
  OverrideOtpLockoutResult,
  RegenerateOrderOtpRepoInput,
  RegenerateOrderOtpResult,
  SplitPayoutAllocationResultItemDto,
  SplitPayoutRepoInput,
  SplitPayoutResponseDto,
} from '../types/admin-orders.types.js';
import { fromPrismaOrderStatus } from './admin-orders-analytics.repository.js';
import {
  flattenTripChildren,
  parsePayrollFreezeFromNotes,
  tripChildrenInclude,
} from './order-nested.helpers.js';

export async function regenerateOrderOtp(
  prisma: PrismaClient,
  orderId: string,
  input: RegenerateOrderOtpRepoInput,
): Promise<RegenerateOrderOtpResult> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { trip: { include: { execution: true } } },
    });

    if (!order) throw new Error('Order not found');

    const updatedOrder = await tx.order.update({
      where: { id: orderId },
      data: {
        deliveryOtp: input.newOtp,
        updatedAt: input.regeneratedAt,
      },
    });

    let tripId: string | null = null;
    let tripCode: string | null = null;

    if (order.trip) {
      tripId = order.trip.id;
      tripCode = order.trip.code;
      const currentNotes = order.trip.notes ? `${order.trip.notes}\n` : '';
      const combinedNotes = `${currentNotes}${input.auditEntry}`.slice(0, 2000);

      await tx.trip.update({
        where: { id: order.trip.id },
        data: {
          notes: combinedNotes,
          updatedAt: input.regeneratedAt,
          execution: {
            upsert: {
              create: { dropOtp: input.newOtp },
              update: { dropOtp: input.newOtp },
            },
          },
        },
      });
    }

    return {
      orderId: updatedOrder.id,
      orderCode: updatedOrder.code,
      deliveryOtp: input.newOtp,
      previousOtpInvalidated: true,
      regeneratedAt: input.regeneratedAt.toISOString(),
      regeneratedBy: input.adminId,
      reason: input.reason,
      tripId,
      tripCode,
    };
  });
}

export async function overrideOtpLockout(
  prisma: PrismaClient,
  orderId: string,
  input: OverrideOtpLockoutRepoInput,
): Promise<OverrideOtpLockoutResult> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { trip: true },
    });

    if (!order) throw new Error('Order not found');

    let tripId: string | null = null;
    let tripCode: string | null = null;

    if (order.trip) {
      tripId = order.trip.id;
      tripCode = order.trip.code;
      const currentNotes = order.trip.notes ? `${order.trip.notes}\n` : '';
      const combinedNotes = `${currentNotes}${input.auditEntry}`.slice(0, 2000);

      await tx.trip.update({
        where: { id: order.trip.id },
        data: {
          notes: combinedNotes,
          updatedAt: input.overriddenAt,
        },
      });
    }

    return {
      orderId: order.id,
      orderCode: order.code,
      lockoutOverridden: true,
      telephoneVerified: true,
      receiverPhone: input.receiverPhone,
      ticketReference: input.ticketReference ?? null,
      overriddenAt: input.overriddenAt.toISOString(),
      overriddenBy: input.adminId,
      tripId,
      tripCode,
    };
  });
}

export async function findOrderForPayrollFreeze(
  prisma: PrismaClient,
  orderId: string,
): Promise<OrderPayrollFreezeDbRecord | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      fare: true,
      company: {
        select: {
          id: true,
          companyName: true,
          driverSplitPercent: true,
          companySplitPercent: true,
        },
      },
    },
  });

  if (!order) return null;

  const payroll = parsePayrollFreezeFromNotes(order.notes);
  return {
    id: order.id,
    code: order.code,
    status: fromPrismaOrderStatus(order.status),
    amount: order.fare?.amount !== null && order.fare?.amount !== undefined ? Number(order.fare.amount) : null,
    isPayrollFrozen: payroll.isPayrollFrozen,
    payrollFrozenAt: payroll.payrollFrozenAt,
    payrollFrozenBy: payroll.payrollFrozenBy,
    frozenDriverShare: payroll.frozenDriverShare,
    frozenCompanyShare: payroll.frozenCompanyShare,
    splitPayoutAllocated: payroll.splitPayoutAllocated,
    notes: order.notes,
    company: order.company
      ? {
          id: order.company.id,
          companyName: order.company.companyName,
          driverSplitPercent: Number(order.company.driverSplitPercent),
          companySplitPercent: Number(order.company.companySplitPercent),
        }
      : null,
  };
}

export async function freezeOrderPayroll(
  prisma: PrismaClient,
  orderId: string,
  input: FreezeOrderPayrollRepoInput,
): Promise<FreezeOrderPayrollResult> {
  return prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { fare: true, company: true },
    });

    if (!order) throw new Error('Order not found');

    const currentNotes = order.notes ? `${order.notes}\n` : '';
    const combinedNotes = `${currentNotes}${input.auditNote}`.slice(0, 2000);

    const updated = await tx.order.update({
      where: { id: orderId },
      data: { notes: combinedNotes },
      include: { fare: true, company: true },
    });

    return {
      orderId: updated.id,
      orderCode: updated.code,
      orderStatus: fromPrismaOrderStatus(updated.status),
      amount: Number(updated.fare?.amount ?? 0),
      driverSplitPercent: updated.company ? Number(updated.company.driverSplitPercent) : 0,
      companySplitPercent: updated.company ? Number(updated.company.companySplitPercent) : 0,
      frozenDriverShare: input.frozenDriverShare,
      frozenCompanyShare: input.frozenCompanyShare,
      isPayrollFrozen: true,
      payrollFrozenAt: input.frozenAt.toISOString(),
      payrollFrozenBy: input.adminId,
      notes: updated.notes,
    };
  });
}

export async function findOrderForSplitPayout(
  prisma: PrismaClient,
  orderId: string,
): Promise<OrderSplitPayoutDbRecord | null> {
  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      code: true,
      status: true,
      notes: true,
      fare: { select: { fareAdjustmentNote: true } },
    },
  });

  if (!order) return null;

  const payroll = parsePayrollFreezeFromNotes(order.notes);
  const rootTripRaw = await prisma.trip.findFirst({
    where: { orderId: order.id },
    include: {
      ...tripChildrenInclude,
      driver: {
        select: {
          id: true,
          driverCode: true,
          user: { select: { fullName: true } },
        },
      },
    },
  });

  const baseRecord = {
    id: order.id,
    code: order.code,
    status: fromPrismaOrderStatus(order.status),
    isPayrollFrozen: payroll.isPayrollFrozen,
    splitPayoutAllocated: payroll.splitPayoutAllocated,
    frozenDriverShare: payroll.frozenDriverShare,
    frozenCompanyShare: payroll.frozenCompanyShare,
    notes: order.notes,
    fareAdjustmentNote: order.fare?.fareAdjustmentNote ?? null,
  };

  if (!rootTripRaw) {
    return { ...baseRecord, rootTrip: null, allTrips: [] };
  }

  const tripFlat = flattenTripChildren(rootTripRaw);
  const rootTrip: OrderSplitPayoutTripDbRecord = {
    id: rootTripRaw.id,
    code: rootTripRaw.code,
    driverId: rootTripRaw.driverId,
    parentTripId: null,
    status: rootTripRaw.status,
    completedAt: tripFlat.completedAt,
    walletCreditAmount: tripFlat.walletCreditAmount,
    payoutStatus: tripFlat.payoutStatus,
    notes: rootTripRaw.notes,
    closureNote: tripFlat.closureNote,
    driver: {
      id: rootTripRaw.driver.id,
      driverCode: rootTripRaw.driver.driverCode,
      fullName: rootTripRaw.driver.user?.fullName ?? '',
    },
  };

  return { ...baseRecord, rootTrip, allTrips: [rootTrip] };
}

export async function allocateSplitPayout(
  prisma: PrismaClient,
  orderId: string,
  input: SplitPayoutRepoInput,
): Promise<SplitPayoutResponseDto> {
  return prisma.$transaction(async (tx) => {
    const source = await tx.order.findUnique({ where: { id: orderId }, select: { notes: true } });
    if (!source || parsePayrollFreezeFromNotes(source.notes).splitPayoutAllocated) {
      throw new ConflictError('Order payout has already been allocated or no longer exists');
    }

    for (const alloc of input.allocations) {
      const trip = await tx.trip.findUnique({ where: { id: alloc.tripId }, include: { commercial: true, driver: { select: { driverType: true } } } });
      if (
        !trip ||
        trip.driverId !== alloc.driverId ||
        trip.orderId !== orderId ||
        trip.commercial?.payoutBatchId ||
        trip.commercial?.payoutCreditedAt ||
        (trip.commercial?.walletCreditAmount && trip.commercial.walletCreditAmount.greaterThan(0))
      ) {
        throw new ConflictError('Trip earnings have already been recognized or ownership changed');
      }
      if (trip.driver?.driverType === 'OUTSOURCED') {
        throw new ConflictError('Use the outsourced-share workflow to pay this trip.');
      }
      await postTripEarning(tx, trip, alloc.amount.toString(), input.allocatedAt);

      const commercialData = {
        walletCreditAmount: alloc.amount,
        payoutStatus: 'DECIDED_BY_ADMIN' as const,
        payoutCreditedAt: input.allocatedAt,
      };
      const closureData = {
        closureNote: alloc.closureNote,
        closureNotedAt: input.allocatedAt,
      };

      await tx.trip.update({
        where: { id: alloc.tripId },
        data: {
          commercial: { upsert: { create: commercialData, update: commercialData } },
          closure: { upsert: { create: closureData, update: closureData } },
          ...(alloc.setCompletedAt
            ? {
                execution: {
                  upsert: {
                    create: { completedAt: input.allocatedAt },
                    update: { completedAt: input.allocatedAt },
                  },
                },
              }
            : {}),
        },
      });
    }

    const existingOrder = await tx.order.findUnique({
      where: { id: orderId },
      select: { id: true, code: true, status: true, notes: true },
    });
    if (!existingOrder) throw new Error(`Order ${orderId} not found`);

    const payroll = parsePayrollFreezeFromNotes(existingOrder.notes);
    const currentNotes = existingOrder.notes ? `${existingOrder.notes}\n` : '';
    const combinedNotes = `${currentNotes}${input.auditNote}`.slice(0, 2000);

    const updatedOrder = await tx.order.update({
      where: { id: orderId },
      data: { notes: combinedNotes },
    });

    const updatedTrips = await tx.trip.findMany({
      where: { id: { in: input.allocations.map((a) => a.tripId) } },
      include: {
        driver: {
          select: {
            id: true,
            driverCode: true,
            user: { select: { fullName: true } },
          },
        },
      },
    });

    const tripMap = new Map(updatedTrips.map((t) => [t.id, t]));
    const totalAllocated = Number(
      input.allocations.reduce((sum, item) => sum + item.amount, 0).toFixed(2),
    );

    const allocationsResult: SplitPayoutAllocationResultItemDto[] = input.allocations.map((alloc) => {
      const trip = tripMap.get(alloc.tripId);
      return {
        driverId: alloc.driverId,
        driverCode: trip?.driver.driverCode ?? '',
        driverName: trip?.driver.user?.fullName ?? '',
        tripId: alloc.tripId,
        tripCode: trip?.code ?? '',
        amount: alloc.amount,
        payoutStatus: 'DECIDED_BY_ADMIN',
        payoutCreditedAt: input.allocatedAt.toISOString(),
        notes: alloc.notes ?? null,
      };
    });

    return {
      orderId: updatedOrder.id,
      orderCode: updatedOrder.code,
      orderStatus: fromPrismaOrderStatus(updatedOrder.status),
      frozenDriverShare: payroll.frozenDriverShare ?? 0,
      totalAllocated,
      splitPayoutAllocated: true,
      allocatedAt: input.allocatedAt.toISOString(),
      allocatedBy: input.adminId,
      allocations: allocationsResult,
      notes: updatedOrder.notes,
    };
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).catch(rethrowLedgerConflict);
}
