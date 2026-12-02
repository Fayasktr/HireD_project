import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { QUERY_KEYS } from '../config/queryKeys';
import { HTTP_STATUS } from '../constants/httpStatus';
import { ORDER_STATUS } from '../constants/orderStatuses';
import { useDashboardCountsActions } from './useDashboardCounts';
import {
  getTripRequestsApi,
  getTripRequestByIdApi,
  updateTripRequestApi,
  deleteTripRequestApi,
  TripRequestApiError,
  type GetTripRequestsQueryParams,
  type ListTripRequestsResponse,
  type GetTripRequestDetailsResponse,
  type UpdateTripRequestPayload,
  type UpdateTripRequestResponse,
  type DeleteTripRequestResponse,
  type TripRequestData,
  getActiveTripsApi,
  type GetActiveTripsResponse,
  getOrderDeliveryOtpApi,
  type OrderDeliveryOtpData,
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
  activeTrips: (token?: string | null) =>
    [...TRIP_REQUESTS_QUERY_KEYS.all, 'activeTrips', token] as const,
  otp: (id: string, token?: string | null) =>
    [...TRIP_REQUESTS_QUERY_KEYS.all, 'otp', id, token] as const,
};

/**
 * Hook to retrieve active trip requests (ASSIGNED or ONGOING linked trips with chauffeur telemetry).
 * GET /api/v1/company/trip-requests/active-trips
 *
 * Adheres to SOLID:
 * - Single Responsibility: Encapsulates active trip polling lifecycle & cache management.
 * - Dependency Inversion: Injects auth token & delegates transport to tripRequestService.
 */
