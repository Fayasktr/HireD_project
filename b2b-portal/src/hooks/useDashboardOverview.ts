import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { QUERY_KEYS } from '../config/queryKeys';
import {
  getDashboardOverviewApi,
  type DashboardOverviewData,
} from '../services/dashboardService';

export const EMPTY_DASHBOARD_OVERVIEW: DashboardOverviewData = {
  scheduledDepartures: {
    date: new Date().toISOString().split('T')[0],
    count: 0,
    limit: 4,
    items: [],
  },
  activeJourneys: {
    count: 0,
    limit: 2,
    items: [],
  },
  recentTransportRequests: {
    count: 0,
    limit: 4,
    items: [],
  },
};

/**
 * useDashboardOverview
 *
 * Fetches today's scheduled departures (max 4), live active journeys (max 2),
 * and recent transport requests (max 4) for the authenticated B2B company.
 *
 * Cache & Fetching Policy (per AGENTS.md):
 * - staleTime: Infinity (never poll or auto-refetch in background)
 * - refetchOnWindowFocus: false, refetchOnReconnect: false
 * - Re-fetched only on user request or explicit action invalidation
 * - Clean zero-data baseline on pending backend deployment (zero fabricated records)
 */
export function useDashboardOverview() {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery<DashboardOverviewData, Error>({
    queryKey: QUERY_KEYS.dashboard.overview(accessToken),
    queryFn: async ({ signal }) => {
      try {
        const response = await getDashboardOverviewApi(
          { scheduledLimit: 4, activeLimit: 2, recentRequestLimit: 4 },
          accessToken || undefined,
          signal
        );

        if (response?.data) {
          return {
            scheduledDepartures: {
              date: response.data.scheduledDepartures?.date || '',
              count: response.data.scheduledDepartures?.items?.length || 0,
              limit: response.data.scheduledDepartures?.limit || 4,
              items: response.data.scheduledDepartures?.items || [],
            },
            activeJourneys: {
              count: response.data.activeJourneys?.items?.length || 0,
              limit: response.data.activeJourneys?.limit || 2,
              items: response.data.activeJourneys?.items || [],
            },
            recentTransportRequests: {
              count: response.data.recentTransportRequests?.items?.length || 0,
              limit: response.data.recentTransportRequests?.limit || 4,
              items: response.data.recentTransportRequests?.items || [],
            },
          };
        }
      } catch (err: unknown) {
        // When backend endpoint is pending deployment (e.g. HTTP 404 or connection failure),
        // we safely return the empty baseline so that the dashboard renders genuine empty states
        // rather than falling back to fake/dummy corporate records.
        const status = (err as { statusCode?: number })?.statusCode;
        if (status === 404 || status === 0) {
          return EMPTY_DASHBOARD_OVERVIEW;
        }
        throw err;
      }

      return EMPTY_DASHBOARD_OVERVIEW;
    },
    enabled: Boolean(accessToken),
    staleTime: Infinity,
    gcTime: 10 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}
