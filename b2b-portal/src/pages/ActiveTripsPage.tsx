import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  PhoneCall,
  Plus,
  Search,
  ChevronDown,
  Calendar,
  Map,
  List,
  Filter,
  CheckCircle,
  X,
  Phone,
  MessageSquare,
} from 'lucide-react';
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { ActiveTripCard } from '../components/active-trips/ActiveTripCard';
import { LiveMapSection } from '../components/active-trips/LiveMapSection';
import { ActiveTripsSummaryCard } from '../components/active-trips/ActiveTripsSummaryCard';
import { INITIAL_ACTIVE_TRIPS, INITIAL_SUMMARY_METRICS } from '../components/active-trips/activeTripsData';
import type { ActiveTripItem } from '../components/active-trips/activeTripsTypes';
import { useAuthStore } from '../store/useAuthStore';
import '../components/dashboard/dashboard.css';
import '../components/active-trips/activeTrips.css';

export const ActiveTripsPage: React.FC = () => {
  const navigate = useNavigate();
  const company = useAuthStore((state) => state.company);
  const user = useAuthStore((state) => state.user);
  const logout = useAuthStore((state) => state.logout);

  const companyName = company?.companyName || user?.companyName || 'ABC Technologies';

  // Navigation & Mobile state
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Trips State
  const [trips] = useState<ActiveTripItem[]>(INITIAL_ACTIVE_TRIPS);
  const [selectedTripId, setSelectedTripId] = useState<string>(INITIAL_ACTIVE_TRIPS[0]?.id || '');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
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
    navigate('/login');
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

  const selectedTrip =
    trips.find((t) => t.id === selectedTripId) || trips[0];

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
        onSelectTab={(tab) => {
          if (tab === 'dashboard') navigate('/dashboard');
          else if (tab === 'active-trips') navigate('/active-trips');
          else if (tab === 'book-driver') navigate('/book-driver');
          else if (tab === 'requests') navigate('/requests');
        }}
        onOpenBooking={() => navigate('/book-driver')}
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

            {/* Banner Artwork SVG */}
            <div className="hero-banner-artwork">
              <svg viewBox="0 0 320 90" width="100%" height="100%">
                {/* Road surface */}
                <path d="M 0 75 Q 160 50 320 70" stroke="#CBD5E1" strokeWidth="6" fill="none" />
                <path d="M 0 75 Q 160 50 320 70" stroke="#E2E8F0" strokeWidth="2" strokeDasharray="6 6" fill="none" />
                {/* Skyline outlines */}
                <rect x="60" y="30" width="18" height="35" fill="#E2E8F0" rx="2" />
                <rect x="85" y="20" width="22" height="45" fill="#CBD5E1" rx="2" />
                <rect x="115" y="35" width="16" height="30" fill="#E2E8F0" rx="2" />
                <rect x="140" y="25" width="26" height="40" fill="#CBD5E1" rx="2" />
                {/* Sleek Modern Vehicle */}
                <g transform="translate(190, 42)">
                  {/* Car shadow */}
                  <ellipse cx="40" cy="24" rx="38" ry="4" fill="#64748B" fillOpacity="0.18" />
                  {/* Car body */}
                  <path
                    d="M 5 18 C 10 10, 22 4, 38 4 C 54 4, 66 10, 72 18 L 76 20 C 78 22, 78 24, 75 25 L 5 25 C 2 25, 2 22, 5 20 Z"
                    fill="#3B50F0"
                  />
                  {/* Windshield */}
                  <path
                    d="M 22 10 L 36 6 L 50 10 L 46 16 L 24 16 Z"
                    fill="#EFF6FF"
                  />
                  {/* Wheels */}
                  <circle cx="20" cy="24" r="5" fill="#1E293B" />
                  <circle cx="20" cy="24" r="2.5" fill="#94A3B8" />
                  <circle cx="60" cy="24" r="5" fill="#1E293B" />
                  <circle cx="60" cy="24" r="2.5" fill="#94A3B8" />
                  {/* Location pin above car */}
                  <g transform="translate(35, -12)">
                    <circle cx="5" cy="5" r="7" fill="#3B50F0" />
                    <circle cx="5" cy="5" r="3" fill="#FFFFFF" />
                  </g>
                </g>
              </svg>
            </div>

            {/* Right Action Buttons */}
            <div className="hero-banner-actions">
              <button
                type="button"
                onClick={() => alert('Dispatching Priority 24/7 Operations Desk... Hotline: +91 80 4000 8899')}
                className="btn-emergency-desk"
              >
                <PhoneCall size={15} color="#EF4444" />
                <span>24/7 Ops Emergency Desk</span>
              </button>

              <button
                type="button"
                onClick={() => navigate('/book-driver')}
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

            {/* Right: View Mode & Live Updates */}
            <div className="toolbar-right-controls">
              <div className="view-mode-toggle">
                <button
                  type="button"
                  onClick={() => setViewMode('map')}
                  className={`view-mode-btn ${viewMode === 'map' ? 'active' : ''}`}
                >
                  <Map size={13} />
                  <span>Map View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`view-mode-btn ${viewMode === 'list' ? 'active' : ''}`}
                >
                  <List size={13} />
                  <span>List View</span>
                </button>
              </div>

              <div className="live-updates-tag">
                <span className="hero-banner-live-dot" />
                <span>Live Updates</span>
              </div>
            </div>
          </div>

          {/* Main 2-Column Grid */}
          <div className="active-trips-grid">
            {/* Left Column: Trips List */}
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
                    <p style={{ fontWeight: 800, fontSize: 14, color: '#334155', marginBottom: 4 }}>
                      No active trips match your search
                    </p>
                    <p style={{ fontSize: 12, color: '#94A3B8', marginBottom: 12 }}>
                      Try clearing filters or search queries
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setStatusFilter('ALL');
                      }}
                      className="toolbar-dropdown-btn"
                    >
                      Reset Filters
                    </button>
                  </div>
                ) : (
                  filteredTrips.map((trip) => (
                    <ActiveTripCard
                      key={trip.id}
                      trip={trip}
                      isSelected={selectedTrip.id === trip.id}
                      onSelect={() => setSelectedTripId(trip.id)}
                      onCallDriver={(t) => setActiveModalTrip({ trip: t, type: 'call' })}
                      onMessageDriver={(t) => setActiveModalTrip({ trip: t, type: 'message' })}
                    />
                  ))
                )}
              </div>
            </div>

            {/* Right Column: Live Map & Summary */}
            {viewMode === 'map' && (
              <div className="map-summary-stack">
                <LiveMapSection
                  selectedTrip={selectedTrip}
                  allTrips={trips}
                  onSelectTrip={(t) => setSelectedTripId(t.id)}
                />

                <ActiveTripsSummaryCard metrics={INITIAL_SUMMARY_METRICS} />
              </div>
            )}
          </div>
        </main>
      </div>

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
