import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTripRequests, useTripRequestMutations } from './useTripRequests';
import { useCompanyVehicles } from './useVehicles';
import { useDebounce } from './useDebounce';
import { ROUTES } from '../routes/paths';
import { toast } from '../store/useToastStore';
import {
  TripRequestApiError,
  type GetTripRequestsQueryParams,
} from '../services/tripRequestService';
import { getTodayDateString } from '../utils/dateUtils';
import {
  mapApiToRequestItem,
  STATUS_TAB_TO_API_STATUS,
} from '../components/my-requests/myRequestsData';
import type {
  TransportationRequestItem,
  RequestStatus,
} from '../components/my-requests/myRequestsTypes';
import type { StatusCountsMap } from '../components/my-requests/StatusFilterDropdown';
import type { FilterValues } from '../components/my-requests/RequestFiltersDrawer';

/**
 * Custom hook encapsulating state management, filter synchronization,
 * search debouncing, and mutation handlers for MyRequestsPage.
 *
 * Conforms to SOLID:
 * - Single Responsibility Principle (SRP): Isolates data fetching and state orchestration from UI presentation.
 * - Interface Segregation Principle (ISP): Exposes focused state slices and explicit handlers.
 * - Dependency Inversion Principle (DIP): Relies on abstract React Query hooks and services.
 */
