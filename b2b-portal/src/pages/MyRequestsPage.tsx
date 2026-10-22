import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Calendar,
  Download,
  Car,
  AlertCircle,
  RotateCw,
  X,
  SlidersHorizontal,
  Loader2,
} from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { getCompanyProfileApi } from '../services/authService';
import { useTripRequests, useTripRequestMutations } from '../hooks/useTripRequests';
import { useCompanyVehicles } from '../hooks/useVehicles';
import { useDebounce } from '../hooks/useDebounce';
import { ROUTES } from '../routes/paths';
import { toast } from '../store/useToastStore';
import {
  TripRequestApiError,
  type GetTripRequestsQueryParams,
} from '../services/tripRequestService';

// Layout shell components
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';

// UI components
import { Pagination } from '../components/ui/Pagination';

// My Requests domain components
import { RequestCard } from '../components/my-requests/RequestCard';
import { RequestDetailsDrawer } from '../components/my-requests/RequestDetailsDrawer';
import { EditTripRequestModal } from '../components/my-requests/EditTripRequestModal';
import { DeleteTripRequestModal } from '../components/my-requests/DeleteTripRequestModal';
import {
  RequestFiltersDrawer,
  type FilterValues,
} from '../components/my-requests/RequestFiltersDrawer';
import {
  mapApiToRequestItem,
  STATUS_TAB_TO_API_STATUS,
} from '../components/my-requests/myRequestsData';
import type {
  TransportationRequestItem,
  RequestStatus,
} from '../components/my-requests/myRequestsTypes';

// Stylesheets
import '../components/dashboard/dashboard.css';
import '../components/my-requests/myRequests.css';

/**
 * MyRequestsPage
 *
 * Implements:
 * 1. List Trip Requests: GET /api/v1/company/trip-requests with pagination, status, vehicleId, and date filters.
 * 2. Get Trip Request Details: GET /api/v1/company/trip-requests/:id within RequestDetailsDrawer.
 *
 * Follows SOLID Principles:
 * - Single Responsibility: Page orchestrator coordinates query states, UI presentation, and sub-components.
 * - Open/Closed: Status tabs and API query mappings are decoupled and configuration-driven.
 * - Liskov Substitution: Strict interfaces across service, hooks, and domain models.
 * - Interface Segregation: Modular parameter and response contracts.
 * - Dependency Inversion: Interacts with API and state through abstract React Query hooks.
 */
// Pure helper for date filtering outside component render cycle
const getTodayDateString = (): string => new Date().toISOString().slice(0, 10);

