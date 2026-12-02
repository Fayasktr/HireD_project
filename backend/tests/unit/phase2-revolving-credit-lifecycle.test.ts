import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import {
  applyCreditAdjustment,
  buildCompanyCreditSummary,
  notifyCreditLimitReachedOrExceeded,
  checkCreditAvailability,
  convertReservedToUsedCredit,
  estimateClientCharge,
  releaseReservedCredit,
  reserveCompanyCredit,
  restoreUsedCreditOnPayment,
} from '@/shared/credit/revolving-credit.helper.js';
import { OrderIntakeTriageService } from '@/modules/admin-orders/services/order-intake-triage.service.js';
import { AdminOrderEntity, OrderSource, OrderStatus } from '@/modules/admin-orders/types/admin-orders.types.js';
import { BadRequestError } from '@/shared/errors/app.error.js';

describe('Phase 2 Workstream 2: Revolving Credit Limit Lifecycle', () => {
  it('computes client charge from matching ClientPriceChart band', async () => {
    const db: any = {
      clientPriceChart: {
        findFirst: vi.fn().mockResolvedValue({
          id: 'chart-1',
          pricingMode: 'EXCESS_KM',
          bands: [
            { minDistanceKm: 0, maxDistanceKm: 10, baseFare: 300, ratePerKm: 0 },
            { minDistanceKm: 10, maxDistanceKm: 50, baseFare: 300, ratePerKm: 15 },
            { minDistanceKm: 50, maxDistanceKm: null, baseFare: 900, ratePerKm: 12 },
          ],
        }),
      },
    };

    // flat slab 0-10 km
    expect(await estimateClientCharge(db, 'comp-1', 8)).toBe(300);
    // excess km in 10-50 km: 300 + (40 - 10) * 15 = 750
    expect(await estimateClientCharge(db, 'comp-1', 40)).toBe(750);

    // progressive mode
    db.clientPriceChart.findFirst.mockResolvedValueOnce({
      id: 'chart-2',
      pricingMode: 'PROGRESSIVE',
      bands: [
        { minDistanceKm: 0, maxDistanceKm: 10, baseFare: 300, ratePerKm: 0 },
        { minDistanceKm: 10, maxDistanceKm: 20, baseFare: 0, ratePerKm: 20 },
        { minDistanceKm: 20, maxDistanceKm: null, baseFare: 0, ratePerKm: 15 },
      ],
    });
    expect(await estimateClientCharge(db, 'comp-1', 25)).toBe(575);

    // rounds fractional estimated fare to whole rupees (600 + 0.31 * 25 = 607.75 -> 608)
    db.clientPriceChart.findFirst.mockResolvedValueOnce({
      id: 'chart-3',
      pricingMode: 'EXCESS_KM',
      bands: [{ minDistanceKm: 0, maxDistanceKm: null, baseFare: 600, ratePerKm: 25 }],
    });
    expect(await estimateClientCharge(db, 'comp-1', 0.31)).toBe(608);
  });

  it('detects credit limit breach and tracks reserve -> used -> payment restoration', async () => {
    let state = {
      companyId: 'comp-1',
      creditLimit: new Prisma.Decimal(10000),
      usedCredit: new Prisma.Decimal(6000),
      reservedCredit: new Prisma.Decimal(3000),
    };

    const db: any = {
      companyCreditLimit: {
        findUnique: vi.fn().mockImplementation(async () => ({ ...state })),
        update: vi.fn().mockImplementation(async ({ data }: any) => {
          if (data.reservedCredit?.increment) {
            state.reservedCredit = state.reservedCredit.plus(data.reservedCredit.increment);
          } else if (data.reservedCredit instanceof Prisma.Decimal) {
            state.reservedCredit = data.reservedCredit;
          }
          if (data.usedCredit instanceof Prisma.Decimal) {
            state.usedCredit = data.usedCredit;
          }
          return { ...state };
        }),
      },
    };

    const checkOver = await checkCreditAvailability(db, 'comp-1', 1500);
    expect(checkOver.exceedsCredit).toBe(true);
    expect(checkOver.availableCredit).toBe(1000);

    const checkWithin = await checkCreditAvailability(db, 'comp-1', 800);
    expect(checkWithin.exceedsCredit).toBe(false);

    // reserve 800 on order accept -> reservedCredit = 3800
    await reserveCompanyCredit(db, 'comp-1', 800);
    expect(state.reservedCredit.toNumber()).toBe(3800);

    // convert reserved 800 -> used 850 on trip completion
    await convertReservedToUsedCredit(db, 'comp-1', 800, 850);
    expect(state.reservedCredit.toNumber()).toBe(3000);
    expect(state.usedCredit.toNumber()).toBe(6850);

    // restore 6850 on bank settlement -> usedCredit = 0
    await restoreUsedCreditOnPayment(db, 'comp-1', '6850.00');
    expect(state.usedCredit.toNumber()).toBe(0);

    // release more than reserved clamps at 0
    await releaseReservedCredit(db, 'comp-1', 5000);
    expect(state.reservedCredit.toNumber()).toBe(0);
  });

  it('holds order in HELD_FOR_CREDIT_APPROVAL on createOrder when credit exceeded and allows admin decision', async () => {
    const heldOrder = new AdminOrderEntity({
      id: 'ord-1',
      code: 'ORD-20261124-1234',
      status: OrderStatus.HELD_FOR_CREDIT_APPROVAL,
      source: OrderSource.PHONE_WHATSAPP,
      companyId: 'comp-1',
      pickupAddress: 'Pickup St 1',
      pickupLatitude: 12.9,
      pickupLongitude: 77.6,
      dropAddress: 'Drop St 2',
      dropLatitude: 13.0,
      dropLongitude: 77.7,
      scheduledAt: new Date(),
      vehicleNeeded: 'CAR',
      automatic: false,
      isElectric: false,
      contactName: 'John',
      contactPhone: '+919999999999',
      notes: null,
      distanceKm: 25,
      etaMinutes: 45,
      amount: 5000,
      fareConfirmedAt: new Date(),
      fareConfirmedBy: null,
      fareAdjustmentNote: null,
      deliveryOtp: '1234',
      isCreditHeld: true,
      creditHeldReason: 'Order exceeds available revolving credit limit',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const repo: any = {
      findCompanyById: vi.fn().mockResolvedValue({ id: 'comp-1', isActive: true }),
      existsByCode: vi.fn().mockResolvedValue(false),
      checkCompanyCredit: vi.fn().mockResolvedValue({
        exceedsCredit: true,
        estimatedCharge: 5000,
        availableCredit: 1000,
      }),
      createOrder: vi.fn().mockResolvedValue(heldOrder),
      notifyCreditHold: vi.fn().mockResolvedValue(undefined),
      reserveCompanyCredit: vi.fn().mockResolvedValue(undefined),
      findOrderById: vi.fn().mockResolvedValue(heldOrder),
      decideCreditHoldOrder: vi.fn().mockResolvedValue(
        new AdminOrderEntity({
          ...(heldOrder as any).props,
          status: OrderStatus.ACCEPTED,
          isCreditHeld: false,
          creditHeldReason: null,
        }),
      ),
    };

    const service = new OrderIntakeTriageService(repo, {} as any, {} as any);

    const created = await service.createOrder({
      companyId: 'comp-1',
      pickupAddress: 'Pickup St 1',
      pickupLatitude: 12.9,
      pickupLongitude: 77.6,
      dropAddress: 'Drop St 2',
      dropLatitude: 13.0,
      dropLongitude: 77.7,
      scheduledAt: new Date(),
      vehicleNeeded: 'CAR',
      contactName: 'John',
      contactPhone: '+919999999999',
      amount: 5000,
    });

    expect(created.status).toBe(OrderStatus.HELD_FOR_CREDIT_APPROVAL);
    expect(repo.createOrder).toHaveBeenCalledWith(
      expect.objectContaining({
        status: OrderStatus.HELD_FOR_CREDIT_APPROVAL,
        isCreditHeld: true,
      }),
    );
    expect(repo.notifyCreditHold).toHaveBeenCalledTimes(1);
    expect(repo.reserveCompanyCredit).not.toHaveBeenCalled();

    const approved = await service.decideCreditHold(
      'ord-1',
      { action: 'APPROVE', reason: 'Approved after director confirmation' },
      'admin-1',
    );
    expect(approved.status).toBe(OrderStatus.ACCEPTED);
    expect(approved.isCreditHeld).toBe(false);
    expect(repo.decideCreditHoldOrder).toHaveBeenCalledWith(
      'ord-1',
      expect.objectContaining({
        status: OrderStatus.ACCEPTED,
        reserveAmount: 5000,
        companyId: 'comp-1',
      }),
    );

    // non-held order cannot receive credit decision
    repo.findOrderById.mockResolvedValueOnce(
      new AdminOrderEntity({ ...(heldOrder as any).props, status: OrderStatus.ACCEPTED }),
    );
    await expect(
      service.decideCreditHold('ord-1', { action: 'REJECT', reason: 'Too late' }, 'admin-1'),
    ).rejects.toThrow(BadRequestError);

    // credit-held order cannot be accepted directly via acceptOrder
    repo.findOrderById.mockResolvedValueOnce(heldOrder);
    await expect(
      service.acceptOrder('ord-1', { amount: 5000 }),
    ).rejects.toThrow('Order is held for credit approval and requires an Admin credit decision');
  });

  it('approves credit-held order with explicit fare and optional driver dispatch', async () => {
    const heldOrderNoFare = new AdminOrderEntity({
      id: 'ord-held-2',
      code: 'ORD-20261127-2002',
      status: OrderStatus.HELD_FOR_CREDIT_APPROVAL,
      source: OrderSource.B2B_PORTAL,
      companyId: 'comp-1',
      pickupAddress: 'Pickup St 1',
      pickupLatitude: 12.9,
      pickupLongitude: 77.6,
      dropAddress: 'Drop St 2',
      dropLatitude: 13.0,
      dropLongitude: 77.7,
      scheduledAt: new Date(),
      vehicleNeeded: 'CAR',
      automatic: false,
      isElectric: false,
      contactName: 'John',
      contactPhone: '+919999999999',
      notes: null,
      distanceKm: 25,
      etaMinutes: 45,
      amount: null,
      fareConfirmedAt: null,
      fareConfirmedBy: null,
      fareAdjustmentNote: null,
      deliveryOtp: null,
      isCreditHeld: true,
      creditHeldReason: 'Order exceeds available revolving credit limit',
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const repo: any = {
      findOrderById: vi.fn().mockResolvedValue(heldOrderNoFare),
      decideCreditHoldOrder: vi.fn().mockResolvedValue(
        new AdminOrderEntity({
          ...(heldOrderNoFare as any).props,
          status: OrderStatus.ACCEPTED,
          amount: 4200,
          isCreditHeld: false,
          creditHeldReason: null,
        }),
      ),
    };
    const dispatchService: any = {
      dispatchOrderInternal: vi.fn().mockResolvedValue({
        orderStatus: OrderStatus.ASSIGNED,
        trip: { id: 'trip-1', code: 'TRP-1', dropOtp: '123456' },
      }),
    };

    const service = new OrderIntakeTriageService(repo, {} as any, dispatchService);
    const result = await service.decideCreditHold(
      'ord-held-2',
      {
        action: 'APPROVE',
        reason: 'Approved by director for priority dispatch',
        amount: 4200,
        driverId: 'driver-1',
      },
      'admin-1',
    );

    expect(result.status).toBe(OrderStatus.ASSIGNED);
    expect(repo.decideCreditHoldOrder).toHaveBeenCalledWith(
      'ord-held-2',
      expect.objectContaining({
        status: OrderStatus.ACCEPTED,
        reserveAmount: 4200,
        fare: expect.objectContaining({
          amount: 4200,
          fareAdjustmentNote: 'Approved by director for priority dispatch',
        }),
      }),
    );
    expect(dispatchService.dispatchOrderInternal).toHaveBeenCalledWith(
      'ord-held-2',
      { driverId: 'driver-1', opsOverrideConfirm: undefined },
      undefined,
      'admin-1',
    );
  });
});

describe('Credit adjustments, audit ledger and limit notifications', () => {
  function createDb(initial: { limit: number; used: number; reserved: number } | null) {
    let state = initial
      ? {
          companyId: 'comp-1',
          creditLimit: new Prisma.Decimal(initial.limit),
          usedCredit: new Prisma.Decimal(initial.used),
          reservedCredit: new Prisma.Decimal(initial.reserved),
        }
      : null;
    const db: any = {
      companyCreditLimit: {
        findUnique: vi.fn().mockImplementation(async () => (state ? { ...state } : null)),
        create: vi.fn().mockImplementation(async ({ data }: any) => {
          state = { ...data };
          return { ...state };
        }),
        update: vi.fn().mockImplementation(async ({ data }: any) => {
          state = { ...state!, ...data };
          return { ...state };
        }),
      },
      companyCreditLedger: { create: vi.fn().mockResolvedValue({}) },
    };
    return { db, get: () => state! };
  }

  it('builds summary with exceeded flag when used + reserved passes limit', () => {
    expect(buildCompanyCreditSummary({ creditLimit: 100, usedCredit: 50, reservedCredit: 20 })).toEqual({
      creditLimit: 100,
      usedCredit: 50,
      reservedCredit: 20,
      availableCredit: 30,
      isCreditExceeded: false,
    });
    const over = buildCompanyCreditSummary({ creditLimit: 100, usedCredit: 90, reservedCredit: 30 });
    expect(over.availableCredit).toBe(-20);
    expect(over.isCreditExceeded).toBe(true);
    expect(buildCompanyCreditSummary(null).creditLimit).toBe(0);
  });

  it.each(['PARTIAL_PAYMENT', 'CREDIT_NOTE', 'REFUND'] as const)('%s restores used credit and writes ledger', async (type) => {
    const { db, get } = createDb({ limit: 10000, used: 6000, reserved: 1000 });
    const summary = await applyCreditAdjustment(db, {
      companyId: 'comp-1',
      type,
      amount: 2500,
      reason: 'test adjustment',
      referenceId: 'REF-1',
      actorAdminId: 'admin-1',
    });

    expect(get().usedCredit.toNumber()).toBe(3500);
    expect(get().reservedCredit.toNumber()).toBe(1000);
    expect(summary.availableCredit).toBe(5500);
    expect(db.companyCreditLedger.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId: 'comp-1',
        type,
        amount: new Prisma.Decimal(2500),
        previousUsed: new Prisma.Decimal(6000),
        newUsed: new Prisma.Decimal(3500),
        previousReserved: new Prisma.Decimal(1000),
        newReserved: new Prisma.Decimal(1000),
        referenceId: 'REF-1',
        reason: 'test adjustment',
        createdById: 'admin-1',
      }),
    });
  });

  it('clamps used credit at zero when adjustment exceeds used', async () => {
    const { db, get } = createDb({ limit: 1000, used: 100, reserved: 0 });
    const summary = await applyCreditAdjustment(db, {
      companyId: 'comp-1',
      type: 'REFUND',
      amount: 500,
      reason: 'over refund',
    });
    expect(get().usedCredit.toNumber()).toBe(0);
    expect(summary.usedCredit).toBe(0);
  });

  it('rejects non-positive amounts without touching the db', async () => {
    const { db } = createDb({ limit: 1000, used: 100, reserved: 0 });
    await expect(
      applyCreditAdjustment(db, { companyId: 'comp-1', type: 'REFUND', amount: 0, reason: 'zero' }),
    ).rejects.toThrow(BadRequestError);
    await expect(
      applyCreditAdjustment(db, { companyId: 'comp-1', type: 'REFUND', amount: -5, reason: 'neg' }),
    ).rejects.toThrow(BadRequestError);
    expect(db.companyCreditLimit.update).not.toHaveBeenCalled();
    expect(db.companyCreditLedger.create).not.toHaveBeenCalled();
  });

  it('creates a zero-limit record when the company has none', async () => {
    const { db, get } = createDb(null);
    await applyCreditAdjustment(db, { companyId: 'comp-1', type: 'CREDIT_NOTE', amount: 50, reason: 'first note' });
    expect(db.companyCreditLimit.create).toHaveBeenCalledTimes(1);
    expect(get().usedCredit.toNumber()).toBe(0);
  });

  it('writes ORDER_RESERVED ledger entry on reserve', async () => {
    const { db } = createDb({ limit: 10000, used: 0, reserved: 0 });
    await reserveCompanyCredit(db, 'comp-1', 800);
    expect(db.companyCreditLedger.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        type: 'ORDER_RESERVED',
        amount: new Prisma.Decimal(800),
        previousReserved: new Prisma.Decimal(0),
        newReserved: new Prisma.Decimal(800),
      }),
    });
  });

  it('notifies admins, accounts and the partner when limit is exceeded', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 3 });
    const db: any = {
      admin: { findMany: vi.fn().mockResolvedValue([{ userId: 'u-admin' }, { userId: 'u-acc' }]) },
      notification: { createMany },
    };
    await notifyCreditLimitReachedOrExceeded(
      db,
      'comp-1',
      buildCompanyCreditSummary({ creditLimit: 1000, usedCredit: 900, reservedCredit: 300 }),
    );

    expect(db.admin.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: expect.objectContaining({ role: { in: ['ADMIN', 'SUPER_ADMIN', 'ACCOUNTS'] } }) }),
    );
    const rows = createMany.mock.calls[0][0].data;
    expect(rows).toHaveLength(3);
    expect(rows.map((r: any) => r.userId)).toEqual(['u-admin', 'u-acc', null]);
    expect(rows.every((r: any) => r.type === 'CREDIT_LIMIT_EXCEEDED' && r.companyId === 'comp-1')).toBe(true);
  });

  it('uses REACHED type when available is exactly zero', async () => {
    const createMany = vi.fn().mockResolvedValue({ count: 1 });
    const db: any = { admin: { findMany: vi.fn().mockResolvedValue([]) }, notification: { createMany } };
    await notifyCreditLimitReachedOrExceeded(
      db,
      'comp-1',
      buildCompanyCreditSummary({ creditLimit: 1000, usedCredit: 700, reservedCredit: 300 }),
    );
    expect(createMany.mock.calls[0][0].data[0].type).toBe('CREDIT_LIMIT_REACHED');
  });

  it('does not notify when credit remains or no limit is set', async () => {
    const createMany = vi.fn();
    const db: any = { admin: { findMany: vi.fn() }, notification: { createMany } };
    await notifyCreditLimitReachedOrExceeded(
      db,
      'comp-1',
      buildCompanyCreditSummary({ creditLimit: 1000, usedCredit: 100, reservedCredit: 0 }),
    );
    await notifyCreditLimitReachedOrExceeded(
      db,
      'comp-1',
      buildCompanyCreditSummary({ creditLimit: 0, usedCredit: 0, reservedCredit: 0 }),
    );
    expect(createMany).not.toHaveBeenCalled();
  });

  it('reserve triggers a notification once the limit is crossed', async () => {
    const { db } = createDb({ limit: 1000, used: 800, reserved: 0 });
    db.admin = { findMany: vi.fn().mockResolvedValue([{ userId: 'u-admin' }]) };
    db.notification = { createMany: vi.fn().mockResolvedValue({ count: 2 }) };
    await reserveCompanyCredit(db, 'comp-1', 300);
    expect(db.notification.createMany).toHaveBeenCalledTimes(1);
    expect(db.notification.createMany.mock.calls[0][0].data[0].type).toBe('CREDIT_LIMIT_EXCEEDED');
  });
});
