import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import {
  getDashboardCountsApi,
  type DashboardCountsData,
} from '../services/dashboardService';

/**
 * Stable query key for sidebar badge counts.
 * All invalidations must target this key.
 */
export const DASHBOARD_COUNTS_QUERY_KEY = ['dashboardCounts'] as const;

/**
 * useDashboardCounts
 *
 * Fetches sidebar nav badge counts from a single lightweight endpoint:
 *   GET /api/v1/company/dashboard/counts
 *
 * Strategy:
 * - staleTime: Infinity  → never auto-refetches (no polling)
 * - refetchOnWindowFocus: false, refetchOnReconnect: false
 * - Cache invalidated explicitly by user actions (new trip, cancel, accept, vehicle CRUD)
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
    placeholderData: { pendingRequestsCount: 0, activeTripsCount: 0, fleetCount: 0 },
  });
}

/**
 * useDashboardCountsActions
 *
 * Provides a single `invalidateCounts()` function to call after any
 * user action that should update the sidebar badges:
 *   - New trip request submitted
 *   - Trip request cancelled
 *   - Trip request accepted / status changed
 *   - Vehicle added / updated / deleted
 */
export function useDashboardCountsActions() {
  const queryClient = useQueryClient();

  const invalidateCounts = () => {
    return queryClient.invalidateQueries({ queryKey: DASHBOARD_COUNTS_QUERY_KEY });
  };

  return { invalidateCounts };
}
