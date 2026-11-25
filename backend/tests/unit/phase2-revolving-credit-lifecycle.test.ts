import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import {
  checkCreditAvailability,
  convertReservedToUsedCredit,
  estimateClientCharge,
  releaseReservedCredit,
  reserveCompanyCredit,
  restoreUsedCreditOnPayment,
} from '@shared/credit/revolving-credit.helper.js';
import { OrderIntakeTriageService } from '@modules/admin-orders/services/order-intake-triage.service.js';
import { AdminOrderEntity, OrderSource, OrderStatus } from '@modules/admin-orders/types/admin-orders.types.js';
import { BadRequestError } from '@shared/errors/app.error.js';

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
      tripType: 'POINT_TO_POINT',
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
  });
});
