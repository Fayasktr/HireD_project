import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  SlidersHorizontal,
  X,
  Phone,
} from 'lucide-react';
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { ActiveTripCard } from '../components/active-trips/ActiveTripCard';
import {
  ActiveTripsFilterDrawer,
  type ActiveTripsFilters,
} from '../components/active-trips/ActiveTripsFilterDrawer';
import { Pagination } from '../components/ui';
import { RequestDetailsDrawer } from '../components/my-requests/RequestDetailsDrawer';
import { EditTripRequestModal } from '../components/my-requests/EditTripRequestModal';
import type { TransportationRequestItem } from '../components/my-requests/myRequestsTypes';
import {
  INITIAL_ACTIVE_TRIPS,
  mapApiToActiveTripItem,
  mapActiveTripToRequestItem,
} from '../components/active-trips/activeTripsData';
import type { ActiveTripItem } from '../components/active-trips/activeTripsTypes';
import { useAuthStore } from '../store/useAuthStore';
import { useActiveTrips } from '../hooks/useTripRequests';
import { resolveCompanyName } from '../utils/companyName';
import { useLogout } from '../hooks/useLogout';
import { toast } from '../store/useToastStore';
import { ROUTES } from '../routes/paths';
import '../components/dashboard/dashboard.css';
import '../components/active-trips/activeTrips.css';
import '../components/my-requests/myRequests.css';

