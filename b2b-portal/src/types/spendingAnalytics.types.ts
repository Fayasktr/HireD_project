/**
 * Corporate Spending & Trip Volume Analytics Types
 * Represents granular billing disbursements and scheduled trip volume across intervals.
 */

export type SpendingTimeframe = 'day' | 'week' | 'month' | 'year';

export interface SpendingDataPoint {
  /** Display label on chart X-axis (e.g. 'Mon 21', 'Week 4', 'Oct 2026', '2026') */
  label: string;
  /** Full date/timestamp or descriptor */
  fullDate: string;
  /** Total billed spending for this interval in INR (₹) */
  spending: number;
  /** Total trips scheduled in this interval */
  tripsScheduled: number;
  /** Total trips completed in this interval */
  tripsCompleted: number;
  /** Average spend per completed trip in INR (₹) */
  avgCostPerTrip: number;
}

export interface SpendingAnalyticsSummary {
  /** Total spending aggregated across the timeframe (₹) */
  totalSpending: number;
  /** Total trips scheduled across the timeframe */
  totalTripsScheduled: number;
  /** Total trips successfully completed */
  totalTripsCompleted: number;
  /** Average cost per trip across the timeframe (₹) */
  averageCostPerTrip: number;
  /** Percentage trend change compared to prior period (e.g. +14.2) */
  trendPercentage: number;
  /** Indicates whether spending has increased or decreased */
  isTrendPositive: boolean;
  /** Highest spending point in the timeframe */
  peakPeriod: {
    label: string;
    amount: number;
  };
}

export interface SpendingAnalyticsResponse {
  success: boolean;
  timeframe: SpendingTimeframe;
  currency: string;
  points: SpendingDataPoint[];
  summary: SpendingAnalyticsSummary;
}