export const MyRequestsPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const company = useAuthStore((state) => state.company);
  const accessToken = useAuthStore((state) => state.accessToken);
  const logout = useAuthStore((state) => state.logout);

  // 1. Fetch live company profile
  const profileQuery = useQuery({
    queryKey: ['companyProfile', accessToken],
    queryFn: () => getCompanyProfileApi(accessToken!),
    enabled: Boolean(accessToken),
    retry: 1,
  });

  const activeCompany = profileQuery.data?.data || company;
  const companyName = activeCompany?.companyName || user?.companyName || user?.name || 'Corporate Partner';
  const userRole = user?.role || 'Transport Admin';

  // Navigation & Shell State
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  // Selected Trip Request State for Details Drawer (GET /api/v1/company/trip-requests/:id)
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [selectedRequestSnapshot, setSelectedRequestSnapshot] = useState<TransportationRequestItem | null>(null);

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
  // Changes in the side drawer are kept in local draft state, and only committed to appliedFilters
  // when the user explicitly clicks "Apply & View".
  const [appliedFilters, setAppliedFilters] = useState<FilterValues>({
    vehicleId: '',
    dateFilterMode: 'all',
    customDate: '',
    pageSize: 5,
  });

  // 2. Fetch company vehicles for vehicle filter dropdown
  const { data: fleetVehicles = [] } = useCompanyVehicles();

  // Selected vehicle object for display in active filter tags
  const selectedVehicle = useMemo(() => {
    return fleetVehicles.find((v) => v.id === appliedFilters.vehicleId) || null;
  }, [fleetVehicles, appliedFilters.vehicleId]);

  // Derived effective date parameter (YYYY-MM-DD)
  const effectiveDate = useMemo(() => {
    if (appliedFilters.dateFilterMode === 'today') return getTodayDateString();
    if (appliedFilters.dateFilterMode === 'custom' && appliedFilters.customDate) return appliedFilters.customDate;
    return null;
  }, [appliedFilters.dateFilterMode, appliedFilters.customDate]);

  // Active filters count for toolbar badge
  const activeFilterCount =
    (appliedFilters.vehicleId ? 1 : 0) +
    (effectiveDate ? 1 : 0) +
    (appliedFilters.pageSize !== 5 ? 1 : 0);

  // 3. Construct API Query Parameters adhering strictly to APPLIED filters
  // API request ONLY fires when appliedFilters, currentPage, or selectedStatusTab changes
  const queryParams: GetTripRequestsQueryParams = useMemo(() => {
    const params: GetTripRequestsQueryParams = {
      page: currentPage,
      limit: appliedFilters.pageSize,
    };

    const apiStatus = STATUS_TAB_TO_API_STATUS[selectedStatusTab];
    if (apiStatus) {
      params.status = apiStatus;
    }

    if (effectiveDate) {
      params.date = effectiveDate;
    }

    if (appliedFilters.vehicleId && appliedFilters.vehicleId.trim().length > 0) {
      params.vehicleId = appliedFilters.vehicleId.trim();
    }

    return params;
  }, [currentPage, appliedFilters.pageSize, selectedStatusTab, effectiveDate, appliedFilters.vehicleId]);

  // 4. Fetch Paginated Trip Requests via React Query Hook
  // GET /api/v1/company/trip-requests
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
    return requestsData?.data?.pagination || {
      total: rawTripRequests?.length || 0,
      page: currentPage,
      limit: appliedFilters.pageSize,
      totalPages: Math.max(1, Math.ceil((rawTripRequests?.length || 0) / appliedFilters.pageSize)),
    };
  }, [requestsData?.data?.pagination, rawTripRequests?.length, currentPage, appliedFilters.pageSize]);

  // Extract status counts from pagination for live tab badges
  const statusCounts = serverPagination.statusCounts;
  const tabCount = {
    all: serverPagination.total,
    pendingReview: statusCounts?.RECEIVED ?? 0,
    inProgress: statusCounts?.ACCEPTED ?? 0,
    rejected: statusCounts?.REJECTED ?? 0,
    cancelled: statusCounts?.CANCELLED ?? 0,
  };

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

  // Handlers
  const handleSignOut = () => {
    logout();
    navigate(ROUTES.LOGIN);
  };

  const handleSidebarTabSelect = (tab: string) => {
    if (tab === 'dashboard') {
      navigate(ROUTES.DASHBOARD);
    } else if (tab === 'book-driver') {
      navigate(ROUTES.BOOK_DRIVER);
    } else if (tab === 'vehicles' || tab === 'fleet') {
      navigate(ROUTES.VEHICLES);
    } else if (tab === 'requests') {
      // Already on requests
    } else {
      navigate(ROUTES.DASHBOARD);
    }
  };

  const handleSelectRequest = (req: TransportationRequestItem) => {
    setSelectedRequestId(req.id);
    setSelectedRequestSnapshot(req);
  };

  const handleCancelRequest = (req: TransportationRequestItem) => {
    // Open the confirmation modal to delete the unaccepted submitted request
    setDeleteTarget(req);
  };

  const handleConfirmDelete = async (req: TransportationRequestItem) => {
    try {
      const response = await deleteTripRequest(req.id);
      toast.success(response.message || `Trip request ${req.refCode} has been cancelled.`, 'Request Cancelled');
      setDeleteTarget(null);

      // If the drawer was viewing this request, close it
      if (selectedRequestId === req.id) {
        setSelectedRequestId(null);
        setSelectedRequestSnapshot(null);
      }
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
    // Close the details drawer first, then open the edit modal in-place
    setSelectedRequestId(null);
    setSelectedRequestSnapshot(null);
    setEditTarget(req);
  };

  const handleExportCSV = () => {
    if (displayedRequests.length === 0) {
      toast.error('No requests available to export.', 'Export Error');
      return;
    }

    const headers = 'Request ID,Type,Status,Pickup Location,Destination,Scheduled Time,Vehicle\n';
    const rows = displayedRequests
      .map(
        (r) =>
          `"${r.refCode}","${r.tripTypeDisplay}","${r.statusDisplay}","${r.origin.address.replace(/"/g, '""')}","${r.destination.address.replace(/"/g, '""')}","${r.scheduledDateLabel}","${r.vehicle.name}"`
      )
      .join('\n');

    const blob = new Blob([headers + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `hired-requests-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Transportation requests exported to CSV.', 'Export Complete');
  };

  // Called when user hits "Apply & View" inside the RequestFiltersDrawer
  const handleApplyFilters = (newFilters: FilterValues) => {
    setAppliedFilters(newFilters);
    setCurrentPage(1);
    setIsFilterDrawerOpen(false);
  };

  const handleResetAllFilters = () => {
    setAppliedFilters({
      vehicleId: '',
      dateFilterMode: 'all',
      customDate: '',
      pageSize: 5,
    });
    setCurrentPage(1);
  };

  return (
    <div className="dashboard-shell">
      {/* 1. Left Persistent Sidebar */}
      <DashboardSidebar
        activeTab="requests"
        onSelectTab={handleSidebarTabSelect}
        onOpenBooking={() => navigate(ROUTES.BOOK_DRIVER)}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* 2. Main Area */}
      <div className="dashboard-main-area">
        {/* Topbar */}
        <DashboardTopbar
          companyName={companyName}
          userRole={userRole}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          onSignOut={handleSignOut}
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenHelp={() => alert('HireD Priority Corporate Desk: 24/7 dedicated support')}
        />

        {/* Content Container */}
        <main className="dashboard-content-container">
          <div className="requests-page-container">
            {/* Header Section */}
            <div className="requests-header-row">
              <div className="requests-title-group">
                <div className="requests-title-with-badge">
                  <h1 className="requests-main-title">My Transportation Requests</h1>
                  <span className="live-feed-pill">
                    <span className="pulse-dot" /> Live Feed
                  </span>
                </div>
                <p className="requests-subtitle">
                  Monitor booking approvals, executive driver assignments, and trip status in real time.
                </p>
              </div>

              <button
                type="button"
                className="btn-book-driver-cta"
                onClick={() => navigate(ROUTES.BOOK_DRIVER)}
              >
                <Plus size={16} />
                <span>Book a Driver</span>
              </button>
            </div>

            {/* Search and Action Filters Toolbar */}
            <div className="requests-toolbar-card">
              <div className="requests-search-box">
                {isSearching ? (
                  <Loader2 size={15} className="text-indigo-600 animate-spin shrink-0" />
                ) : (
                  <Search size={15} className="text-slate-400 shrink-0" />
                )}
                <input
                  type="text"
                  value={cardSearchQuery}
                  onChange={(e) => {
                    setCardSearchQuery(e.target.value);
                  }}
                  placeholder="Search by pickup point or destination..."
                  className="requests-search-input"
                />
                {cardSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setCardSearchQuery('')}
                    className="text-slate-400 hover:text-slate-600 cursor-pointer"
                    title="Clear search"
                  >
                    <X size={14} />
                  </button>
                )}
              </div>

              <div className="requests-toolbar-actions">
                {/* Filter Side Section Trigger Button */}
                <button
                  type="button"
                  className={`btn-toolbar-control ${
                    activeFilterCount > 0
                      ? 'border-indigo-500 text-indigo-700 bg-indigo-50/60 font-semibold shadow-xs'
                      : ''
                  }`}
                  onClick={() => setIsFilterDrawerOpen(true)}
                  aria-label="Open filter options"
                >
                  <SlidersHorizontal
                    size={14}
                    className={activeFilterCount > 0 ? 'text-indigo-600' : 'text-slate-500'}
                  />
                  <span>Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] font-bold flex items-center justify-center">
                      {activeFilterCount}
                    </span>
                  )}
                </button>

                {/* Export CSV */}
                <button
                  type="button"
                  className="btn-toolbar-control"
                  onClick={handleExportCSV}
                >
                  <Download size={14} className="text-slate-500" />
                  <span>Export CSV</span>
                </button>
              </div>
            </div>

            {/* Active Filters Summary Strip */}
            {activeFilterCount > 0 && (
              <div className="flex items-center gap-2 flex-wrap px-4 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs -mt-2 mb-2">
                <span className="text-slate-500 font-semibold text-[11px] uppercase tracking-wider">
                  Active Filters:
                </span>
                {selectedVehicle && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white text-indigo-700 border border-indigo-200 rounded-lg shadow-2xs font-medium">
                    <Car size={12} className="text-indigo-500" />
                    <span>
                      Vehicle: {selectedVehicle.makeAndModel} ({selectedVehicle.registrationNumber})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedFilters((prev) => ({ ...prev, vehicleId: '' }));
                        setCurrentPage(1);
                      }}
                      className="hover:text-rose-600 cursor-pointer ml-0.5"
                      title="Clear vehicle filter"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {effectiveDate && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white text-indigo-700 border border-indigo-200 rounded-lg shadow-2xs font-medium">
                    <Calendar size={12} className="text-indigo-500" />
                    <span>
                      Date: {effectiveDate === getTodayDateString() ? `Today (${effectiveDate})` : effectiveDate}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedFilters((prev) => ({
                          ...prev,
                          dateFilterMode: 'all',
                          customDate: '',
                        }));
                        setCurrentPage(1);
                      }}
                      className="hover:text-rose-600 cursor-pointer ml-0.5"
                      title="Clear date filter"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {appliedFilters.pageSize !== 5 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white text-indigo-700 border border-indigo-200 rounded-lg shadow-2xs font-medium">
                    <span>{appliedFilters.pageSize} items/page</span>
                    <button
                      type="button"
                      onClick={() => {
                        setAppliedFilters((prev) => ({ ...prev, pageSize: 5 }));
                        setCurrentPage(1);
                      }}
                      className="hover:text-rose-600 cursor-pointer ml-0.5"
                      title="Reset page size"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="text-xs text-slate-500 hover:text-rose-600 font-semibold underline underline-offset-2 ml-1 cursor-pointer transition"
                >
                  Clear all
                </button>
              </div>
            )}

            {/* 4. Status Filter Tabs Bar (Mapped to API query status) */}
            <div className="requests-status-tabs-container">
              <button
                type="button"
                className={`requests-status-tab-btn ${selectedStatusTab === 'ALL' ? 'active' : ''}`}
                onClick={() => {
                  setSelectedStatusTab('ALL');
                  setCurrentPage(1);
                }}
              >
                <span>All Requests</span>
                <span className="tab-count-badge badge-blue">
                  {tabCount.all}
                </span>
              </button>

              <button
                type="button"
                className={`requests-status-tab-btn ${
                  selectedStatusTab === 'PENDING_REVIEW' ? 'active' : ''
                }`}
                onClick={() => {
                  setSelectedStatusTab('PENDING_REVIEW');
                  setCurrentPage(1);
                }}
              >
                <span>Pending Review</span>
                <span className="tab-count-badge badge-amber">
                  {tabCount.pendingReview}
                </span>
              </button>

              <button
                type="button"
                className={`requests-status-tab-btn ${
                  selectedStatusTab === 'IN_PROGRESS' ? 'active' : ''
                }`}
                onClick={() => {
                  setSelectedStatusTab('IN_PROGRESS');
                  setCurrentPage(1);
                }}
              >
                <span>In Progress</span>
                <span className="tab-count-badge badge-cyan">
                  {tabCount.inProgress}
                </span>
              </button>

              <button
                type="button"
                className={`requests-status-tab-btn ${selectedStatusTab === 'REJECTED' ? 'active' : ''}`}
                onClick={() => {
                  setSelectedStatusTab('REJECTED');
                  setCurrentPage(1);
                }}
              >
                <span>Rejected</span>
                <span className="tab-count-badge badge-rose">
                  {tabCount.rejected}
                </span>
              </button>

              <button
                type="button"
                className={`requests-status-tab-btn ${selectedStatusTab === 'CANCELLED' ? 'active' : ''}`}
                onClick={() => {
                  setSelectedStatusTab('CANCELLED');
                  setCurrentPage(1);
                }}
              >
                <span>Cancelled</span>
                <span className="tab-count-badge badge-slate">
                  {tabCount.cancelled}
                </span>
              </button>
            </div>

            {/* 5. Request Cards List Stack / Loading / Error / Empty States */}
            <div className="requests-cards-stack">
              {isLoadingRequests ? (
                /* Loading Skeletons */
                <div className="flex flex-col gap-3.5">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm animate-pulse flex flex-col gap-3"
                    >
                      <div className="flex items-center justify-between">
                        <div className="w-24 h-4 bg-slate-200 rounded" />
                        <div className="w-24 h-5 bg-slate-200 rounded-full" />
                      </div>
                      <div className="w-48 h-5 bg-slate-200 rounded" />
                      <div className="w-full h-12 bg-slate-100 rounded-xl" />
                    </div>
                  ))}
                </div>
              ) : isRequestsError ? (
                /* Error State */
                <div className="bg-white border border-rose-200 rounded-2xl p-8 text-center text-rose-700 shadow-sm">
                  <AlertCircle className="w-8 h-8 text-rose-500 mx-auto mb-2" />
                  <p className="font-bold text-sm text-slate-900">Failed to load trip requests</p>
                  <p className="text-xs text-rose-600 mt-1 mb-4">
                    {(requestsError as Error)?.message ||
                      'Unable to retrieve trip requests from operations server.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => refetchRequests()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl transition cursor-pointer shadow-sm"
                  >
                    <RotateCw size={13} />
                    <span>Retry</span>
                  </button>
                </div>
              ) : displayedRequests.length > 0 ? (
                /* Real Trip Request Cards */
                displayedRequests.map((req) => (
                  <RequestCard
                    key={req.id}
                    request={req}
                    onSelect={() => handleSelectRequest(req)}
                    onTrackInActiveTrips={handleTrackInActiveTrips}
                    onCancelRequest={handleCancelRequest}
                    onRebookSlot={handleRebookSlot}
                    onEditRequest={handleEditRequest}
                  />
                ))
              ) : (
                /* Empty State */
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 shadow-sm">
                  <div className="w-12 h-12 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-3">
                    <Car size={22} />
                  </div>
                  <p className="font-bold text-slate-900 text-sm">No trip requests found</p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                    {selectedStatusTab !== 'ALL' || cardSearchQuery || activeFilterCount > 0
                      ? 'No requests match the currently applied search or filter criteria. Try resetting your filters.'
                      : 'No transportation requests scheduled for your company yet. Book a driver to get started.'}
                  </p>
                  <div className="mt-5 flex items-center justify-center gap-2">
                    {(selectedStatusTab !== 'ALL' || cardSearchQuery || activeFilterCount > 0) && (
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedStatusTab('ALL');
                          setCardSearchQuery('');
                          handleResetAllFilters();
                        }}
                        className="px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition cursor-pointer"
                      >
                        Reset All Filters
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => navigate(ROUTES.BOOK_DRIVER)}
                      className="btn-primary-indigo inline-flex items-center gap-1.5 px-4 py-2 text-white text-xs font-bold rounded-xl shadow-sm hover:shadow transition cursor-pointer"
                    >
                      <Plus size={14} />
                      <span>Book a Driver</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* 6. Reusable Pagination Component */}
            {serverPagination.total > 0 && (
              <div className="mt-4">
                <Pagination
                  currentPage={serverPagination.page}
                  totalPages={serverPagination.totalPages}
                  totalItems={serverPagination.total}
                  pageSize={serverPagination.limit}
                  onPageChange={(page) => setCurrentPage(page)}
                  onPageSizeChange={(newSize) => {
                    setAppliedFilters((prev) => ({ ...prev, pageSize: newSize }));
                    setCurrentPage(1);
                  }}
                  pageSizeOptions={[5, 10, 20, 50]}
                  itemLabel="trip requests"
                  showPageSizeSelector
                  showItemCount
                />
              </div>
            )}
          </div>
        </main>
      </div>

      {/* 3. Slide-over Request Details Drawer (GET /api/v1/company/trip-requests/:id) */}
      <RequestDetailsDrawer
        requestId={selectedRequestId}
        request={selectedRequestSnapshot}
        onClose={() => {
          setSelectedRequestId(null);
          setSelectedRequestSnapshot(null);
        }}
        onEditRequest={handleEditRequest}
        onCancelRequest={handleCancelRequest}
        onCallOps={() => alert('Connecting to HireD Operations Desk: +91 80 4000 8899')}
        onDownloadVoucher={(r) =>
          toast.success(`Generating PDF travel voucher for ${r.refCode}...`, 'Voucher Ready')
        }
      />

      {/* 4. Slide-over Filter Side Section */}
      <RequestFiltersDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        fleetVehicles={fleetVehicles}
        appliedFilters={appliedFilters}
        onApplyFilters={handleApplyFilters}
        todayDateStr={getTodayDateString()}
        totalResults={serverPagination.total}
      />

      {/* 5. Edit Trip Request Modal */}
      <EditTripRequestModal
        isOpen={editTarget !== null}
        request={editTarget}
        onClose={() => setEditTarget(null)}
        onSuccess={() => {
          setEditTarget(null);
        }}
      />

      {/* 6. Delete Trip Request Confirmation Modal (DELETE /api/v1/company/trip-requests/:id) */}
      <DeleteTripRequestModal
        isOpen={deleteTarget !== null}
        request={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        isDeleting={isDeleting}
      />
    </div>
  );
};

export default MyRequestsPage;
