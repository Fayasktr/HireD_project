import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  X,
  Phone,
  Car,
  RefreshCw,
} from 'lucide-react';
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { ActiveTripCard } from '../components/active-trips/ActiveTripCard';
import { Pagination } from '../components/ui';
import { RequestDetailsDrawer } from '../components/my-requests/RequestDetailsDrawer';
import { EditTripRequestModal } from '../components/my-requests/EditTripRequestModal';
import type { TransportationRequestItem } from '../components/my-requests/myRequestsTypes';
import {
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
  const activeTripsQuery = useActiveTrips();

  const apiActiveTrips = activeTripsQuery.data?.data?.activeTrips;
  const isLoading = activeTripsQuery.isLoading;
  const isError = activeTripsQuery.isError;

  // Trips State: strictly map live backend active trips with zero mock/fallback data
  const trips: ActiveTripItem[] = useMemo(() => {
    if (!apiActiveTrips || !Array.isArray(apiActiveTrips)) {
      return [];
    }

    const rawList = apiActiveTrips.map(mapApiToActiveTripItem);

    // Filter out test/dummy item B2B-ORDER-ASSIGNED-001 if present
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
  const PAGE_SIZE = 10;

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
      case 'rate-card':
        navigate(ROUTES.RATE_CARD);
        break;
      default:
        navigate(ROUTES.DASHBOARD);
        break;
    }
  };

  // Filtered trips by search query
  const filteredTrips = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return trips;
    return trips.filter((trip) => {
      return (
        trip.tripCode.toLowerCase().includes(q) ||
        trip.tripName.toLowerCase().includes(q) ||
        trip.driver.name.toLowerCase().includes(q) ||
        trip.driver.phone.toLowerCase().includes(q) ||
        trip.vehicle.model.toLowerCase().includes(q) ||
        trip.vehicle.licensePlate.toLowerCase().includes(q) ||
        trip.destination.title.toLowerCase().includes(q) ||
        trip.pickup.title.toLowerCase().includes(q) ||
        (trip.notes && trip.notes.toLowerCase().includes(q))
      );
    });
  }, [trips, searchQuery]);

  // Paginated active trips based on PAGE_SIZE
  const paginatedTrips = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredTrips.slice(start, start + PAGE_SIZE);
  }, [filteredTrips, currentPage]);

  const totalPages = Math.max(1, Math.ceil(filteredTrips.length / PAGE_SIZE));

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
            {/* Row 1: Search Box */}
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

          {/* Main Content: Full-width Active Trips List */}
          <div className="active-trips-grid full-width">
            <div className="active-trips-list-column">
              <div className="active-trips-list-header">
                <div className="active-trips-list-count">
                  {isLoading
                    ? 'Loading active trips...'
                    : `${filteredTrips.length} Active ${filteredTrips.length === 1 ? 'Trip' : 'Trips'}`}
                </div>
              </div>

              <div className="active-trips-card-stack">
                {isLoading ? (
                  /* Loading Skeletons matching ActiveTripCard geometry */
                  <div className="flex flex-col gap-4">
                    {[1, 2].map((idx) => (
                      <div
                        key={idx}
                        className="bg-white border border-slate-200/90 rounded-2xl p-5 shadow-sm animate-pulse flex flex-col gap-4"
                      >
                        {/* Top Header Row Skeleton */}
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-28 h-6 bg-slate-200 rounded-md" />
                            <div className="w-36 h-6 bg-slate-100 rounded-md hidden sm:block" />
                            <div className="w-24 h-6 bg-purple-100/60 rounded-md" />
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <div className="w-16 h-4 bg-slate-200 rounded" />
                            <div className="w-12 h-3 bg-slate-100 rounded" />
                          </div>
                        </div>

                        {/* Stepper Progress Bar Skeleton */}
                        <div className="py-2.5 flex items-center justify-between gap-2 border-y border-slate-100">
                          {[1, 2, 3, 4].map((step) => (
                            <div key={step} className="flex items-center gap-2 flex-1 last:flex-initial">
                              <div className="w-7 h-7 rounded-full bg-slate-200 shrink-0" />
                              <div className="w-16 h-3 bg-slate-100 rounded hidden md:block" />
                              {step < 4 && <div className="h-0.5 bg-slate-100 flex-1 mx-2" />}
                            </div>
                          ))}
                        </div>

                        {/* Route & Driver Section Skeleton */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                          <div className="flex flex-col gap-3">
                            <div className="flex items-start gap-2.5">
                              <div className="w-3 h-3 rounded-full bg-purple-200 shrink-0 mt-1" />
                              <div className="flex flex-col gap-1.5 flex-1">
                                <div className="w-32 h-3.5 bg-slate-200 rounded" />
                                <div className="w-48 h-3 bg-slate-100 rounded" />
                              </div>
                            </div>
                            <div className="flex items-start gap-2.5">
                              <div className="w-3 h-3 rounded-full bg-emerald-200 shrink-0 mt-1" />
                              <div className="flex flex-col gap-1.5 flex-1">
                                <div className="w-36 h-3.5 bg-slate-200 rounded" />
                                <div className="w-40 h-3 bg-slate-100 rounded" />
                              </div>
                            </div>
                          </div>

                          <div className="bg-slate-50 border border-slate-200/70 rounded-xl p-3 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-full bg-slate-200 shrink-0" />
                              <div className="flex flex-col gap-1.5">
                                <div className="w-24 h-3.5 bg-slate-200 rounded" />
                                <div className="w-32 h-3 bg-slate-100 rounded" />
                              </div>
                            </div>
                            <div className="w-8 h-8 rounded-full bg-slate-200 shrink-0" />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : isError ? (
                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: 16,
                      border: '1px solid #FEE2E2',
                      padding: 40,
                      textAlign: 'center',
                    }}
                  >
                    <p style={{ fontWeight: 800, fontSize: 15, color: '#B91C1C', marginBottom: 6 }}>
                      Unable to load active trips
                    </p>
                    <p style={{ fontSize: 13, color: '#64748B', marginBottom: 16 }}>
                      There was an error communicating with the fleet server. Please try refreshing.
                    </p>
                    <button
                      type="button"
                      onClick={() => activeTripsQuery.refetch()}
                      className="btn-book-driver-primary"
                      style={{ display: 'inline-flex', margin: '0 auto', gap: 6 }}
                    >
                      <RefreshCw size={14} />
                      <span>Retry</span>
                    </button>
                  </div>
                ) : filteredTrips.length === 0 ? (
                  <div
                    style={{
                      backgroundColor: '#FFFFFF',
                      borderRadius: 16,
                      border: '1px solid #E2E8F0',
                      padding: 40,
                      textAlign: 'center',
                    }}
                  >
                    <div
                      style={{
                        width: 48,
                        height: 48,
                        borderRadius: '50%',
                        backgroundColor: '#F3E8FA',
                        color: '#6F2794',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        margin: '0 auto 14px',
                      }}
                    >
                      <Car size={24} />
                    </div>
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
                          setCurrentPage(1);
                        }}
                        className="toolbar-dropdown-btn"
                        style={{ display: 'inline-flex', margin: '0 auto' }}
                      >
                        Clear Search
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

              {/* Pagination controls at the bottom */}
              {!isLoading && filteredTrips.length > PAGE_SIZE && (
                <div className="mt-4">
                  <Pagination
                    currentPage={currentPage}
                    totalPages={totalPages}
                    totalItems={filteredTrips.length}
                    pageSize={PAGE_SIZE}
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
