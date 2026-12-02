import React, { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Plus,
  Search,
  Calendar,
  Car,
  AlertCircle,
  RotateCw,
  X,
  SlidersHorizontal,
  Loader2,
  Layers,
} from 'lucide-react';
import { TRIP_CATEGORY_META, type B2BTripCategory } from '../constants/tripCategories';
import { ORDER_STATUS } from '../constants/orderStatuses';
import { useAuthStore } from '../store/useAuthStore';
import { getCompanyProfileApi } from '../services/authService';
import { useMyRequestsPageState } from '../hooks/useMyRequestsPageState';
import { resolveCompanyName } from '../utils/companyName';
import { useLogout } from '../hooks/useLogout';
import { ROUTES } from '../routes/paths';
import { QUERY_KEYS } from '../config/queryKeys';
import { formatDateDMY, getTodayDateString } from '../utils/dateUtils';
import { toast } from '../store/useToastStore';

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
import { RequestFiltersDrawer } from '../components/my-requests/RequestFiltersDrawer';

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

const STATUS_DISPLAY_LABELS: Record<string, string> = {
  ALL: 'All Statuses',
  [ORDER_STATUS.RECEIVED]: 'Pending',
  [ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL]: 'Credit Hold',
  [ORDER_STATUS.ACCEPTED]: 'Accepted',
  [ORDER_STATUS.DRIVER_ASSIGNED]: 'Driver Assigned',
  [ORDER_STATUS.ONGOING]: 'Ongoing',
  [ORDER_STATUS.REJECTED]: 'Rejected',
  [ORDER_STATUS.CANCELLED]: 'Cancelled',
  [ORDER_STATUS.COMPLETED]: 'Completed',
  PENDING_REVIEW: 'Pending',
  IN_PROGRESS: 'Accepted',
};

