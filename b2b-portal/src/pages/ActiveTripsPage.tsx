import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  ChevronDown,
  Calendar,
  Filter,
  CheckCircle,
  X,
  Phone,
  MessageSquare,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { ActiveTripCard } from '../components/active-trips/ActiveTripCard';
import { LiveMapDrawer } from '../components/active-trips/LiveMapDrawer';
import {
  INITIAL_ACTIVE_TRIPS,
  mapApiToActiveTripItem,
} from '../components/active-trips/activeTripsData';
import type { ActiveTripItem } from '../components/active-trips/activeTripsTypes';
import { useAuthStore } from '../store/useAuthStore';
import { getActiveTripsApi } from '../services/tripRequestService';
import { QUERY_KEYS } from '../config/queryKeys';
import { ROUTES } from '../routes/paths';
import '../components/dashboard/dashboard.css';
import '../components/active-trips/activeTrips.css';

export const ActiveTripsPage: React.FC = () => {
  const navigate = useNavigate();
  const company = useAuthStore((state) => state.company);
  const user = useAuthStore((state) => state.user);
  const accessToken = useAuthStore((state) => state.accessToken);
  const logout = useAuthStore((state) => state.logout);

  const companyName = company?.companyName || user?.companyName || 'ABC Technologies';

  // Navigation & Mobile state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Live Active Trips query from GET /api/v1/company/trip-requests/active-trips
  const activeTripsQuery = useQuery({
    queryKey: QUERY_KEYS.activeTrips.byToken(accessToken),
    queryFn: ({ signal }) => getActiveTripsApi(accessToken, signal),
    enabled: Boolean(accessToken),
    refetchInterval: 12000, // Live poll every 12s for real-time chauffeur dispatch telemetry
    staleTime: 5000,
  });

  const apiActiveTrips = activeTripsQuery.data?.data?.activeTrips;

  // Trips State: map backend active trips; fallback to demo dataset if initial load
  const trips: ActiveTripItem[] = useMemo(() => {
    if (apiActiveTrips && Array.isArray(apiActiveTrips)) {
      return apiActiveTrips.map(mapApiToActiveTripItem);
    }
    return INITIAL_ACTIVE_TRIPS;
  }, [apiActiveTrips]);

  const [selectedTripId, setSelectedTripId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'latest' | 'eta' | 'distance'>('latest');

  // Interactive Call / Message Modal State
  const [activeModalTrip, setActiveModalTrip] = useState<{
    trip: ActiveTripItem;
    type: 'call' | 'message';
  } | null>(null);
  const [messageText, setMessageText] = useState('');
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleSignOut = () => {
    logout();
    navigate(ROUTES.LOGIN);
  };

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
      default:
        navigate(ROUTES.DASHBOARD);
        break;
    }
  };

  // Filtered trips
  const filteredTrips = useMemo(() => {
    return trips.filter((trip) => {
      const matchesSearch =
        trip.tripCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        trip.tripName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        trip.driver.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        trip.vehicle.model.toLowerCase().includes(searchQuery.toLowerCase()) ||
        trip.vehicle.licensePlate.toLowerCase().includes(searchQuery.toLowerCase()) ||
        trip.destination.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        trip.pickup.title.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus =
        statusFilter === 'ALL' ||
        (statusFilter === 'IN_TRANSIT' && trip.status === 'IN_TRANSIT') ||
        (statusFilter === 'DRIVER_ARRIVING' && trip.status === 'DRIVER_ARRIVING');

      return matchesSearch && matchesStatus;
    });
  }, [trips, searchQuery, statusFilter]);

  const selectedTrip = selectedTripId
    ? trips.find((t) => t.id === selectedTripId) || null
    : null;

  const handleTripCardClick = (tripId: string) => {
    setSelectedTripId(tripId);
  };

  return (
    <div className="dashboard-shell">
      {/* Toast Notification */}
      {toastMessage && (
        <div
          style={{
            position: 'fixed',
            top: 20,
            right: 20,
            zIndex: 9999,
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            fontSize: 12,
            fontWeight: 700,
            padding: '10px 16px',
            borderRadius: 12,
            boxShadow: '0 10px 30px rgba(0,0,0,0.2)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            border: '1px solid #334155',
          }}
        >
          <CheckCircle size={15} color="#10B981" />
          <span>{toastMessage}</span>
        </div>
      )}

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
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenHelp={() => alert('Support Hotline: +91 80 4000 8899')}
        />

        {/* Scrollable Page Body */}
        <main className="active-trips-content">
          {/* Breadcrumb row */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#64748B', marginBottom: -4 }}>
            <span>Dashboard</span>
            <span>&gt;</span>
            <span>Transportation</span>
            <span>&gt;</span>
            <span style={{ fontWeight: 700, color: '#0F172A' }}>Active Trips</span>
          </div>

          {/* Hero Header Banner */}
          <div className="active-trips-hero-banner">
            <div className="hero-banner-text">
              <div className="hero-banner-title-row">
                <h1 className="hero-banner-title">
                  Active Trips &amp; Live Dispatch
                </h1>
                <span className="hero-banner-live-pill">
                  <span className="hero-banner-live-dot" />
                  {trips.length} Vehicles Moving Now
                </span>
              </div>
              <p className="hero-banner-subtitle">
                Real-time driver locations, ETAs, and trip progress for your organization's active requests.
              </p>
            </div>

            {/* Banner Artwork: matching the Dashboard fleet car illustration */}
            <div className="hero-banner-artwork banner-artwork" aria-hidden="true">
              <img src="/mobile-hero-fleet.webp" alt="" className="banner-fleet-illustration" />
            </div>

            {/* Right Action: Only Book Another Driver button */}
            <div className="hero-banner-actions">
              <button
                type="button"
                onClick={() => navigate(ROUTES.BOOK_DRIVER)}
                className="btn-book-driver-primary"
              >
                <Plus size={15} />
                <span>Book Another Driver</span>
              </button>
            </div>
          </div>

          {/* Filter & Control Toolbar */}
          <div className="active-trips-toolbar">
            <div className="toolbar-left-filters">
              {/* Search */}
              <div className="toolbar-search-box">
                <Search size={14} className="toolbar-search-icon" />
                <input
                  type="text"
                  placeholder="Search by Trip ID, Driver, Vehicle, Destination..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="toolbar-search-input"
                />
              </div>

              {/* All Active Filter */}
              <button
                type="button"
                onClick={() => setStatusFilter(statusFilter === 'ALL' ? 'IN_TRANSIT' : 'ALL')}
                className="toolbar-dropdown-btn"
              >
                <span>All Active ({trips.length})</span>
                <ChevronDown size={13} color="#94A3B8" />
              </button>

              {/* Status Filter */}
              <button
                type="button"
                onClick={() => {
                  if (statusFilter === 'ALL') setStatusFilter('IN_TRANSIT');
                  else if (statusFilter === 'IN_TRANSIT') setStatusFilter('DRIVER_ARRIVING');
                  else setStatusFilter('ALL');
                }}
                className="toolbar-dropdown-btn"
              >
                <Filter size={13} color="#94A3B8" />
                <span>
                  {statusFilter === 'ALL'
                    ? 'Trip Status'
                    : statusFilter === 'IN_TRANSIT'
                    ? 'In Transit'
                    : 'Driver Arriving'}
                </span>
                <ChevronDown size={13} color="#94A3B8" />
              </button>

              {/* Date Filter */}
              <button
                type="button"
                onClick={() => alert('Filtering date: Today')}
                className="toolbar-dropdown-btn"
              >
                <Calendar size={13} color="#94A3B8" />
                <span>Date</span>
                <ChevronDown size={13} color="#94A3B8" />
              </button>
            </div>
          </div>

          {/* Main Content: Full-width Active Trips List */}
          <div className="active-trips-grid full-width">
            <div className="active-trips-list-column">
              <div className="active-trips-list-header">
                <div className="active-trips-list-count">
                  {filteredTrips.length} Active {filteredTrips.length === 1 ? 'Trip' : 'Trips'}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    if (sortBy === 'latest') setSortBy('eta');
                    else if (sortBy === 'eta') setSortBy('distance');
                    else setSortBy('latest');
                  }}
                  className="active-trips-sort-btn"
                >
                  <span>Sort by:</span>
                  <span style={{ fontWeight: 800, color: '#0F172A' }}>
                    {sortBy === 'latest'
                      ? 'Latest Update'
                      : sortBy === 'eta'
                      ? 'Estimated Time'
                      : 'Distance'}
                  </span>
                  <ChevronDown size={13} color="#94A3B8" />
                </button>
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
                        <span>Request a Driver</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setStatusFilter('ALL');
                        }}
                        className="toolbar-dropdown-btn"
                        style={{ display: 'inline-flex', margin: '0 auto' }}
                      >
                        Reset Filters
                      </button>
                    )}
                  </div>
                ) : (
                  filteredTrips.map((trip) => (
                    <ActiveTripCard
                      key={trip.id}
                      trip={trip}
                      isSelected={selectedTripId === trip.id}
                      onSelect={() => handleTripCardClick(trip.id)}
                      onCallDriver={(t) => setActiveModalTrip({ trip: t, type: 'call' })}
                      onMessageDriver={(t) => setActiveModalTrip({ trip: t, type: 'message' })}
                    />
                  ))
                )}
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* Sliding Map Overlay Drawer (From Left Side) */}
      <LiveMapDrawer
        isOpen={Boolean(selectedTripId)}
        trip={selectedTrip}
        allTrips={trips}
        onClose={() => setSelectedTripId(null)}
        onCallDriver={(t) => setActiveModalTrip({ trip: t, type: 'call' })}
        onMessageDriver={(t) => setActiveModalTrip({ trip: t, type: 'message' })}
      />

      {/* Driver Call / Message Modal */}
      {activeModalTrip && (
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
                {activeModalTrip.type === 'call' ? (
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
                ) : (
                  <div
                    style={{
                      width: 32,
                      height: 32,
                      borderRadius: '50%',
                      backgroundColor: '#EFF6FF',
                      color: '#3B50F0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <MessageSquare size={16} />
                  </div>
                )}
                <h3 style={{ fontSize: 14, fontWeight: 800, color: '#0F172A', margin: 0 }}>
                  {activeModalTrip.type === 'call'
                    ? `Call Driver: ${activeModalTrip.trip.driver.name}`
                    : `Message Driver: ${activeModalTrip.trip.driver.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalTrip(null)}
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
            {activeModalTrip.type === 'call' ? (
              <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14 }}>
                <img
                  src={activeModalTrip.trip.driver.avatarUrl}
                  alt={activeModalTrip.trip.driver.name}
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
                    {activeModalTrip.trip.driver.name}
                  </div>
                  <div style={{ fontSize: 12, color: '#64748B', marginTop: 2 }}>
                    {activeModalTrip.trip.vehicle.model} &bull; {activeModalTrip.trip.vehicle.licensePlate}
                  </div>
                  <div style={{ fontSize: 14, fontWeight: 800, fontFamily: 'monospace', color: '#3B50F0', marginTop: 6 }}>
                    {activeModalTrip.trip.driver.phone}
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                  <a
                    href={`tel:${activeModalTrip.trip.driver.phone}`}
                    onClick={() => {
                      showToast(`Calling ${activeModalTrip.trip.driver.name}...`);
                      setActiveModalTrip(null);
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
                    onClick={() => setActiveModalTrip(null)}
                    className="toolbar-dropdown-btn"
                    style={{ padding: '10px 16px' }}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label
                    htmlFor="driverMsg"
                    style={{ display: 'block', fontSize: 12, fontWeight: 700, color: '#334155', marginBottom: 6 }}
                  >
                    Message to Driver Console
                  </label>
                  <textarea
                    id="driverMsg"
                    rows={3}
                    placeholder="Enter dispatch notes, gate directions, or contact updates..."
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    style={{
                      width: '100%',
                      padding: 10,
                      fontSize: 12.5,
                      backgroundColor: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: 10,
                      color: '#0F172A',
                      outline: 'none',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    onClick={() => {
                      if (!messageText.trim()) return;
                      showToast(`Message transmitted to ${activeModalTrip.trip.driver.name}'s vehicle.`);
                      setMessageText('');
                      setActiveModalTrip(null);
                    }}
                    className="btn-book-driver-primary"
                    style={{ flex: 1, justifyContent: 'center' }}
                  >
                    Send to Driver
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModalTrip(null)}
                    className="toolbar-dropdown-btn"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ActiveTripsPage;
