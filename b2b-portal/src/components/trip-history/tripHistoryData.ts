/**
 * Trip History — Data schemas and initial structures.
 * All mock data has been removed; real journey records are retrieved live via API.
 */
import type { HistoryTrip, TripHistoryStats } from './tripHistoryTypes';

export const INITIAL_TRIP_HISTORY_STATS: TripHistoryStats = {
  totalReconciled: '₹0.00',
  tripCount: 0,
  otpVerifiedPct: 0,
  otpVerifiedCount: 0,
  otpTotalCount: 0,
  avgDurationMins: 0,
  avgDistanceKm: 0,
  tollsTotal: '₹0.00',
  pendingReceiptCount: 0,
};

export const TRIP_HISTORY_STATS: TripHistoryStats = INITIAL_TRIP_HISTORY_STATS;
export const TRIP_HISTORY_MOCK: HistoryTrip[] = [];

export { formatINR } from './tripHistoryUtils';
