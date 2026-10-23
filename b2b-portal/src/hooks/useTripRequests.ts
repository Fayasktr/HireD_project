import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import {
  getTripRequestsApi,
  getTripRequestByIdApi,
  type GetTripRequestsQueryParams,
  type ListTripRequestsResponse,
  type GetTripRequestDetailsResponse,
} from '../services/tripRequestService';

/**
 * Query key factory for Trip Requests domain adhering to SOLID OCP/SRP.
 */
export const TRIP_REQUESTS_QUERY_KEYS = {
  all: ['tripRequests'] as const,
  lists: () => [...TRIP_REQUESTS_QUERY_KEYS.all, 'list'] as const,
  list: (params: GetTripRequestsQueryParams, token?: string | null) =>
    [...TRIP_REQUESTS_QUERY_KEYS.lists(), params, token] as const,
  details: () => [...TRIP_REQUESTS_QUERY_KEYS.all, 'detail'] as const,
  detail: (id: string, token?: string | null) =>
    [...TRIP_REQUESTS_QUERY_KEYS.details(), id, token] as const,
};

/**
 * Hook to retrieve a paginated, filtered list of trip requests for the authenticated company.
 * GET /api/v1/company/trip-requests
 *
 * Adheres to SOLID:
 * - Single Responsibility: Manages fetch lifecycle, caching, and auto-refresh for trip request lists.
 * - Dependency Inversion: Injects auth token and delegates HTTP transport to tripRequestService.
 */
export function useTripRequests(params: GetTripRequestsQueryParams = {}) {
  const accessToken = useAuthStore((state) => state.accessToken);

  return useQuery<ListTripRequestsResponse>({
    queryKey: TRIP_REQUESTS_QUERY_KEYS.list(params, accessToken),
    queryFn: () => getTripRequestsApi(params, accessToken || undefined),
    enabled: Boolean(accessToken),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/**
 * Hook to retrieve detailed information for a single trip request by its UUID.
 * GET /api/v1/company/trip-requests/:id
 *
 * Adheres to SOLID:
 * - Single Responsibility: Manages individual trip request detail caching and retrieval.
 * - Interface Segregation: Returns typed single-trip response.
 */
export function useTripRequestDetails(id: string | null | undefined) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const isValidId = Boolean(id && typeof id === 'string' && id.trim().length > 0);

  return useQuery<GetTripRequestDetailsResponse>({
    queryKey: TRIP_REQUESTS_QUERY_KEYS.detail(id || '', accessToken),
    queryFn: () => getTripRequestByIdApi(id!.trim(), accessToken || undefined),
    enabled: Boolean(accessToken && isValidId),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/**
 * Hook providing utility functions to invalidate or refresh trip requests cache.
 */
export function useTripRequestActions() {
  const queryClient = useQueryClient();

  const invalidateTripRequests = () => {
    return queryClient.invalidateQueries({ queryKey: TRIP_REQUESTS_QUERY_KEYS.all });
  };

  const invalidateTripRequestDetail = (id: string) => {
    return queryClient.invalidateQueries({ queryKey: TRIP_REQUESTS_QUERY_KEYS.detail(id) });
  };

  return {
    invalidateTripRequests,
    invalidateTripRequestDetail,
  };
}
