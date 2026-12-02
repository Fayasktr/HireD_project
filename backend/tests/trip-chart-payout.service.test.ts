import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { applyChartPayout } from '@/modules/driver-trips/repositories/trip-chart-payout.repository.js';
import { PayoutCalculationResult } from '@/modules/driver-trips/utils/trip-payout-snapshot.calculator.js';

const legacyBase: PayoutCalculationResult = {
  appliedDriverType: 'SALARIED',
  walletCreditAmount: new Prisma.Decimal('200.00'),
  companyShareAmount: new Prisma.Decimal('800.00'),
  driverSplitPercent: new Prisma.Decimal('20.00'),
  companySplitPercent: new Prisma.Decimal('80.00'),
  tripAmount: new Prisma.Decimal('1000.00'),
  payoutSnapshot: {
    driverType: 'SALARIED',
    tripAmount: '1000.00',
    driverSplitPercent: '20.00',
    perTripAllowance: '200.00',
    baseRate: null,
    perKmRate: null,
    odometerDistanceKm: '20.00',
    appliedCredit: '200.00',
    calculatedAt: '2026-11-22T12:00:00.000Z',
  },
};

const activeChart = {
  id: 'chart-1',
  bands: [
    { minDistanceKm: new Prisma.Decimal(0), maxDistanceKm: new Prisma.Decimal(15), standardRate: new Prisma.Decimal(500), afterEightRate: new Prisma.Decimal(650) },
    { minDistanceKm: new Prisma.Decimal(15), maxDistanceKm: null, standardRate: new Prisma.Decimal(1850), afterEightRate: new Prisma.Decimal(2150) },
  ],
};

describe('applyChartPayout', () => {
  it('computes SALARIED payout from chart and upserts TripPayoutSnapshot with hold flag', async () => {
    const upsert = vi.fn().mockResolvedValue({});
    const tx = {
      driverPayoutChart: { findFirst: vi.fn().mockResolvedValue(activeChart) },
      tripPayoutSnapshot: { upsert },
    } as any;

    const result = await applyChartPayout(tx, {
      tripId: 'trip-1',
      driverType: 'SALARIED',
      salaryPayoutPercent: new Prisma.Decimal('25.00'),
      startedAt: new Date('2026-11-22T06:00:00.000Z'),
      distanceKm: 20,
      isHeld: true,
      legacy: legacyBase,
    });

    expect(result.walletCreditAmount.toFixed(2)).toBe('462.50');
    expect(result.companyShareAmount?.toFixed(2)).toBe('537.50');
    expect(upsert).toHaveBeenCalledWith({
      where: { tripId: 'trip-1' },
      create: expect.objectContaining({
        tripId: 'trip-1',
        driverType: 'SALARIED',
        baseRate: new Prisma.Decimal(1850),
        applicablePercent: new Prisma.Decimal(25),
        calculatedAmount: new Prisma.Decimal('462.50'),
        outsourcedAmount: null,
        isHeldForReview: true,
      }),
      update: expect.objectContaining({
        calculatedAmount: new Prisma.Decimal('462.50'),
        isHeldForReview: true,
      }),
    });
  });

  it('persists OUTSOURCED manual share without querying driver payout chart', async () => {
    const findFirst = vi.fn();
    const upsert = vi.fn().mockResolvedValue({});
    const tx = {
      driverPayoutChart: { findFirst },
      tripPayoutSnapshot: { upsert },
    } as any;

    const outsourcedLegacy: PayoutCalculationResult = {
      ...legacyBase,
      appliedDriverType: 'OUTSOURCED',
      walletCreditAmount: new Prisma.Decimal('750.00'),
    };

    const result = await applyChartPayout(tx, {
      tripId: 'trip-2',
      driverType: 'OUTSOURCED',
      salaryPayoutPercent: null,
      startedAt: new Date('2026-11-22T15:00:00.000Z'),
      distanceKm: 12,
      isHeld: false,
      legacy: outsourcedLegacy,
    });

    expect(findFirst).not.toHaveBeenCalled();
    expect(result.walletCreditAmount.toFixed(2)).toBe('750.00');
    expect(upsert).toHaveBeenCalledWith(expect.objectContaining({
      where: { tripId: 'trip-2' },
      create: expect.objectContaining({
        driverType: 'OUTSOURCED',
        calculatedAmount: new Prisma.Decimal('750.00'),
        outsourcedAmount: new Prisma.Decimal('750.00'),
        isAfterEightPm: true,
        isHeldForReview: false,
      }),
    }));
  });

  it('falls back to legacy payout when no active chart exists', async () => {
    const upsert = vi.fn();
    const tx = {
      driverPayoutChart: { findFirst: vi.fn().mockResolvedValue(null) },
      tripPayoutSnapshot: { upsert },
    } as any;

    const result = await applyChartPayout(tx, {
      tripId: 'trip-3',
      driverType: 'COMMISSION',
      salaryPayoutPercent: null,
      startedAt: new Date('2026-11-22T06:00:00.000Z'),
      distanceKm: 20,
      isHeld: false,
      legacy: legacyBase,
    });

    expect(result).toBe(legacyBase);
    expect(upsert).not.toHaveBeenCalled();
  });
});
