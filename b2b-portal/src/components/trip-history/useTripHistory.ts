/**
 * useTripHistory — Custom Hook adhering to DIP & OCP.
 * - DIP: Decouples view components from raw data storage/API.
 * - OCP: Extensible filter predicate strategies without modifying component code.
 */
import { useMemo } from 'react';
import type {
  HistoryTrip,
  TripHistoryFilters,
  TripHistoryStats,
  TripHistoryViewMode,
} from './tripHistoryTypes';
import { TRIP_HISTORY_MOCK, TRIP_HISTORY_STATS } from './tripHistoryData';

// ── Open/Closed Filter Strategy Predicates ──────────────────────────────────
export const VEHICLE_FILTER_STRATEGIES: Record<
  string,
  (vehicleName: string) => boolean
> = {
  all: () => true,
  innova: (v) => v.toLowerCase().includes('innova'),
  camry: (v) => v.toLowerCase().includes('camry'),
  dzire: (v) => v.toLowerCase().includes('dzire'),
};

export const COST_CENTER_FILTER_STRATEGIES: Record<
  string,
  (costCenter: string) => boolean
> = {
  all: () => true,
  sales: (c) => c.toLowerCase().includes('sales'),
  client: (c) => c.toLowerCase().includes('client') || c.toLowerCase().includes('exec-01'),
  commute: (c) => c.toLowerCase().includes('commute'),
};

export interface UseTripHistoryResult {
  trips: HistoryTrip[];
  allTrips: HistoryTrip[];
  stats: TripHistoryStats;
  totalCount: number;
  isLoading: boolean;
  error: Error | null;
}

/**
 * Custom hook providing filtered trip history.
 * In a future phase, this can seamlessly connect to React Query and backend endpoints.
 */
export function useTripHistory(
  filters: TripHistoryFilters,
  viewMode: TripHistoryViewMode
): UseTripHistoryResult {
  const filteredTrips = useMemo(() => {
    if (viewMode === 'empty') {
      return [];
    }

    return TRIP_HISTORY_MOCK.filter((trip) => {
      // 1. Text Search matching
      if (filters.search.trim()) {
        const q = filters.search.toLowerCase();
        const matchesRef = trip.refCode.toLowerCase().includes(q);
        const matchesPassenger = trip.passenger.name.toLowerCase().includes(q);
        const matchesDriver = trip.driver.name.toLowerCase().includes(q);
        const matchesCost = trip.fareLabel.toLowerCase().includes(q);
        const matchesOrigin = trip.origin.address.toLowerCase().includes(q);
        const matchesDest = trip.destination.address.toLowerCase().includes(q);
        if (
          !matchesRef &&
          !matchesPassenger &&
          !matchesDriver &&
          !matchesCost &&
          !matchesOrigin &&
          !matchesDest
        ) {
          return false;
        }
      }

      // 2. Extensible Vehicle strategy check (OCP)
      const vehiclePredicate =
        VEHICLE_FILTER_STRATEGIES[filters.vehicle] ??
        ((v: string) => v.toLowerCase().includes(filters.vehicle.toLowerCase()));
      if (!vehiclePredicate(trip.vehicle.name)) {
        return false;
      }

      // 3. Extensible Cost Center strategy check (OCP)
      const costCenterPredicate =
        COST_CENTER_FILTER_STRATEGIES[filters.costCenter] ??
        ((c: string) => c.toLowerCase().includes(filters.costCenter.toLowerCase()));
      if (!costCenterPredicate(trip.costCenter)) {
        return false;
      }

      return true;
    });
  }, [filters, viewMode]);

  return {
    trips: filteredTrips,
    allTrips: TRIP_HISTORY_MOCK,
    stats: TRIP_HISTORY_STATS,
    totalCount: TRIP_HISTORY_MOCK.length,
    isLoading: false,
    error: null,
  };
}