export const ActiveTripsPage: React.FC = () => {
  const navigate = useNavigate();
  const company = useAuthStore((state) => state.company);
  const user = useAuthStore((state) => state.user);
  const { logout: handleSignOut, isLoggingOut } = useLogout();

  const companyName = resolveCompanyName(company?.companyName || user?.companyName);

  // Navigation & Mobile state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live Active Trips query via dedicated domain hook (SOLID SRP & DIP)
  const activeTripsQuery = useActiveTrips({ refetchInterval: 12000 });

  const apiActiveTrips = activeTripsQuery.data?.data?.activeTrips;

  // Trips State: map backend active trips; fallback to demo dataset if initial load
  const trips: ActiveTripItem[] = useMemo(() => {
    const rawList =
      apiActiveTrips && Array.isArray(apiActiveTrips)
        ? apiActiveTrips.map(mapApiToActiveTripItem)
        : INITIAL_ACTIVE_TRIPS;

    // Filter out the trip with code B2B-ORDER-ASSIGNED-001 so only ORD-0002 and ORD-0001 remain
    return rawList.filter((trip) => {
      const normalizedCode = (trip.tripCode || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      const normalizedId = (trip.id || '').replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
      const isAssigned001 =
        normalizedCode.includes('B2BORDERASSIGNED001') ||
        normalizedId.includes('B2BORDERASSIGNED001') ||
        normalizedCode.includes('ASSIGNED001') ||
        normalizedId.includes('ASSIGNED001');
      return !isAssigned001;
    });
  }, [apiActiveTrips]);

  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState<boolean>(false);
  const [filters, setFilters] = useState<ActiveTripsFilters>({
    status: 'ALL',
    dateMode: 'all',
    customDate: '',
    sortBy: 'latest',
    pageSize: 10,
  });

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.status !== 'ALL') count++;
    if (filters.dateMode !== 'all') count++;
    if (filters.sortBy !== 'latest') count++;
    if (filters.pageSize !== 10) count++;
    return count;
  }, [filters]);

  // Driver Call Modal State & Edit Target
  const [callingTrip, setCallingTrip] = useState<ActiveTripItem | null>(null);
  const [editTarget, setEditTarget] = useState<TransportationRequestItem | null>(null);

  const handleSidebarTabSelect = (tab: string) => {
    switch (tab) {
      case 'dashboard':
        navigate(ROUTES.DASHBOARD);
        break;
      case 'book-driver':
        navigate(ROUTES.BOOK_DRIVER);
        break;
      case 'fleet':
      case 'vehicles':
        navigate(ROUTES.VEHICLES);
        break;
      case 'requests':
        navigate(ROUTES.MY_REQUESTS);
        break;
      case 'active-trips':
        // Already on active-trips
        break;
      case 'history':
      case 'trip-history':
        navigate(ROUTES.TRIP_HISTORY);
        break;
      case 'invoices':
        navigate(ROUTES.INVOICES);
        break;
      default:
        navigate(ROUTES.DASHBOARD);
        break;
    }
  };

  // Filtered trips
  const filteredTrips = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    let list = trips.filter((trip) => {
      const matchesSearch =
        !q ||
        trip.tripCode.toLowerCase().includes(q) ||
        trip.tripName.toLowerCase().includes(q) ||
        trip.driver.name.toLowerCase().includes(q) ||
        trip.vehicle.model.toLowerCase().includes(q) ||
        trip.vehicle.licensePlate.toLowerCase().includes(q) ||
        trip.destination.title.toLowerCase().includes(q) ||
        trip.pickup.title.toLowerCase().includes(q);

      const matchesStatus =
        filters.status === 'ALL' ||
        (filters.status === 'IN_TRANSIT' && trip.status === 'IN_TRANSIT') ||
        (filters.status === 'DRIVER_ARRIVING' && trip.status === 'DRIVER_ARRIVING');

      return matchesSearch && matchesStatus;
    });

    if (filters.sortBy === 'eta') {
      list = [...list].sort((a, b) => a.etaDisplay.localeCompare(b.etaDisplay));
    } else if (filters.sortBy === 'distance') {
      list = [...list].sort((a, b) => a.distanceLeftDisplay.localeCompare(b.distanceLeftDisplay));
    }

    return list;
  }, [trips, searchQuery, filters]);

  // Paginated active trips based on pageSize
  const paginatedTrips = useMemo(() => {
    const start = (currentPage - 1) * filters.pageSize;
    return filteredTrips.slice(start, start + filters.pageSize);
  }, [filteredTrips, currentPage, filters.pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredTrips.length / filters.pageSize));

  const selectedTrip = selectedTripId
    ? trips.find((t) => t.id === selectedTripId) || null
    : null;

  const handleTripCardClick = (tripId: string) => {
    setSelectedTripId(tripId);
  };

  return (
    <div className="dashboard-shell">
      {/* Main Left Navigation Sidebar */}
      <DashboardSidebar
        activeTab="active-trips"
        onSelectTab={handleSidebarTabSelect}
        onOpenBooking={() => navigate(ROUTES.BOOK_DRIVER)}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* Center & Right Content Shell */}
      <div className="dashboard-main-area">
        {/* Top Navbar */}
        <DashboardTopbar
          companyName={companyName}
          userRole="Transport Admin"
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSignOut={handleSignOut}
          isSigningOut={isLoggingOut}
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenHelp={() => alert('Support Hotline: +91 80 4000 8899')}
        />

        {/* Scrollable Page Body */}
        <main className="active-trips-content">
          {/* Filter & Control Toolbar - Two Rows on Mobile, Single Row on Desktop */}
          <div className="active-trips-toolbar">
            {/* Row 1: Search Box (higher width) + Filter Button (small icon on mobile) */}
            <div className="active-trips-toolbar-main-row">
              <div className="toolbar-search-box">
                <Search size={14} className="toolbar-search-icon" />
                <input
                  type="text"
                  placeholder="Search trips, driver, vehicle..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="toolbar-search-input"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setCurrentPage(1);
                    }}
                    className="toolbar-search-clear"
                    title="Clear search"
                  >
                    <X size={13} />
                  </button>
                )}
              </div>

              {/* Filter Trigger Button */}
              <button
                type="button"
                onClick={() => setIsFilterDrawerOpen(true)}
                className={`toolbar-filter-btn ${activeFilterCount > 0 ? 'active' : ''}`}
                aria-label="Open filter options"
                title="Filters"
              >
                <SlidersHorizontal size={15} />
                <span className="toolbar-filter-btn-text">Filters</span>
                {activeFilterCount > 0 && (
                  <span className="toolbar-filter-badge">{activeFilterCount}</span>
                )}
              </button>
            </div>

            {/* Row 2 on Mobile / Right Action on Desktop: Book a Driver CTA */}
            {trips.length > 0 && (
              <button
                type="button"
                onClick={() => navigate(ROUTES.BOOK_DRIVER)}
                className="btn-book-driver-primary"
              >
                <Plus size={15} />
                <span>Book a Driver</span>
              </button>
            )}
          </div>

          {/* Active Filter Chips Row */}
          {activeFilterCount > 0 && (
            <div className="active-trips-chips-row">
              <span className="text-[11px] font-semibold text-slate-500">Active:</span>
              {filters.status !== 'ALL' && (
                <span className="active-trips-chip">
                  <span>Status: {filters.status === 'IN_TRANSIT' ? 'In Transit' : 'Driver Arriving'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setFilters((prev) => ({ ...prev, status: 'ALL' }));
                      setCurrentPage(1);
                    }}
                    title="Remove status filter"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {filters.dateMode !== 'all' && (
                <span className="active-trips-chip">
                  <span>Date: {filters.dateMode === 'today' ? 'Today' : filters.customDate || 'Custom'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setFilters((prev) => ({ ...prev, dateMode: 'all', customDate: '' }));
                      setCurrentPage(1);
                    }}
                    title="Remove date filter"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {filters.sortBy !== 'latest' && (
                <span className="active-trips-chip">
                  <span>Sort: {filters.sortBy === 'eta' ? 'Estimated Time' : 'Distance'}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setFilters((prev) => ({ ...prev, sortBy: 'latest' }));
                      setCurrentPage(1);
                    }}
                    title="Reset sort"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              {filters.pageSize !== 10 && (
                <span className="active-trips-chip">
                  <span>{filters.pageSize} per page</span>
                  <button
                    type="button"
                    onClick={() => {
                      setFilters((prev) => ({ ...prev, pageSize: 10 }));
                      setCurrentPage(1);
                    }}
                    title="Reset page size"
                  >
                    <X size={12} />
                  </button>
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setFilters({
                    status: 'ALL',
                    dateMode: 'all',
                    customDate: '',
                    sortBy: 'latest',
                    pageSize: 10,
                  });
                  setCurrentPage(1);
                }}
                className="text-xs text-slate-500 hover:text-rose-600 underline ml-1 cursor-pointer"
              >
                Clear all
              </button>
            </div>
          )}

          {/* Main Content: Full-width Active Trips List */}
          <div className="active-trips-grid full-width">
            <div className="active-trips-list-column">
              <div className="active-trips-list-header">
                <div className="active-trips-list-count">
                  {filteredTrips.length} Active {filteredTrips.length === 1 ? 'Trip' : 'Trips'}
                </div>
              </div>

              <div className="active-trips-card-stack">
                {filteredTrips.length === 0 ? (
                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: 16,
                      border: '1px solid #E2E8F0',
                      padding: 40,
                      textAlign: 'center',
                    }}
                  >
                    <p style={{ fontWeight: 800, fontSize: 15, color: '#334155', marginBottom: 6 }}>
                      {trips.length === 0 ? 'No active trips at the moment' : 'No active trips match your search'}
                    </p>
                    <p style={{ fontSize: 13, color: '#94A3B8', marginBottom: 16 }}>
                      {trips.length === 0
                        ? 'Requests with an assigned driver or ongoing trip status will appear here with live telemetry.'
                        : 'Try clearing filters or search queries'}
                    </p>
                    {trips.length === 0 ? (
                      <button
                        type="button"
                        onClick={() => navigate(ROUTES.BOOK_DRIVER)}
                        className="btn-book-driver-primary"
                        style={{ display: 'inline-flex', margin: '0 auto' }}
                      >
                        <Plus size={15} />
                        <span>Book a Driver</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setFilters({
                            status: 'ALL',
                            dateMode: 'all',
                            customDate: '',
                            sortBy: 'latest',
                            pageSize: 10,
                          });
                          setCurrentPage(1);
                        }}
                        className="toolbar-dropdown-btn"
                        style={{ display: 'inline-flex', margin: '0 auto' }}
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                ) : (
                  paginatedTrips.map((trip) => (
                    <ActiveTripCard
                      key={trip.id}
                      trip={trip}
                      isSelected={selectedTripId === trip.id}
                      onSelect={() => handleTripCardClick(trip.id)}
                      onCallDriver={(t) => setCallingTrip(t)}
                    />
                  ))
                )}
              </div>

              {/* Pagination controls */}
              {filteredTrips.length > filters.pageSize && (
                <div className="mt-4">
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    totalItems={filteredTrips.length}
                    pageSize={filters.pageSize}
                    onPageChange={(p) => setCurrentPage(p)}
                    itemLabel="active trips"
                    showPageSizeSelector={false}
                    showItemCount
                  />
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      {/* Filter Drawer from the right */}
      <ActiveTripsFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={filters}
        onApplyFilters={(newFilters) => {
          setFilters(newFilters);
          setCurrentPage(1);
        }}
        onResetFilters={() => {
          setFilters({
            status: 'ALL',
            dateMode: 'all',
            customDate: '',
            sortBy: 'latest',
            pageSize: 10,
          });
          setCurrentPage(1);
        }}
        totalCount={trips.length}
        filteredCount={filteredTrips.length}
      />

      {/* Slide-over Request Details Drawer with Timeline (matching My Requests page) */}
      <RequestDetailsDrawer
        requestId={selectedTripId}
        request={selectedTrip ? mapActiveTripToRequestItem(selectedTrip) : null}
        onClose={() => setSelectedTripId(null)}
        onEditRequest={(req) => {
          setSelectedTripId(null);
          setEditTarget(req);
        }}
        onCallOps={() => toast.info('Connecting to HireD Operations Desk: +91 80 4000 8899', 'Operations Desk')}
        onDownloadVoucher={(r) =>
          toast.success(`Generating PDF travel voucher for ${r.refCode}...`, 'Voucher Ready')
        }
      />

{/* Edit Trip Request Modal */ }
<EditTripRequestModal
  isOpen={editTarget !== null}
  request={editTarget}
  onClose={() => setEditTarget(null)}
  onSuccess={() => {
    setEditTarget(null);
    activeTripsQuery.refetch();
    toast.success('Trip request updated successfully.', 'Request Updated');
  }}
/>

{/* Driver Call Modal */ }
{
  callingTrip && (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        backgroundColor: 'rgba(15, 23, 42, 0.45)',
        backdropFilter: 'blur(4px)',
      }}
    >
      <div
        style={{
          backgroundColor: '#FFFFFF',
          borderRadius: 16,
          border: '1px solid #CBD5E1',
          boxShadow: '0 20px 50px rgba(15, 23, 42, 0.2)',
          maxWidth: 440,
          width: '100%',
          padding: 24,
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingBottom: 12,
            borderBottom: '1px solid #F1F5F9',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div
              style={{
                width: 32,
                height: 32,
                borderRadius: '50%',
                backgroundColor: '#ECFDF5',
                color: '#10B981',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Phone size={16} />
            </div>
            <h3 style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', margin: 0 }}>
              Call Driver: {callingTrip.driver.name}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setCallingTrip(null)}
            style={{
              width: 28,
              height: 28,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 6,
              color: '#64748B',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
            }}
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal Body */}
        <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
          <img
            src={callingTrip.driver.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
            alt={callingTrip.driver.name}
            style={{
              width: 64,
              height: 64,
              borderRadius: '50%',
              margin: '0 auto',
              objectFit: 'cover',
              border: '2px solid #10B981',
            }}
          />
          <div>
            <div style={{ fontSize: 16, fontWeight: 800, color: '#0F172A' }}>
              {callingTrip.driver.name}
            </div>
            <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
              {callingTrip.vehicle.model} &bull; {callingTrip.vehicle.licensePlate}
            </div>
            <div style={{ fontSize: 14, fontWeight: 800, fontFamily: 'monospace', color: '#6F2794', marginTop: 6 }}>
              {callingTrip.driver.phone}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
            <a
              href={`tel:${callingTrip.driver.phone}`}
              onClick={() => {
                toast.info(`Calling ${callingTrip.driver.name}...`, 'Dialing Chauffeur');
                setCallingTrip(null);
              }}
              style={{
                flex: 1,
                padding: '10px 16px',
                backgroundColor: '#10B981',
                color: '#FFFFFF',
                borderRadius: 10,
                fontSize: 12.5,
                fontWeight: 700,
                textDecoration: 'none',
                textAlign: 'center',
              }}
            >
              Start Call
            </a>
            <button
              type="button"
              onClick={() => setCallingTrip(null)}
              className="toolbar-dropdown-btn"
              style={{ padding: '10px 16px' }}
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
    </div >
  );
};

export default ActiveTripsPage;
