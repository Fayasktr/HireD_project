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
import { PortalSidebar } from '../components/layout/PortalSidebar';
import { PortalTopbar } from '../components/layout/PortalTopbar';
import { ActiveTripCard } from '../components/active-trips/ActiveTripCard';
import { LiveMapSection } from '../components/active-trips/LiveMapSection';
import { ActiveTripsSummaryCard } from '../components/active-trips/ActiveTripsSummaryCard';
import { INITIAL_ACTIVE_TRIPS, INITIAL_SUMMARY_METRICS } from '../components/active-trips/activeTripsData';
import type { ActiveTripItem } from '../components/active-trips/activeTripsTypes';
import '../components/active-trips/activeTrips.css';

export const ActiveTripsPage: React.FC = () => {
  const navigate = useNavigate();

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

  // Trigger floating feedback toast
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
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
    <div className="flex h-screen bg-[#F8FAFC] font-sans text-slate-800 overflow-hidden">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-5 right-5 z-50 bg-slate-900 text-white text-xs font-semibold px-4 py-2.5 rounded-xl shadow-xl flex items-center gap-2 border border-slate-700 animate-fade-in">
          <CheckCircle size={15} className="text-emerald-400" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Main Left Navigation Sidebar */}
      <PortalSidebar
        activeTab="active-trips"
        activeTripsCount={trips.length}
        myRequestsCount={12}
      />

      {/* Center & Right Content Shell */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Navbar */}
        <PortalTopbar
          breadcrumbs={['Dashboard', 'Transportation', 'Active Trips']}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          companyName="ABC Technologies"
          userRole="Transport Admin"
        />

        {/* Scrollable Page Body */}
        <main className="flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-6">
          {/* Hero Header Banner */}
          <div className="relative rounded-2xl border border-blue-100 bg-gradient-to-r from-blue-50/80 via-white to-blue-50/40 p-6 sm:p-7 shadow-xs overflow-hidden">
            {/* Background Highway/Skyline Graphic Accent */}
            <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-25 pointer-events-none hidden md:block">
              <svg viewBox="0 0 400 150" className="w-full h-full object-cover">
                <path
                  d="M0 120 Q 150 90, 300 110 T 400 90"
                  fill="none"
                  stroke="#3B50F0"
                  strokeWidth="3"
                  strokeDasharray="6 6"
                />
                <circle cx="280" cy="80" r="14" fill="#3B50F0" fillOpacity="0.15" />
                <circle cx="280" cy="80" r="8" fill="#3B50F0" />
              </svg>
            </div>

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              {/* Left Title & Status */}
              <div className="space-y-1.5 max-w-2xl">
                <div className="flex items-center gap-3 flex-wrap">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight font-heading">
                    Active Trips &amp; Live Dispatch
                  </h1>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    {trips.length} Vehicles Moving Now
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-slate-500">
                  Real-time driver locations, ETAs, and trip progress for your organization's active requests.
                </p>
              </div>

              {/* Right CTA Action Buttons */}
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={() => alert('Dispatching Priority 24/7 Operations Desk... Hotline: +91 80 4000 8899')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold rounded-xl border border-slate-200 shadow-xs transition"
                >
                  <PhoneCall size={15} className="text-rose-600" />
                  <span>24/7 Ops Emergency Desk</span>
                </button>

                <button
                  type="button"
                  onClick={() => navigate('/book-driver')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-xl shadow-xs transition"
                >
                  <Plus size={15} />
                  <span>Book Another Driver</span>
                </button>
              </div>
            </div>
          </div>

          {/* Filter & Control Toolbar */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white p-3.5 rounded-2xl border border-slate-200/90 shadow-xs">
            {/* Left Search & Dropdowns */}
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
              {/* Local Search Input */}
              <div className="relative min-w-[240px] max-w-xs flex-1">
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="Search by Trip ID, Driver, Vehicle, Destination..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-xl placeholder:text-slate-400 text-slate-800 focus:outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              {/* All Active Filter */}
              <button
                type="button"
                onClick={() => setStatusFilter(statusFilter === 'ALL' ? 'IN_TRANSIT' : 'ALL')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition"
              >
                <span>All Active ({trips.length})</span>
                <ChevronDown size={13} className="text-slate-400" />
              </button>

              {/* Trip Status Filter */}
              <button
                type="button"
                onClick={() => {
                  if (statusFilter === 'ALL') setStatusFilter('IN_TRANSIT');
                  else if (statusFilter === 'IN_TRANSIT') setStatusFilter('DRIVER_ARRIVING');
                  else setStatusFilter('ALL');
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition"
              >
                <Filter size={13} className="text-slate-400" />
                <span>
                  {statusFilter === 'ALL'
                    ? 'Trip Status'
                    : statusFilter === 'IN_TRANSIT'
                    ? 'In Transit'
                    : 'Driver Arriving'}
                </span>
                <ChevronDown size={13} className="text-slate-400" />
              </button>

              {/* Date Filter */}
              <button
                type="button"
                onClick={() => alert('Filtering date: Today')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl border border-slate-200 transition"
              >
                <Calendar size={13} className="text-slate-400" />
                <span>Date</span>
                <ChevronDown size={13} className="text-slate-400" />
              </button>
            </div>

            {/* Right: View Mode Toggle & Live Updates Indicator */}
            <div className="flex items-center gap-3">
              {/* Map vs List View Segmented Toggle */}
              <div className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200/80">
                <button
                  type="button"
                  onClick={() => setViewMode('map')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition ${
                    viewMode === 'map'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Map size={13} />
                  <span>Map View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('list')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition ${
                    viewMode === 'list'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <List size={13} />
                  <span>List View</span>
                </button>
              </div>

              {/* Live Updates Indicator */}
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200/70">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>Live Updates</span>
              </div>
            </div>
          </div>

          {/* 2-Column Main Layout Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Active Trips Cards (Span 7) */}
            <div className={`space-y-4 ${viewMode === 'list' ? 'lg:col-span-12' : 'lg:col-span-7'}`}>
              {/* Section Header */}
              <div className="flex items-center justify-between px-1">
                <h2 className="text-base font-bold text-slate-900">
                  {filteredTrips.length} Active {filteredTrips.length === 1 ? 'Trip' : 'Trips'}
                </h2>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Sort by:</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (sortBy === 'latest') setSortBy('eta');
                      else if (sortBy === 'eta') setSortBy('distance');
                      else setSortBy('latest');
                    }}
                    className="inline-flex items-center gap-1 text-xs font-bold text-slate-700 hover:text-slate-900"
                  >
                    <span>
                      {sortBy === 'latest'
                        ? 'Latest Update'
                        : sortBy === 'eta'
                        ? 'Estimated Time'
                        : 'Distance'}
                    </span>
                    <ChevronDown size={13} className="text-slate-400" />
                  </button>
                </div>
              </div>

              {/* Trips List */}
              {filteredTrips.length === 0 ? (
                <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center space-y-3">
                  <p className="text-sm font-bold text-slate-700">No active trips match your search</p>
                  <p className="text-xs text-slate-400">Try clearing filters or search queries</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('ALL');
                    }}
                    className="px-3.5 py-1.5 bg-blue-50 text-blue-600 text-xs font-bold rounded-lg hover:bg-blue-100 transition"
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

            {/* Right Column: Live Map & Summary Card (Span 5) */}
            {viewMode === 'map' && (
              <div className="lg:col-span-5 space-y-6">
                {/* Live Driver Locations Map Card */}
                <LiveMapSection
                  selectedTrip={selectedTrip}
                  allTrips={trips}
                  onSelectTrip={(t) => setSelectedTripId(t.id)}
                />

                {/* Active Trips Summary Metrics Card */}
                <ActiveTripsSummaryCard metrics={INITIAL_SUMMARY_METRICS} />
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Driver Call / Message Modal */}
      {activeModalTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs animate-fade-in">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2">
                {activeModalTrip.type === 'call' ? (
                  <div className="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Phone size={16} />
                  </div>
                ) : (
                  <div className="w-8 h-8 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center">
                    <MessageSquare size={16} />
                  </div>
                )}
                <h3 className="font-bold text-slate-900 text-sm">
                  {activeModalTrip.type === 'call'
                    ? `Connect with ${activeModalTrip.trip.driver.name}`
                    : `Direct Dispatch Message: ${activeModalTrip.trip.driver.name}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveModalTrip(null)}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Body */}
            {activeModalTrip.type === 'call' ? (
              <div className="space-y-4 text-center">
                <div className="w-16 h-16 rounded-full mx-auto overflow-hidden border-2 border-emerald-500 shadow-md">
                  <img
                    src={activeModalTrip.trip.driver.avatarUrl}
                    alt={activeModalTrip.trip.driver.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <p className="text-base font-bold text-slate-900">{activeModalTrip.trip.driver.name}</p>
                  <p className="text-xs text-slate-400">{activeModalTrip.trip.vehicle.model} &bull; {activeModalTrip.trip.vehicle.licensePlate}</p>
                  <p className="text-sm font-mono font-bold text-blue-600 mt-2">{activeModalTrip.trip.driver.phone}</p>
                </div>
                <div className="flex items-center gap-3 pt-2">
                  <a
                    href={`tel:${activeModalTrip.trip.driver.phone}`}
                    onClick={() => {
                      showToast(`Calling driver ${activeModalTrip.trip.driver.name}...`);
                      setActiveModalTrip(null);
                    }}
                    className="flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold text-center transition"
                  >
                    Start Call Now
                  </a>
                  <button
                    type="button"
                    onClick={() => setActiveModalTrip(null)}
                    className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label htmlFor="driverMsgInput" className="block text-xs font-bold text-slate-700 mb-1">
                    Message to Driver Console
                  </label>
                  <textarea
                    id="driverMsgInput"
                    rows={3}
                    placeholder="Enter dispatch notes, passenger contact update, or gate directions..."
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    className="w-full p-3 text-xs bg-slate-50 border border-slate-200 rounded-xl placeholder:text-slate-400 text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
                  />
                </div>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      if (!messageText.trim()) return;
                      showToast(`Message transmitted to ${activeModalTrip.trip.driver.name}'s vehicle console.`);
                      setMessageText('');
                      setActiveModalTrip(null);
                    }}
                    className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold transition"
                  >
                    Send to Driver
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveModalTrip(null)}
                    className="py-2.5 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-semibold transition"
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
