import { describe, expect, it } from 'vitest';
import {
  calculateChartPayout,
  ChartBand,
  isAfterEightPm,
} from '@/shared/payout/driver-chart-payout.calculator.js';

const bands: ChartBand[] = [
  { minDistanceKm: 0, maxDistanceKm: 10, standardRate: 300, afterEightRate: 400 },
  { minDistanceKm: 10, maxDistanceKm: 15, standardRate: 500, afterEightRate: 650 },
  { minDistanceKm: 15, maxDistanceKm: null, standardRate: 1850, afterEightRate: 2150 },
];

describe('driver chart payout calculator', () => {
  it('evaluates IST after-8PM window at exact boundaries', () => {
    expect(isAfterEightPm(new Date('2026-11-22T14:29:59.000Z'))).toBe(false); // 19:59:59 IST
    expect(isAfterEightPm(new Date('2026-11-22T14:30:00.000Z'))).toBe(true);  // 20:00:00 IST
    expect(isAfterEightPm(new Date('2026-11-22T00:29:59.000Z'))).toBe(true);  // 05:59:59 IST
    expect(isAfterEightPm(new Date('2026-11-22T00:30:00.000Z'))).toBe(false); // 06:00:00 IST
  });

  it('uses half-open distance bands at 9.99, 10, 14.99, and 15 km', () => {
    const daytime = new Date('2026-11-22T06:00:00.000Z'); // 11:30 IST

    expect(calculateChartPayout({ driverType: 'COMMISSION', distanceKm: 9.99, startedAt: daytime, bands })?.calculatedAmount.toFixed(2)).toBe('300.00');
    expect(calculateChartPayout({ driverType: 'COMMISSION', distanceKm: 10, startedAt: daytime, bands })?.calculatedAmount.toFixed(2)).toBe('500.00');
    expect(calculateChartPayout({ driverType: 'COMMISSION', distanceKm: 14.99, startedAt: daytime, bands })?.calculatedAmount.toFixed(2)).toBe('500.00');
    expect(calculateChartPayout({ driverType: 'COMMISSION', distanceKm: 15, startedAt: daytime, bands })?.calculatedAmount.toFixed(2)).toBe('1850.00');
  });

  it('applies default 25% and per-driver override for SALARIED without double-applying percent', () => {
    const daytime = new Date('2026-11-22T06:00:00.000Z');

    const defaultPct = calculateChartPayout({
      driverType: 'SALARIED',
      distanceKm: 20,
      startedAt: daytime,
      bands,
    });
    expect(defaultPct?.baseRate.toFixed(2)).toBe('1850.00');
    expect(defaultPct?.applicablePercent.toFixed(2)).toBe('25.00');
    expect(defaultPct?.calculatedAmount.toFixed(2)).toBe('462.50');
    expect(defaultPct?.isAfterEightPm).toBe(false);

    const overridePct = calculateChartPayout({
      driverType: 'SALARIED',
      distanceKm: 20,
      startedAt: new Date('2026-11-22T15:00:00.000Z'), // 20:30 IST
      bands,
      salaryPayoutPercent: 33.33,
    });
    expect(overridePct?.baseRate.toFixed(2)).toBe('2150.00');
    expect(overridePct?.applicablePercent.toFixed(2)).toBe('33.33');
    expect(overridePct?.calculatedAmount.toFixed(2)).toBe('716.60');
    expect(overridePct?.isAfterEightPm).toBe(true);
  });

  it('returns null when no band matches', () => {
    const result = calculateChartPayout({
      driverType: 'COMMISSION',
      distanceKm: -1,
      startedAt: new Date('2026-11-22T06:00:00.000Z'),
      bands,
    });
    expect(result).toBeNull();
  });
});