export const MyRequestsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuthStore((state) => state.user);
  const company = useAuthStore((state) => state.company);
  const accessToken = useAuthStore((state) => state.accessToken);
  const { logout: handleSignOut, isLoggingOut } = useLogout();

  // 1. Fetch live company profile
  const profileQuery = useQuery({
    queryKey: QUERY_KEYS.profile.byToken(accessToken),
    queryFn: () => getCompanyProfileApi(accessToken!),
    enabled: Boolean(accessToken),
    retry: false,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
  });

  const activeCompany = profileQuery.data?.data || company;
  const companyName = resolveCompanyName(activeCompany?.companyName || user?.companyName);
  const userRole = user?.role || 'Transport Admin';

  // Navigation & Shell State
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');

  // Encapsulated MyRequests Page Domain State & Mutations (SOLID SRP & DIP)
  const {
    selectedRequestId,
    setSelectedRequestId,
    setSelectedRequestSnapshot,
    editTarget,
    setEditTarget,
    deleteTarget,
    setDeleteTarget,
    isDeleting,
    selectedStatusTab,
    setSelectedStatusTab,
    cardSearchQuery,
    setCardSearchQuery,
    isSearching,
    isFilterDrawerOpen,
    setIsFilterDrawerOpen,
    setCurrentPage,
    appliedFilters,
    setAppliedFilters,
    fleetVehicles,
    selectedVehicle,
    effectiveDate,
    activeFilterCount,
    serverPagination,
    displayedRequests,
    isLoadingRequests,
    isRequestsError,
    requestsError,
    refetchRequests,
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
  } = useMyRequestsPageState();

  const deepLinkOrderId = searchParams.get('orderId');
  useEffect(() => {
    if (deepLinkOrderId) {
      setSelectedRequestSnapshot(null);
      setSelectedRequestId(deepLinkOrderId);
    }
  }, [deepLinkOrderId, setSelectedRequestId, setSelectedRequestSnapshot]);

  const handleSidebarTabSelect = (tab: string) => {
    if (tab === 'dashboard') {
      navigate(ROUTES.DASHBOARD);
    } else if (tab === 'book-driver') {
      navigate(ROUTES.BOOK_DRIVER);
    } else if (tab === 'vehicles' || tab === 'fleet') {
      navigate(ROUTES.VEHICLES);
    } else if (tab === 'requests') {
      // Already on requests
    } else if (tab === 'active-trips') {
      navigate(ROUTES.ACTIVE_TRIPS);
    } else if (tab === 'history' || tab === 'trip-history') {
      navigate(ROUTES.TRIP_HISTORY);
    } else if (tab === 'invoices') {
      navigate(ROUTES.INVOICES);
    } else if (tab === 'rate-card') {
      navigate(ROUTES.RATE_CARD);
    } else {
      navigate(ROUTES.DASHBOARD);
    }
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
          isSigningOut={isLoggingOut}
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenHelp={() => alert('HireD Priority Corporate Desk: 24/7 dedicated support')}
        />

        {/* Content Container */}
        <main className="dashboard-content-container">
          <div className="requests-page-container">
            {/* Search and Action Filters Toolbar */}
            <div className="requests-toolbar-card">
              {/* Row 1: Search Input + Filters Action Button */}
              <div className="requests-toolbar-main-row">
                <div className="requests-search-box">
                  {isSearching ? (
                    <Loader2 size={15} className="text-[#6F2794] animate-spin shrink-0" />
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

                {/* Filter Side Section Trigger Button */}
                <button
                  type="button"
                  className={`btn-toolbar-control ${activeFilterCount > 0
                    ? 'border-[#6F2794] text-[#6F2794] bg-[#F3E8FA]/60 font-semibold shadow-xs'
                    : ''
                    }`}
                  onClick={() => setIsFilterDrawerOpen(true)}
                  aria-label="Open filter options"
                >
                  <SlidersHorizontal
                    size={14}
                    className={`shrink-0 ${activeFilterCount > 0 ? 'text-[#6F2794]' : 'text-slate-500'}`}
                  />
                  <span>Filters</span>
                  {activeFilterCount > 0 && (
                    <span className="w-5 h-5 rounded-full bg-[#6F2794] text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                      {activeFilterCount}
                    </span>
                  )}
                </button>
              </div>

              {/* Row 2: Book a Driver CTA */}
              <button
                type="button"
                className="btn-book-driver-cta"
                onClick={() => navigate(ROUTES.BOOK_DRIVER)}
              >
                <Plus size={13} className="shrink-0" />
                <span>Book a Driver</span>
              </button>
            </div>

            {/* Active Filters Summary Strip */}
            {activeFilterCount > 0 && (
              <div className="flex items-center gap-2 flex-wrap px-4 py-2 bg-slate-50 border border-slate-200/80 rounded-xl text-xs -mt-2 mb-2">
                <span className="text-slate-500 font-semibold text-[11px] uppercase tracking-wider">
                  Active Filters:
                </span>
                {selectedStatusTab !== 'ALL' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white text-[#6F2794] border border-[#6F2794]/20 rounded-lg shadow-2xs font-medium">
                    <span>
                      Status: {STATUS_DISPLAY_LABELS[selectedStatusTab] || selectedStatusTab}
                    </span>
                    <button
                      type="button"
                      onClick={handleClearStatusFilter}
                      className="hover:text-rose-600 cursor-pointer ml-0.5"
                      title="Clear status filter"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {appliedFilters.category && appliedFilters.category !== 'ALL' && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white text-[#6F2794] border border-[#6F2794]/20 rounded-lg shadow-2xs font-medium">
                    <Layers size={12} className="text-[#6F2794]" />
                    <span>
                      Category:{' '}
                      {TRIP_CATEGORY_META[appliedFilters.category as B2BTripCategory]?.label ||
                        appliedFilters.category}
                    </span>
                    <button
                      type="button"
                      onClick={handleClearCategoryFilter}
                      className="hover:text-rose-600 cursor-pointer ml-0.5"
                      title="Clear category filter"
                    >
                      <X size={12} />
                    </button>
                  </span>
                )}
                {selectedVehicle && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white text-[#6F2794] border border-[#6F2794]/20 rounded-lg shadow-2xs font-medium">
                    <Car size={12} className="text-[#6F2794]" />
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
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white text-[#6F2794] border border-[#6F2794]/20 rounded-lg shadow-2xs font-medium">
                    <Calendar size={12} className="text-[#6F2794]" />
                    <span>
                      Date: {effectiveDate === getTodayDateString() ? `Today (${formatDateDMY(effectiveDate)})` : formatDateDMY(effectiveDate)}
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
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white text-[#6F2794] border border-[#6F2794]/20 rounded-lg shadow-2xs font-medium">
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

            {/* Request Cards List Stack / Loading / Error / Empty States */}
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
                  itemLabel="trip requests"
                  showPageSizeSelector={false}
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
        onClose={() => {
          setSelectedRequestId(null);
          setSelectedRequestSnapshot(null);
          if (searchParams.has('orderId')) {
            const nextParams = new URLSearchParams(searchParams);
            nextParams.delete('orderId');
            setSearchParams(nextParams, { replace: true });
          }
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
          refetchRequests();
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
