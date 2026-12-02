import { NotFoundError, BadRequestError } from '@/shared/errors/app.error.js';
import {
  FreezeOrderPayrollDto,
  FreezeOrderPayrollResponseDto,
  IAdminOrdersRepository,
  OrderStatus,
  SplitPayoutAllocationRepoItem,
  SplitPayoutDto,
  SplitPayoutResponseDto,
} from '../types/admin-orders.types.js';

export class OrderPayrollService {
  constructor(private readonly repo: IAdminOrdersRepository) {}

  // freeze order commercial fare and split shares for payroll
  public async freezeOrderPayroll(
    orderId: string,
    dto: FreezeOrderPayrollDto,
    adminId: string
  ): Promise<FreezeOrderPayrollResponseDto> {
    const order = await this.repo.findOrderForPayrollFreeze(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (order.status === OrderStatus.CANCELLED) {
      throw new BadRequestError('Cannot freeze payroll for a cancelled order');
    }
    if (order.status !== OrderStatus.DELIVERED && order.status !== OrderStatus.CLOSED) {
      throw new BadRequestError('Payroll amount can only be frozen for delivered or closed orders');
    }
    if (order.amount === null || order.amount === undefined || order.amount <= 0) {
      throw new BadRequestError('Order does not have a confirmed fare amount');
    }
    if (!order.company) {
      throw new BadRequestError('Order is not associated with a corporate client company');
    }
    if (order.isPayrollFrozen) {
      throw new BadRequestError('Order payroll amount has already been frozen');
    }

    const amount = Number(order.amount);
    const driverSplitPercent = order.company.driverSplitPercent ?? 70;
    const companySplitPercent = order.company.companySplitPercent ?? 30;
    const driverShare = Number((amount * (driverSplitPercent / 100)).toFixed(2));
    const companyShare = Number((amount - driverShare).toFixed(2));

    const frozenAt = new Date();
    const trimmedNotes = dto.notes && dto.notes.trim().length > 0 ? dto.notes.trim() : null;
    const auditNote = `[${frozenAt.toISOString()}] Payroll frozen by admin ${adminId}. Driver share: ₹${driverShare.toFixed(2)} (${driverSplitPercent}%), Company share: ₹${companyShare.toFixed(2)} (${companySplitPercent}%). Total fare: ₹${amount.toFixed(2)}.${trimmedNotes ? ` Notes: ${trimmedNotes}` : ''}`;

    const result = await this.repo.freezeOrderPayroll(orderId, {
      adminId,
      frozenDriverShare: driverShare,
      frozenCompanyShare: companyShare,
      frozenAt,
      auditNote,
    });

    return {
      orderId: result.orderId,
      orderCode: result.orderCode,
      orderStatus: result.orderStatus,
      amount: result.amount,
      driverSplitPercent: result.driverSplitPercent,
      companySplitPercent: result.companySplitPercent,
      frozenDriverShare: result.frozenDriverShare,
      frozenCompanyShare: result.frozenCompanyShare,
      isPayrollFrozen: result.isPayrollFrozen,
      payrollFrozenAt: result.payrollFrozenAt,
      payrollFrozenBy: result.payrollFrozenBy,
      notes: result.notes,
    };
  }

  // allocate frozen driver payout pool across recovery tree trips
  public async allocateSplitPayout(
    orderId: string,
    dto: SplitPayoutDto,
    adminId: string
  ): Promise<SplitPayoutResponseDto> {
    const order = await this.repo.findOrderForSplitPayout(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (order.isPayrollFrozen !== true) {
      throw new BadRequestError('Order payroll must be frozen before allocating split payouts');
    }
    if (order.splitPayoutAllocated === true) {
      throw new BadRequestError('Split payout pool has already been allocated for this order');
    }
    if (order.frozenDriverShare === null || order.frozenDriverShare === undefined || order.frozenDriverShare <= 0) {
      throw new BadRequestError('Order does not have a positive frozen driver share pool');
    }

    for (const alloc of dto.allocations) {
      if (alloc.amount <= 0 || Number(alloc.amount.toFixed(2)) !== alloc.amount) {
        throw new BadRequestError('Each allocation amount must be positive and have at most 2 decimal places');
      }
    }

    const totalAllocated = Number(dto.allocations.reduce((sum, item) => sum + item.amount, 0).toFixed(2));
    if (Math.round(totalAllocated * 100) !== Math.round(Number(order.frozenDriverShare) * 100)) {
      throw new BadRequestError(
        `Total allocated amount (₹${totalAllocated.toFixed(2)}) must exactly equal the frozen driver share pool (₹${Number(order.frozenDriverShare).toFixed(2)})`
      );
    }

    const seenTripIds = new Set<string>();
    const seenDriverIds = new Set<string>();
    const tripMap = new Map(order.allTrips.map((t) => [t.id, t]));

    for (const alloc of dto.allocations) {
      if (seenTripIds.has(alloc.tripId)) {
        throw new BadRequestError('Duplicate tripId detected in payout allocations');
      }
      seenTripIds.add(alloc.tripId);
    }
    for (const alloc of dto.allocations) {
      if (seenDriverIds.has(alloc.driverId)) {
        throw new BadRequestError('Duplicate driverId detected in payout allocations');
      }
      seenDriverIds.add(alloc.driverId);
    }
    for (const alloc of dto.allocations) {
      const trip = tripMap.get(alloc.tripId);
      if (!trip) {
        throw new BadRequestError(`Trip ${alloc.tripId} does not belong to the order recovery tree`);
      }
      if (trip.driverId !== alloc.driverId) {
        throw new BadRequestError(`Driver ${alloc.driverId} is not assigned to trip ${alloc.tripId}`);
      }
    }

    const allocatedAt = new Date();
    const trimmedNotes = dto.notes && dto.notes.trim().length > 0 ? dto.notes.trim() : null;
    const breakdown = dto.allocations
      .map((a) => `Trip ${tripMap.get(a.tripId)!.code} (${tripMap.get(a.tripId)!.driver.fullName}): ₹${a.amount.toFixed(2)}`)
      .join(', ');
    const auditNote = `[${allocatedAt.toISOString()}] Split payout pool allocated by admin ${adminId}. Total: ₹${totalAllocated.toFixed(2)} across ${dto.allocations.length} drivers. Breakdown: ${breakdown}.${trimmedNotes ? ` Notes: ${trimmedNotes}` : ''}`;

    const repoAllocations: SplitPayoutAllocationRepoItem[] = dto.allocations.map((alloc) => {
      const trip = tripMap.get(alloc.tripId)!;
      return {
        tripId: alloc.tripId,
        driverId: alloc.driverId,
        amount: alloc.amount,
        closureNote: alloc.notes && alloc.notes.trim().length > 0
          ? alloc.notes.trim()
          : `Payout ₹${alloc.amount.toFixed(2)} allocated by admin ${adminId}`,
        setCompletedAt: !trip.completedAt,
        notes: alloc.notes ?? null,
      };
    });

    return this.repo.allocateSplitPayout(orderId, {
      adminId,
      allocatedAt,
      auditNote,
      allocations: repoAllocations,
    });
  }
}