export function useActiveTrips(options?: { refetchInterval?: number | false; enabled?: boolean }) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const { refetchInterval = false, enabled = true } = options || {};

  return useQuery<GetActiveTripsResponse>({
    queryKey: TRIP_REQUESTS_QUERY_KEYS.activeTrips(accessToken),
    queryFn: ({ signal }) => getActiveTripsApi(accessToken, signal),
    enabled: Boolean(accessToken && enabled),
    refetchInterval: refetchInterval || false,
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });
}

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
export function useTripRequestDetails(
  id: string | null | undefined,
  enabled = true
) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const isValidId = Boolean(id && typeof id === 'string' && id.trim().length > 0);

  return useQuery<GetTripRequestDetailsResponse>({
    queryKey: TRIP_REQUESTS_QUERY_KEYS.detail(id || '', accessToken),
    queryFn: () => getTripRequestByIdApi(id!.trim(), accessToken || undefined),
    enabled: Boolean(accessToken && isValidId && enabled),
    staleTime: Infinity,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
}

/**
 * Hook to fetch (or generate on demand) the closure OTP for an active/assigned order.
 * GET /api/v1/company/trip-requests/:id/otp
 */
export function useOrderDeliveryOtp(
  id: string | null | undefined,
  enabled = false
) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const isValidId = Boolean(id && typeof id === 'string' && id.trim().length > 0);

  return useQuery<OrderDeliveryOtpData>({
    queryKey: TRIP_REQUESTS_QUERY_KEYS.otp(id || '', accessToken),
    queryFn: () => getOrderDeliveryOtpApi(id!.trim(), accessToken || undefined),
    enabled: Boolean(accessToken && isValidId && enabled),
    retry: false,
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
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


/**
 * Directly prepends a newly created trip request into the TanStack Query in-memory cache.
 * Updates all cached lists, increments total count and statusCounts (RECEIVED).
 * Prevents redundant network GET /api/v1/company/trip-requests refetches.
 */
export function addTripRequestToCache(
  queryClient: QueryClient,
  newTrip: TripRequestData
) {
  if (!newTrip?.id) return;

  // 1. Populate individual trip detail query in cache
  queryClient.setQueryData<GetTripRequestDetailsResponse>(
    TRIP_REQUESTS_QUERY_KEYS.detail(newTrip.id),
    {
      success: true,
      statusCode: HTTP_STATUS.OK,
      message: 'Trip request fetched successfully',
      data: {
        tripRequest: newTrip,
      },
    }
  );

  // 2. Prepend the new request into matching cached trip request lists in-place
  const listQueries = queryClient.getQueryCache().findAll({ queryKey: TRIP_REQUESTS_QUERY_KEYS.lists() });
  const targetStatusKey =
    newTrip.status === ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL
      ? ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL
      : ORDER_STATUS.RECEIVED;

  listQueries.forEach((query) => {
    const queryKey = query.queryKey;
    const queryParams = queryKey[2] as GetTripRequestsQueryParams | undefined;

    if (queryParams?.category && (newTrip.category ?? 'DELIVERY') !== queryParams.category) {
      return;
    }

    queryClient.setQueryData<ListTripRequestsResponse>(queryKey, (oldData) => {
      if (!oldData?.data?.tripRequests || !Array.isArray(oldData.data.tripRequests)) {
        return oldData;
      }

      // Avoid duplicate entry if already present
      if (oldData.data.tripRequests.some((t) => t.id === newTrip.id)) {
        return oldData;
      }

      const limit = oldData.data.pagination?.limit || 5;
      const matchesStatus = !queryParams?.status || queryParams.status === targetStatusKey;
      const updatedList = matchesStatus
        ? [newTrip, ...oldData.data.tripRequests].slice(0, limit)
        : oldData.data.tripRequests;
      const newTotal = (oldData.data.pagination?.total || 0) + 1;

      const currentCounts = oldData.data.pagination?.statusCounts;
      const updatedCounts = currentCounts
        ? {
            ...currentCounts,
            [targetStatusKey]: (currentCounts[targetStatusKey] || 0) + 1,
          }
        : undefined;

      return {
        ...oldData,
        data: {
          ...oldData.data,
          tripRequests: updatedList,
          pagination: {
            ...oldData.data.pagination,
            total: newTotal,
            totalPages: Math.max(1, Math.ceil(newTotal / limit)),
            ...(updatedCounts ? { statusCounts: updatedCounts } : {}),
          },
        },
      };
    });
  });
}

/**
 * Directly updates an edited trip request within the TanStack Query in-memory cache.
 * Updates both the individual detail query and all active list queries in-place.
 * Prevents redundant network GET /api/v1/company/trip-requests refetches.
 */
export function updateTripRequestInCache(
  queryClient: QueryClient,
  updatedTrip: TripRequestData
) {
  if (!updatedTrip?.id) return;

  // 1. Update the individual trip detail cache directly
  queryClient.setQueriesData<GetTripRequestDetailsResponse>(
    { queryKey: TRIP_REQUESTS_QUERY_KEYS.details() },
    (oldData) => {
      if (!oldData?.data?.tripRequest) return oldData;
      if (oldData.data.tripRequest.id === updatedTrip.id) {
        return {
          ...oldData,
          data: {
            ...oldData.data,
            tripRequest: {
              ...oldData.data.tripRequest,
              ...updatedTrip,
            },
          },
        };
      }
      return oldData;
    }
  );

  // 2. Update the item in all active or cached trip request lists in-place
  queryClient.setQueriesData<ListTripRequestsResponse>(
    { queryKey: TRIP_REQUESTS_QUERY_KEYS.lists() },
    (oldData) => {
      if (!oldData?.data?.tripRequests || !Array.isArray(oldData.data.tripRequests)) {
        return oldData;
      }

      const itemIndex = oldData.data.tripRequests.findIndex((t) => t.id === updatedTrip.id);
      if (itemIndex === -1) {
        return oldData;
      }

      const updatedList = [...oldData.data.tripRequests];
      updatedList[itemIndex] = {
        ...updatedList[itemIndex],
        ...updatedTrip,
      };

      return {
        ...oldData,
        data: {
          ...oldData.data,
          tripRequests: updatedList,
        },
      };
    }
  );
}

/**
 * Directly transitions a cancelled trip request to status CANCELLED within the TanStack Query in-memory cache.
 * Implements soft delete semantics:
 * - Updates the detail query with status: 'CANCELLED'.
 * - In "All Requests" lists (no status filter), updates the item's status to CANCELLED in-place without removing it.
 * - In "Pending Review" (status: 'RECEIVED') lists, removes the item because its status is no longer RECEIVED.
 * - In "Cancelled" (status: 'CANCELLED') lists, updates or prepends the item.
 * - Updates pagination.statusCounts: RECEIVED count - 1, CANCELLED count + 1.
 * Prevents redundant network GET /api/v1/company/trip-requests refetches.
 */
export function cancelTripRequestInCache(
  queryClient: QueryClient,
  cancelledId: string,
  cancelledTrip?: TripRequestData
) {
  if (!cancelledId) return;

  // 1. Update individual detail query in cache with status CANCELLED
  queryClient.setQueriesData<GetTripRequestDetailsResponse>(
    { queryKey: TRIP_REQUESTS_QUERY_KEYS.details() },
    (oldData) => {
      if (!oldData?.data?.tripRequest) return oldData;
      if (oldData.data.tripRequest.id === cancelledId) {
        return {
          ...oldData,
          data: {
            ...oldData.data,
            tripRequest: {
              ...oldData.data.tripRequest,
              ...(cancelledTrip ?? {}),
              status: ORDER_STATUS.CANCELLED,
            },
          },
        };
      }
      return oldData;
    }
  );

  // 2. Update all active/cached trip request lists
  const listQueries = queryClient.getQueryCache().findAll({ queryKey: TRIP_REQUESTS_QUERY_KEYS.lists() });

  listQueries.forEach((query) => {
    const queryKey = query.queryKey;
    const queryParams = queryKey[2] as GetTripRequestsQueryParams | undefined;
    const filterStatus = queryParams?.status;

    queryClient.setQueryData<ListTripRequestsResponse>(queryKey, (oldData) => {
      if (!oldData?.data?.tripRequests || !Array.isArray(oldData.data.tripRequests)) {
        return oldData;
      }

      const itemIndex = oldData.data.tripRequests.findIndex((t: TripRequestData) => t.id === cancelledId);
      const currentCounts = oldData.data.pagination?.statusCounts;
      const updatedCounts = currentCounts
        ? {
            ...currentCounts,
            RECEIVED: Math.max(0, (currentCounts.RECEIVED || 1) - 1),
            CANCELLED: (currentCounts.CANCELLED || 0) + 1,
          }
        : undefined;

      const limit = oldData.data.pagination?.limit || 5;

      // Case A: Query filtered by status === 'RECEIVED' (Pending Review tab)
      // The item is no longer RECEIVED, so remove it from this tab's list
      if (filterStatus === ORDER_STATUS.RECEIVED) {
        if (itemIndex === -1) return oldData;

        const filtered = oldData.data.tripRequests.filter((t: TripRequestData) => t.id !== cancelledId);
        const newTotal = Math.max(0, (oldData.data.pagination?.total || 1) - 1);

        return {
          ...oldData,
          data: {
            ...oldData.data,
            tripRequests: filtered,
            pagination: {
              ...oldData.data.pagination,
              total: newTotal,
              totalPages: Math.max(1, Math.ceil(newTotal / limit)),
              ...(updatedCounts ? { statusCounts: updatedCounts } : {}),
            },
          },
        };
      }

      // Case B: Query filtered by status === 'CANCELLED' (Cancelled tab)
      // The item should now appear in this tab
      if (filterStatus === ORDER_STATUS.CANCELLED) {
        let updatedList = [...oldData.data.tripRequests];
        let newTotal = oldData.data.pagination?.total || 0;

        if (itemIndex !== -1) {
          updatedList[itemIndex] = {
            ...updatedList[itemIndex],
            ...(cancelledTrip ?? {}),
            status: ORDER_STATUS.CANCELLED,
          };
        } else if (cancelledTrip) {
          updatedList = [cancelledTrip, ...updatedList];
          newTotal += 1;
        }

        return {
          ...oldData,
          data: {
            ...oldData.data,
            tripRequests: updatedList,
            pagination: {
              ...oldData.data.pagination,
              total: newTotal,
              totalPages: Math.max(1, Math.ceil(newTotal / limit)),
              ...(updatedCounts ? { statusCounts: updatedCounts } : {}),
            },
          },
        };
      }

      // Case C: Unfiltered list ("All Requests" tab) or other lists
      // The item stays in the list, but its status transitions to CANCELLED (Soft delete)
      if (itemIndex !== -1) {
        const updatedList = [...oldData.data.tripRequests];
        updatedList[itemIndex] = {
          ...updatedList[itemIndex],
          ...(cancelledTrip ?? {}),
          status: ORDER_STATUS.CANCELLED,
        };

        return {
          ...oldData,
          data: {
            ...oldData.data,
            tripRequests: updatedList,
            pagination: {
              ...oldData.data.pagination,
              ...(updatedCounts ? { statusCounts: updatedCounts } : {}),
            },
          },
        };
      }

      // Item wasn't in this list page, just update statusCounts if present
      if (updatedCounts) {
        return {
          ...oldData,
          data: {
            ...oldData.data,
            pagination: {
              ...oldData.data.pagination,
              statusCounts: updatedCounts,
            },
          },
        };
      }

      return oldData;
    });
  });
}

/** Backward compatibility alias */
export const removeTripRequestFromCache = cancelTripRequestInCache;

/**
 * Hook providing React Query mutations with direct cache updates for Update and Delete / Cancel
 * submitted trip request operations.
 *
 * Adheres to SOLID:
 * - Single Responsibility: Coordinates mutation states, in-memory cache manipulation, and badge count refreshes.
 * - Open/Closed: Extensible mutation options without altering consumers.
 * - Interface Segregation: Clean mutation callbacks and state flags.
 * - Dependency Inversion: Injects auth credentials from store and delegates network ops to service.
 */
export function useTripRequestMutations() {
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((state) => state.accessToken);
  const { decrementPendingRequests } = useDashboardCountsActions();

  const updateMutation = useMutation<
    UpdateTripRequestResponse,
    TripRequestApiError,
    { id: string; payload: UpdateTripRequestPayload }
  >({
    mutationFn: ({ id, payload }) =>
      updateTripRequestApi(id, payload, accessToken || undefined),
    onSuccess: (response) => {
      const updatedTrip = response?.data?.tripRequest;
      if (updatedTrip) {
        updateTripRequestInCache(queryClient, updatedTrip);
      }
      queryClient.invalidateQueries({ queryKey: TRIP_REQUESTS_QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.rateCard.creditStatusRoot });
    },
  });

  const deleteMutation = useMutation<
    DeleteTripRequestResponse,
    TripRequestApiError,
    string
  >({
    mutationFn: (id: string) =>
      deleteTripRequestApi(id, accessToken || undefined),
    onSuccess: (response, deletedId) => {
      const cancelledTrip = response?.data?.tripRequest;
      cancelTripRequestInCache(queryClient, deletedId, cancelledTrip);
      decrementPendingRequests(1);
      queryClient.invalidateQueries({ queryKey: TRIP_REQUESTS_QUERY_KEYS.lists() });
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.rateCard.creditStatusRoot });
    },
  });

  return {
    updateMutation,
    deleteMutation,
    cancelMutation: deleteMutation,
    updateTripRequest: updateMutation.mutateAsync,
    deleteTripRequest: deleteMutation.mutateAsync,
    cancelTripRequest: deleteMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    isDeleting: deleteMutation.isPending,
    isCancelling: deleteMutation.isPending,
  };
}

/**
 * Dedicated mutation hook for updating a submitted trip request (PUT /api/v1/company/trip-requests/:id).
 */
export function useUpdateTripRequest() {
  const { updateMutation } = useTripRequestMutations();
  return updateMutation;
}

/**
 * Dedicated mutation hook for deleting a submitted trip request (DELETE /api/v1/company/trip-requests/:id).
 */
export function useDeleteTripRequest() {
  const { deleteMutation } = useTripRequestMutations();
  return deleteMutation;
}
