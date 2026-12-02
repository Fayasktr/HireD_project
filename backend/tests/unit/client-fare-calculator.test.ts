import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { calculateClientFare } from '@/shared/pricing/client-fare-calculator.js';
import {
  upsertClientPriceChartSchema,
  upsertDriverPayoutChartSchema,
} from '@/modules/admin-price-charts/validations/price-charts.validation.js';

const flatBands = [
  { minDistanceKm: 0, maxDistanceKm: 10, baseFare: 300, ratePerKm: 0 },
  { minDistanceKm: 10, maxDistanceKm: 15, baseFare: 400, ratePerKm: 0 },
  { minDistanceKm: 15, maxDistanceKm: null, baseFare: 400, ratePerKm: 20 },
];

const tieredBands = [
  { minDistanceKm: 0, maxDistanceKm: 10, baseFare: 300, ratePerKm: 0 },
  { minDistanceKm: 10, maxDistanceKm: 20, baseFare: 0, ratePerKm: 20 },
  { minDistanceKm: 20, maxDistanceKm: null, baseFare: 0, ratePerKm: 15 },
];

describe('calculateClientFare', () => {
  it('EXCESS_KM prices flat slabs and per-km only above the band start', () => {
    expect(calculateClientFare(flatBands, 6)?.estimatedTotal).toBe(300);
    expect(calculateClientFare(flatBands, 9.9)?.estimatedTotal).toBe(300);
    expect(calculateClientFare(flatBands, 10)?.estimatedTotal).toBe(400);
    const open = calculateClientFare(flatBands, 25);
    expect(open?.estimatedTotal).toBe(600);
    expect(open?.billableKm).toBe(10);
    expect(open?.distanceFare).toBe(200);
  });

  it('PROGRESSIVE sums slabs with no price cliff at boundaries', () => {
    expect(calculateClientFare(tieredBands, 6, 'PROGRESSIVE')?.estimatedTotal).toBe(300);
    expect(calculateClientFare(tieredBands, 9.9, 'PROGRESSIVE')?.estimatedTotal).toBe(300);
    expect(calculateClientFare(tieredBands, 10.1, 'PROGRESSIVE')?.estimatedTotal).toBe(302);
    const far = calculateClientFare(tieredBands, 25, 'PROGRESSIVE');
    expect(far?.estimatedTotal).toBe(575);
    expect(far?.tiers).toHaveLength(3);
    expect(far?.tiers?.map((t) => t.tierTotal)).toEqual([300, 200, 75]);
  });

  it('TOTAL_KM keeps legacy base + total distance x rate', () => {
    const bands = [
      { minDistanceKm: 0, maxDistanceKm: 50, baseFare: 200, ratePerKm: 15 },
      { minDistanceKm: 50, maxDistanceKm: null, baseFare: 300, ratePerKm: 12 },
    ];
    expect(calculateClientFare(bands, 40, 'TOTAL_KM')?.estimatedTotal).toBe(800);
    expect(calculateClientFare(bands, 60, 'TOTAL_KM')?.estimatedTotal).toBe(1020);
  });

  it('uses Decimal rounding and accepts Decimal inputs', () => {
    const bands = [
      {
        minDistanceKm: new Prisma.Decimal(0),
        maxDistanceKm: null,
        baseFare: new Prisma.Decimal('125.50'),
        ratePerKm: new Prisma.Decimal('15.55'),
      },
    ];
    // 12.34 * 15.55 = 191.887 -> 191.89
    const res = calculateClientFare(bands, 12.34, 'TOTAL_KM');
    expect(res?.distanceFare).toBe(191.89);
    expect(res?.estimatedTotal).toBe(317.39);
  });

  it('returns null for invalid or unmatched distances', () => {
    expect(calculateClientFare(flatBands, -1)).toBeNull();
    expect(calculateClientFare(flatBands, Number.NaN)).toBeNull();
    expect(calculateClientFare([], 5)).toBeNull();
    const bounded = [{ minDistanceKm: 5, maxDistanceKm: 20, baseFare: 50, ratePerKm: 20 }];
    expect(calculateClientFare(bounded, 2)).toBeNull();
    expect(calculateClientFare(bounded, 20)).toBeNull();
  });
});

describe('price chart band validation', () => {
  const chart = (bands: unknown[], extra: Record<string, unknown> = {}) => ({
    name: 'Chart',
    bands,
    ...extra,
  });

  it('accepts flat slabs with ratePerKm 0 and defaults pricingMode to EXCESS_KM', () => {
    const parsed = upsertClientPriceChartSchema.parse(chart(flatBands));
    expect(parsed.pricingMode).toBe('EXCESS_KM');
    expect(parsed.bands[0].ratePerKm).toBe(0);
  });

  it('rejects bands with neither baseFare nor ratePerKm', () => {
    const bad = chart([{ minDistanceKm: 0, maxDistanceKm: null, baseFare: 0, ratePerKm: 0 }]);
    expect(upsertClientPriceChartSchema.safeParse(bad).success).toBe(false);
  });

  it('rejects gaps, overlaps, bad start and misplaced open-ended bands', () => {
    const gap = chart([
      { minDistanceKm: 0, maxDistanceKm: 10, baseFare: 100, ratePerKm: 0 },
      { minDistanceKm: 12, maxDistanceKm: null, baseFare: 200, ratePerKm: 0 },
    ]);
    const overlap = chart([
      { minDistanceKm: 0, maxDistanceKm: 10, baseFare: 100, ratePerKm: 0 },
      { minDistanceKm: 8, maxDistanceKm: null, baseFare: 200, ratePerKm: 0 },
    ]);
    const badStart = chart([{ minDistanceKm: 2, maxDistanceKm: null, baseFare: 100, ratePerKm: 0 }]);
    const openMiddle = chart([
      { minDistanceKm: 0, maxDistanceKm: null, baseFare: 100, ratePerKm: 0 },
      { minDistanceKm: 10, maxDistanceKm: null, baseFare: 200, ratePerKm: 0 },
    ]);
    for (const bad of [gap, overlap, badStart, openMiddle]) {
      expect(upsertClientPriceChartSchema.safeParse(bad).success).toBe(false);
    }
  });

  it('rejects unknown keys and invalid pricing mode', () => {
    expect(upsertClientPriceChartSchema.safeParse(chart(flatBands, { extra: 1 })).success).toBe(false);
    expect(upsertClientPriceChartSchema.safeParse(chart(flatBands, { pricingMode: 'FLAT' })).success).toBe(false);
    expect(
      upsertClientPriceChartSchema.parse(chart(flatBands, { pricingMode: 'PROGRESSIVE' })).pricingMode
    ).toBe('PROGRESSIVE');
  });

  it('applies continuity rules to driver payout charts', () => {
    const ok = {
      name: 'Driver',
      bands: [
        { minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
        { minDistanceKm: 10, maxDistanceKm: null, standardRate: 250, afterEightRate: 350 },
      ],
    };
    expect(upsertDriverPayoutChartSchema.safeParse(ok).success).toBe(true);
    const gap = {
      name: 'Driver',
      bands: [
        { minDistanceKm: 0, maxDistanceKm: 10, standardRate: 200, afterEightRate: 300 },
        { minDistanceKm: 11, maxDistanceKm: null, standardRate: 250, afterEightRate: 350 },
      ],
    };
    expect(upsertDriverPayoutChartSchema.safeParse(gap).success).toBe(false);
  });
});
