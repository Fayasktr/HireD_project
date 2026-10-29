/**
 * Corporate Spending & Trip Volume Analytics Automated Test Suite
 * Verifies mathematical integrity, real data aggregation, zero-baseline defaults,
 * peak detection, and service fallbacks without dummy data.
 */
import {
  buildRealSpendingData,
  generateDeterministicSpendingData,
  getCompanySpendingAnalyticsApi,
  mapBucketsToSpendingResponse,
} from '../../services/spendingAnalyticsService';
import { apiClient } from '../../services/api/apiClient';
import type { SpendingTimeframe } from '../../types/spendingAnalytics.types';
import type { TripRequestData } from '../../services/tripRequestService';

declare const process: any;

export interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

export async function runSpendingAnalyticsTests(): Promise<{ allPassed: boolean; results: TestResult[] }> {
  const results: TestResult[] = [];

  // Test 1: Zero-baseline behavior: when no trips exist, data defaults cleanly to 0
  try {
    const dailyZero = generateDeterministicSpendingData('day');
    if (!dailyZero.success || dailyZero.timeframe !== 'day') {
      throw new Error(`Expected daily timeframe, got ${dailyZero.timeframe}`);
    }
    if (dailyZero.points.length !== 7) {
      throw new Error(`Expected 7 daily points, got ${dailyZero.points.length}`);
    }
    dailyZero.points.forEach((p) => {
      if (p.spending !== 0 || p.tripsScheduled !== 0 || p.tripsCompleted !== 0 || p.avgCostPerTrip !== 0) {
        throw new Error(`Expected clean zero metric on day point without dummy data, got spending=${p.spending}`);
      }
    });
    if (dailyZero.summary.totalSpending !== 0 || dailyZero.summary.totalTripsScheduled !== 0) {
      throw new Error(`Expected zero summary total, got ${dailyZero.summary.totalSpending}`);
    }
    if (dailyZero.summary.peakPeriod.amount !== 0 || dailyZero.summary.peakPeriod.label !== 'None') {
      throw new Error(`Expected peak period 'None' with 0, got ${JSON.stringify(dailyZero.summary.peakPeriod)}`);
    }
    results.push({
      name: 'Zero-baseline provides 7 clean zero-valued intervals and zero summary without dummy numbers',
      passed: true,
    });
  } catch (err) {
    results.push({
      name: 'Zero-baseline provides 7 clean zero-valued intervals and zero summary without dummy numbers',
      passed: false,
      error: (err as Error).message,
    });
  }

  // Test 2: Real trip aggregation: aggregates actual trip data into intervals
  try {
    const now = new Date();
    const todayIso = now.toISOString();

    const mockTrips: TripRequestData[] = [
      {
        id: 'trip-1',
        code: 'TRP-001',
        status: 'COMPLETED',
        tripStatus: 'COMPLETED',
        source: 'MANUAL',
        companyId: 'comp-1',
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Sector 62, Noida',
        pickupLatitude: 28.6,
        pickupLongitude: 77.3,
        dropAddress: 'Cyber Hub, Gurugram',
        dropLatitude: 28.4,
        dropLongitude: 77.0,
        vehicleType: 'SEDAN',
        scheduledAt: todayIso,
        createdAt: todayIso,
        amount: 2500,
      } as any,
      {
        id: 'trip-2',
        code: 'TRP-002',
        status: 'RECEIVED',
        tripStatus: 'PENDING',
        source: 'MANUAL',
        companyId: 'comp-1',
        tripType: 'POINT_TO_POINT',
        pickupAddress: 'Sector 18, Noida',
        pickupLatitude: 28.5,
        pickupLongitude: 77.3,
        dropAddress: 'Connaught Place, Delhi',
        dropLatitude: 28.6,
        dropLongitude: 77.2,
        vehicleType: 'SUV',
        scheduledAt: todayIso,
        createdAt: todayIso,
        amount: 1500,
      } as any,
    ];

    const aggregated = buildRealSpendingData('day', mockTrips);
    const todayPoint = aggregated.points[aggregated.points.length - 1];

    if (todayPoint.tripsScheduled !== 2) {
      throw new Error(`Expected 2 scheduled trips today, got ${todayPoint.tripsScheduled}`);
    }
    if (todayPoint.tripsCompleted !== 1) {
      throw new Error(`Expected 1 completed trip today, got ${todayPoint.tripsCompleted}`);
    }
    if (todayPoint.spending !== 4000) {
      throw new Error(`Expected 4000 total spending today, got ${todayPoint.spending}`);
    }
    if (todayPoint.avgCostPerTrip !== 4000) {
      throw new Error(`Expected avg cost per trip 4000 (4000/1 completed), got ${todayPoint.avgCostPerTrip}`);
    }
    if (aggregated.summary.totalSpending !== 4000) {
      throw new Error(`Expected summary total spending 4000, got ${aggregated.summary.totalSpending}`);
    }
    if (aggregated.summary.peakPeriod.amount !== 4000) {
      throw new Error(`Expected peak period amount 4000, got ${aggregated.summary.peakPeriod.amount}`);
    }

    results.push({
      name: 'Real trip aggregation accurately attributes trip requests and sums spending & fulfillment',
      passed: true,
    });
  } catch (err) {
    results.push({
      name: 'Real trip aggregation accurately attributes trip requests and sums spending & fulfillment',
      passed: false,
      error: (err as Error).message,
    });
  }

  // Test 3: Monthly & Annual timeframes verify peak period identification with real trips
  try {
    const now = new Date();
    const currentMonthIso = new Date(now.getFullYear(), now.getMonth(), 5).toISOString();
    const prevMonthIso = new Date(now.getFullYear(), now.getMonth() - 1, 10).toISOString();

    const monthlyTrips: TripRequestData[] = [
      {
        id: 'trip-prev',
        scheduledAt: prevMonthIso,
        amount: 15000,
        status: 'COMPLETED',
        tripStatus: 'COMPLETED',
      } as any,
      {
        id: 'trip-curr',
        scheduledAt: currentMonthIso,
        amount: 35000,
        status: 'COMPLETED',
        tripStatus: 'COMPLETED',
      } as any,
    ];

    const monthly = buildRealSpendingData('month', monthlyTrips);
    if (monthly.points.length !== 12) {
      throw new Error(`Expected 12 monthly points, got ${monthly.points.length}`);
    }
    if (monthly.summary.peakPeriod.amount !== 35000) {
      throw new Error(
        `Expected peak amount 35000, got ${monthly.summary.peakPeriod.amount}`
      );
    }

    const annual = buildRealSpendingData('year', monthlyTrips);
    if (annual.points.length !== 4) {
      throw new Error(`Expected 4 annual points, got ${annual.points.length}`);
    }
    if (annual.summary.totalSpending !== 50000) {
      throw new Error(`Expected annual total 50000, got ${annual.summary.totalSpending}`);
    }
    results.push({
      name: 'Monthly (12) and Annual (4) datasets accurately identify peak billing periods and compute totals',
      passed: true,
    });
  } catch (err) {
    results.push({
      name: 'Monthly (12) and Annual (4) datasets accurately identify peak billing periods and compute totals',
      passed: false,
      error: (err as Error).message,
    });
  }

  // Test 4: All timeframes (day, week, month, year) satisfy type safety and non-negative boundaries
  try {
    const timeframes: SpendingTimeframe[] = ['day', 'week', 'month', 'year'];
    const expectedLengths = { day: 7, week: 8, month: 12, year: 4 };

    for (const tf of timeframes) {
      const data = buildRealSpendingData(tf, []);
      if (!data.points || data.points.length !== expectedLengths[tf]) {
        throw new Error(`Timeframe ${tf} expected ${expectedLengths[tf]} points, got ${data.points?.length}`);
      }
      for (const p of data.points) {
        if (p.spending < 0 || p.tripsScheduled < 0 || p.tripsCompleted < 0 || p.avgCostPerTrip < 0) {
          throw new Error(`Timeframe ${tf} has negative values`);
        }
      }
    }
    results.push({
      name: 'All timeframes (day, week, month, year) satisfy interval lengths and non-negative boundaries',
      passed: true,
    });
  } catch (err) {
    results.push({
      name: 'All timeframes (day, week, month, year) satisfy interval lengths and non-negative boundaries',
      passed: false,
      error: (err as Error).message,
    });
  }

  // Test 5: getCompanySpendingAnalyticsApi handles server response mapping and graceful fallback
  try {
    const originalGet = apiClient.get;

    // A. Verify official server bucket payload mapping (GET /api/v1/company/dashboard/analytics)
    (apiClient as any).get = async () => ({
      success: true,
      statusCode: 200,
      message: 'Dashboard analytics retrieved successfully.',
      data: {
        period: 'month',
        date: '2026-10-15',
        buckets: [
          {
            key: '2025-11',
            label: 'Nov 2025',
            startDate: '2025-11-01',
            endDate: '2025-11-30',
            spending: '12500.50',
            tripsScheduled: 8,
            tripsCompleted: 6,
            avgCostPerTrip: '2083.42',
          },
          {
            key: '2025-12',
            label: 'Dec 2025',
            startDate: '2025-12-01',
            endDate: '2025-12-31',
            spending: '0.00',
            tripsScheduled: 0,
            tripsCompleted: 0,
            avgCostPerTrip: '0.00',
          },
        ],
      },
    });

    const mapped = await getCompanySpendingAnalyticsApi('month');
    if (mapped.points.length !== 2 || mapped.points[0].spending !== 12500.5) {
      throw new Error(`Failed to map official server bucket payload: spending=${mapped.points[0]?.spending}`);
    }
    if (mapped.points[1].spending !== 0 || mapped.points[1].tripsScheduled !== 0) {
      throw new Error('Failed to parse empty bucket properly');
    }
    if (mapped.summary.totalSpending !== 12500.5 || mapped.summary.peakPeriod.amount !== 12500.5) {
      throw new Error(`Summary aggregation error: totalSpending=${mapped.summary.totalSpending}`);
    }

    // B. Verify direct mapBucketsToSpendingResponse with empty buckets
    const emptyMapped = mapBucketsToSpendingResponse('day', [
      {
        key: '2026-10-27',
        label: 'Today',
        startDate: '2026-10-27',
        endDate: '2026-10-27',
        spending: '0.00',
        tripsScheduled: 0,
        tripsCompleted: 0,
        avgCostPerTrip: '0.00',
      },
    ]);
    if (emptyMapped.summary.totalSpending !== 0 || emptyMapped.summary.peakPeriod.label !== 'None') {
      throw new Error('Empty bucket mapper produced non-zero peak or total');
    }

    // C. Verify fallback on network error/unreachable server (returns clean real baseline, no crash)
    (apiClient as any).get = async () => {
      throw new Error('Connection refused (mocked network failure)');
    };

    const fallback = await getCompanySpendingAnalyticsApi('day');
    if (fallback.points.length !== 7 || fallback.summary.totalSpending < 0) {
      throw new Error('Failed to fallback on network error to valid interval baseline');
    }

    // Restore original
    apiClient.get = originalGet;

    results.push({
      name: 'getCompanySpendingAnalyticsApi maps server responses and gracefully falls back to clean baseline on error',
      passed: true,
    });
  } catch (err) {
    results.push({
      name: 'getCompanySpendingAnalyticsApi maps server responses and gracefully falls back to clean baseline on error',
      passed: false,
      error: (err as Error).message,
    });
  }

  // Test 6: Pure spending formatting utilities
  try {
    const { formatCurrencyINR, formatCurrencyAxis, formatNumberINR } = await import('../../utils/spendingFormatters');
    if (formatCurrencyINR(234500) !== '₹2,34,500') {
      throw new Error(`Expected ₹2,34,500, got ${formatCurrencyINR(234500)}`);
    }
    if (formatCurrencyINR(0) !== '₹0') {
      throw new Error(`Expected ₹0, got ${formatCurrencyINR(0)}`);
    }
    if (formatCurrencyAxis(50000) !== '₹50k') {
      throw new Error(`Expected ₹50k, got ${formatCurrencyAxis(50000)}`);
    }
    if (formatCurrencyAxis(250000) !== '₹2.5L') {
      throw new Error(`Expected ₹2.5L, got ${formatCurrencyAxis(250000)}`);
    }
    if (formatCurrencyAxis(15000000) !== '₹1.5Cr') {
      throw new Error(`Expected ₹1.5Cr, got ${formatCurrencyAxis(15000000)}`);
    }
    if (formatNumberINR(115) !== '115') {
      throw new Error(`Expected 115, got ${formatNumberINR(115)}`);
    }
    if (formatNumberINR(0) !== '0') {
      throw new Error(`Expected 0, got ${formatNumberINR(0)}`);
    }
    results.push({
      name: 'spendingFormatters correctly formats INR currency, zero values, chart axis ranges (k, L, Cr), and counts',
      passed: true,
    });
  } catch (err) {
    results.push({
      name: 'spendingFormatters correctly formats INR currency, zero values, chart axis ranges (k, L, Cr), and counts',
      passed: false,
      error: (err as Error).message,
    });
  }

  const allPassed = results.every((r) => r.passed);
  return { allPassed, results };
}

// Auto-run if executed directly via tsx / node
if (typeof process !== 'undefined' && process.argv && process.argv[1]?.includes('SpendingTrendGraph.test')) {
  runSpendingAnalyticsTests().then(({ allPassed, results }) => {
    console.log(`\n--- Corporate Spending Graph Unit Tests (${allPassed ? 'ALL PASSED' : 'FAILED'}) ---`);
    for (const r of results) {
      console.log(`${r.passed ? '✓' : '✗'} ${r.name}`);
      if (r.error) console.error(`   Error: ${r.error}`);
    }
    process.exit(allPassed ? 0 : 1);
  });
}