export function useMyRequestsPageState() {
  const navigate = useNavigate();

  // Selected Trip Request State for Details Drawer (GET /api/v1/company/trip-requests/:id)
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [selectedRequestSnapshot, setSelectedRequestSnapshot] =
    useState<TransportationRequestItem | null>(null);

  // Edit & Delete Modal States
  const [editTarget, setEditTarget] = useState<TransportationRequestItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TransportationRequestItem | null>(null);

  // React Query Mutations for Trip Requests (SOLID DIP)
  const { deleteTripRequest, isDeleting } = useTripRequestMutations();

  // Query & Filters State
  const [selectedStatusTab, setSelectedStatusTab] = useState<RequestStatus>('ALL');
  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const debouncedSearch = useDebounce(cardSearchQuery, 400);
  const isSearching = cardSearchQuery.trim() !== debouncedSearch.trim();
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);

  // Staged & Applied Filter Values:
  // Committed only when the user explicitly clicks "Apply & View"
  const [appliedFilters, setAppliedFilters] = useState<FilterValues>({
    status: 'ALL',
    category: 'ALL',
    vehicleId: '',
    dateFilterMode: 'all',
    customDate: '',
    pageSize: 5,
  });

  // Fetch company vehicles for vehicle filter dropdown
  const { data: fleetVehicles = [] } = useCompanyVehicles();

  // Selected vehicle object for display in active filter tags
  const selectedVehicle = useMemo(() => {
    return fleetVehicles.find((v) => v.id === appliedFilters.vehicleId) || null;
  }, [fleetVehicles, appliedFilters.vehicleId]);

  // Derived effective date parameter (YYYY-MM-DD)
  const effectiveDate = useMemo(() => {
    if (appliedFilters.dateFilterMode === 'today') return getTodayDateString();
    if (appliedFilters.dateFilterMode === 'custom' && appliedFilters.customDate)
      return appliedFilters.customDate;
    return null;
  }, [appliedFilters.dateFilterMode, appliedFilters.customDate]);

  // Active filters count for toolbar badge
  const activeFilterCount =
    (selectedStatusTab !== 'ALL' ? 1 : 0) +
    (appliedFilters.category && appliedFilters.category !== 'ALL' ? 1 : 0) +
    (appliedFilters.vehicleId ? 1 : 0) +
    (effectiveDate ? 1 : 0) +
    (appliedFilters.pageSize !== 5 ? 1 : 0);

  // Construct API Query Parameters adhering strictly to APPLIED filters
  const queryParams: GetTripRequestsQueryParams = useMemo(() => {
    const params: GetTripRequestsQueryParams = {
      page: currentPage,
      limit: appliedFilters.pageSize,
    };

    const apiStatus = STATUS_TAB_TO_API_STATUS[selectedStatusTab];
    if (apiStatus) {
      params.status = apiStatus;
    }

    if (appliedFilters.category && appliedFilters.category !== 'ALL') {
      params.category = appliedFilters.category;
    }

    if (effectiveDate) {
      params.date = effectiveDate;
    }

    if (appliedFilters.vehicleId && appliedFilters.vehicleId.trim().length > 0) {
      params.vehicleId = appliedFilters.vehicleId.trim();
    }

    return params;
  }, [
    currentPage,
    appliedFilters.pageSize,
    appliedFilters.category,
    selectedStatusTab,
    effectiveDate,
    appliedFilters.vehicleId,
  ]);

  // Fetch Paginated Trip Requests via React Query Hook
  const {
    data: requestsData,
    isLoading: isLoadingRequests,
    isError: isRequestsError,
    error: requestsError,
    refetch: refetchRequests,
  } = useTripRequests(queryParams);

  // Extract raw backend items and pagination metadata with stable references
  const rawTripRequests = requestsData?.data?.tripRequests;

  const serverPagination = useMemo(() => {
    return (
      requestsData?.data?.pagination || {
        total: rawTripRequests?.length || 0,
        page: currentPage,
        limit: appliedFilters.pageSize,
        totalPages: Math.max(
          1,
          Math.ceil((rawTripRequests?.length || 0) / appliedFilters.pageSize)
        ),
        statusCounts: undefined,
      }
    );
  }, [
    requestsData?.data?.pagination,
    rawTripRequests?.length,
    currentPage,
    appliedFilters.pageSize,
  ]);

  // Extract status counts from pagination for live tab badges
  const statusCounts =
    requestsData?.data?.pagination?.statusCounts || serverPagination.statusCounts;

  const totalAll = useMemo(() => {
    if (statusCounts) {
      return Object.values(statusCounts).reduce(
        (sum: number, count) => sum + (typeof count === 'number' ? count : 0),
        0
      );
    }
    return serverPagination.total;
  }, [statusCounts, serverPagination.total]);

  const tabCount: StatusCountsMap = useMemo(
    () => ({
      all: totalAll,
      received: statusCounts?.RECEIVED ?? 0,
      heldForCreditApproval: statusCounts?.HELD_FOR_CREDIT_APPROVAL ?? 0,
      accepted: statusCounts?.ACCEPTED ?? 0,
      driverAssigned: statusCounts?.DRIVER_ASSIGNED ?? 0,
      ongoing: statusCounts?.ONGOING ?? 0,
      rejected: statusCounts?.REJECTED ?? 0,
      cancelled: statusCounts?.CANCELLED ?? 0,
      completed: statusCounts?.COMPLETED ?? 0,
      pendingReview: statusCounts?.RECEIVED ?? 0,
      inProgress: statusCounts?.ACCEPTED ?? 0,
    }),
    [totalAll, statusCounts]
  );

  // Map API models to presentation models
  const allRequests = useMemo<TransportationRequestItem[]>(() => {
    if (!rawTripRequests) return [];
    return rawTripRequests.map(mapApiToRequestItem);
  }, [rawTripRequests]);

  // Client-side search filtering over current loaded page based strictly on pickup point (origin) and destination
  const displayedRequests = useMemo(() => {
    const query = debouncedSearch.trim().toLowerCase();
    if (!query) return allRequests;
    return allRequests.filter(
      (req) =>
        req.origin.address.toLowerCase().includes(query) ||
        req.destination.address.toLowerCase().includes(query)
    );
  }, [allRequests, debouncedSearch]);

  // Action Handlers
  const handleSelectRequest = (req: TransportationRequestItem) => {
    setSelectedRequestId(req.id);
    setSelectedRequestSnapshot(req);
  };

  const handleCancelRequest = (req: TransportationRequestItem) => {
    setDeleteTarget(req);
  };

  const handleConfirmDelete = async (req: TransportationRequestItem) => {
    try {
      const response = await deleteTripRequest(req.id);
      toast.success(
        response.message || `Trip request ${req.refCode} has been cancelled.`,
        'Request Cancelled'
      );
      setDeleteTarget(null);

      if (selectedRequestId === req.id) {
        setSelectedRequestId(null);
        setSelectedRequestSnapshot(null);
      }
      refetchRequests();
    } catch (err) {
      const message =
        err instanceof TripRequestApiError
          ? err.message
          : (err as Error)?.message || 'Failed to cancel trip request. Please try again.';
      toast.error(message, 'Cancellation Failed');
    }
  };

  const handleTrackInActiveTrips = (req: TransportationRequestItem) => {
    toast.success(`Tracking live driver telemetry for ${req.refCode}`, 'Active Trip');
  };

  const handleRebookSlot = (_req: TransportationRequestItem) => {
    navigate(ROUTES.BOOK_DRIVER);
  };

  const handleEditRequest = (req: TransportationRequestItem) => {
    setSelectedRequestId(null);
    setSelectedRequestSnapshot(null);
    setEditTarget(req);
  };

  const handleApplyFilters = (newFilters: FilterValues) => {
    setSelectedStatusTab((newFilters.status || 'ALL') as RequestStatus);
    setAppliedFilters({
      ...newFilters,
      status: newFilters.status || 'ALL',
      category: newFilters.category || 'ALL',
    });
    setCurrentPage(1);
    setIsFilterDrawerOpen(false);
  };

  const handleClearStatusFilter = () => {
    setSelectedStatusTab('ALL');
    setAppliedFilters((prev) => ({ ...prev, status: 'ALL' }));
    setCurrentPage(1);
  };

  const handleClearCategoryFilter = () => {
    setAppliedFilters((prev) => ({ ...prev, category: 'ALL' }));
    setCurrentPage(1);
  };

  const handleResetAllFilters = () => {
    setSelectedStatusTab('ALL');
    setAppliedFilters({
      status: 'ALL',
      category: 'ALL',
      vehicleId: '',
      dateFilterMode: 'all',
      customDate: '',
      pageSize: 5,
    });
    setCurrentPage(1);
  };

  return {
    // Selection state
    selectedRequestId,
    setSelectedRequestId,
    selectedRequestSnapshot,
    setSelectedRequestSnapshot,

    // Modal state
    editTarget,
    setEditTarget,
    deleteTarget,
    setDeleteTarget,
    isDeleting,

    // Filter & search state
    selectedStatusTab,
    setSelectedStatusTab,
    cardSearchQuery,
    setCardSearchQuery,
    isSearching,
    isFilterDrawerOpen,
    setIsFilterDrawerOpen,
    currentPage,
    setCurrentPage,
    appliedFilters,
    setAppliedFilters,

    // Derived fleet & filter data
    fleetVehicles,
    selectedVehicle,
    effectiveDate,
    activeFilterCount,

    // Results & counts
    serverPagination,
    tabCount,
    displayedRequests,
    isLoadingRequests,
    isRequestsError,
    requestsError,
    refetchRequests,

    // Event handlers
    handleSelectRequest,
    handleCancelRequest,
    handleConfirmDelete,
    handleTrackInActiveTrips,
    handleRebookSlot,
    handleEditRequest,
    handleApplyFilters,
    handleClearStatusFilter,
    handleClearCategoryFilter,
    handleResetAllFilters,
  };
}
