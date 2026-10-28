import { useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import {
  getDashboardCountsApi,
  type DashboardCountsData,
} from '../services/dashboardService';

/**
 * Stable query key for sidebar badge counts.
 * All invalidations and cache updates must target this key.
 */
export const DASHBOARD_COUNTS_QUERY_KEY = ['dashboardCounts'] as const;

/**
 * Updates the dashboard counts in-memory cache directly by incrementing the pendingRequestsCount.
 * Prevents redundant GET /api/v1/company/dashboard/counts network calls.
 */
export function incrementPendingRequestsCountInCache(
  queryClient: QueryClient,
  incrementBy = 1
) {
  queryClient.setQueriesData<DashboardCountsData>(
    { queryKey: DASHBOARD_COUNTS_QUERY_KEY },
    (oldData) => {
      if (!oldData) {
        return {
          pendingRequestsCount: Math.max(0, incrementBy),
          activeTripsCount: 0,
          fleetCount: 0,
        };
      }
      return {
        ...oldData,
        pendingRequestsCount: Math.max(0, (oldData.pendingRequestsCount ?? 0) + incrementBy),
      };
    }
  );
}

/**
 * Updates the dashboard counts in-memory cache directly by decrementing the pendingRequestsCount.
 * Prevents redundant GET /api/v1/company/dashboard/counts network calls.
 */
export function decrementPendingRequestsCountInCache(
  queryClient: QueryClient,
  decrementBy = 1
) {
  queryClient.setQueriesData<DashboardCountsData>(
    { queryKey: DASHBOARD_COUNTS_QUERY_KEY },
    (oldData) => {
      if (!oldData) return oldData;
      return {
        ...oldData,
        pendingRequestsCount: Math.max(0, (oldData.pendingRequestsCount ?? 0) - decrementBy),
      };
    }
  );
}

/**
 * useDashboardCounts
 *
 * Fetches sidebar nav badge counts from a single lightweight endpoint:
 *   GET /api/v1/company/dashboard/counts
 *
 * Strategy:
 * - staleTime: Infinity  → never auto-refetches (no polling)
 * - refetchOnWindowFocus: false, refetchOnReconnect: false
 * - Cache invalidated or mutated in-place by user actions
 *
 * Called internally by DashboardSidebar only — no prop-drilling needed.
 */
export function useDashboardCounts() {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery<DashboardCountsData>({
    queryKey: [...DASHBOARD_COUNTS_QUERY_KEY, accessToken],
    queryFn: async () => {
      const res = await getDashboardCountsApi(accessToken || undefined);
      return res.data;
    },
    enabled: Boolean(accessToken),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    // Fallback to zeroes on error — sidebar badges are non-critical
    placeholderData: { pendingRequestsCount: 0, activeTripsCount: 0, fleetCount: 0, totalRequestsCount: 0 },
  });
}

/**
 * useDashboardCountsActions
 *
 * Provides actions to manipulate sidebar badges:
 *   - incrementPendingRequests(by) → in-memory cache update (no API fetch)
 *   - decrementPendingRequests(by) → in-memory cache update (no API fetch)
 *   - invalidateCounts() → explicit API refetch if needed
 */
export function useDashboardCountsActions() {
  const queryClient = useQueryClient();

  const invalidateCounts = () => {
    return queryClient.invalidateQueries({ queryKey: DASHBOARD_COUNTS_QUERY_KEY });
  };

  const incrementPendingRequests = (by = 1) => {
    incrementPendingRequestsCountInCache(queryClient, by);
  };

  const decrementPendingRequests = (by = 1) => {
    decrementPendingRequestsCountInCache(queryClient, by);
  };

  return {
    invalidateCounts,
    incrementPendingRequests,
    decrementPendingRequests,
  };
}

