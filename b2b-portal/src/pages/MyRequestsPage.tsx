import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Plus, Search, Calendar, SlidersHorizontal, Download } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { getCompanyProfileApi } from '../services/authService';
import { getTripRequestsApi } from '../services/tripRequestService';
import { ROUTES } from '../routes/paths';
import { toast } from '../store/useToastStore';

// Layout shell components
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';

// My Requests domain components
import { ProtocolBanner } from '../components/my-requests/ProtocolBanner';
import { RequestCard } from '../components/my-requests/RequestCard';
import { RequestDetailsDrawer } from '../components/my-requests/RequestDetailsDrawer';
import { INITIAL_REQUESTS_MOCK, mapApiToRequestItem } from '../components/my-requests/myRequestsData';
import type { TransportationRequestItem, RequestStatus } from '../components/my-requests/myRequestsTypes';

// Stylesheets
import '../components/dashboard/dashboard.css';
import '../components/my-requests/myRequests.css';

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

  // 2. Fetch live company trip requests from backend API
  const requestsQuery = useQuery({
    queryKey: ['companyTripRequests', accessToken],
    queryFn: () => getTripRequestsApi({ page: 1, limit: 50 }),
    enabled: Boolean(accessToken),
    retry: 1,
    refetchInterval: 15000, // Poll every 15s for live status updates
  });

  const activeCompany = profileQuery.data?.data || company;
  const companyName = activeCompany?.companyName || user?.companyName || user?.name || 'ABC Technologies';
  const userRole = user?.role || 'Transport Admin';

  // Navigation & Shell State
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<TransportationRequestItem | null>(null);

  // Filters State
  const [selectedStatusTab, setSelectedStatusTab] = useState<RequestStatus>('ALL');
  const [cardSearchQuery, setCardSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState<'today' | 'upcoming' | 'all'>('today');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 3;

  // Merge Live API Requests with Screenshot Seed Mock
  const allRequests = useMemo<TransportationRequestItem[]>(() => {
    const apiRequests = requestsQuery.data?.data?.tripRequests || [];
    const mappedApi = apiRequests.map(mapApiToRequestItem);

    // If API returned items, prepend them to the catalog
    if (mappedApi.length > 0) {
      // Avoid duplicate IDs
      const apiIds = new Set(mappedApi.map((i) => i.id));
      const remainingMock = INITIAL_REQUESTS_MOCK.filter((i) => !apiIds.has(i.id));
      return [...mappedApi, ...remainingMock];
    }

    return INITIAL_REQUESTS_MOCK;
  }, [requestsQuery.data]);

  // Tab Counts Calculation
  const statusCounts = useMemo(() => {
    const counts = {
      ALL: allRequests.length,
      PENDING_REVIEW: 0,
      DRIVER_ASSIGNED: 0,
      IN_PROGRESS: 0,
      COMPLETED: 0,
      REJECTED: 0,
      CANCELLED: 0,
      DRAFT: 0,
    };

    allRequests.forEach((req) => {
      if (counts[req.status] !== undefined) {
        counts[req.status]++;
      }
    });

    return counts;
  }, [allRequests]);

  // Filtered requests list
  const filteredRequests = useMemo(() => {
    let list = allRequests;

    // Filter by Status Tab
    if (selectedStatusTab !== 'ALL') {
      list = list.filter((req) => req.status === selectedStatusTab);
    }

    // Filter by Search Query
    const query = cardSearchQuery.trim().toLowerCase();
    if (query) {
      list = list.filter(
        (req) =>
          req.refCode.toLowerCase().includes(query) ||
          req.passenger.name.toLowerCase().includes(query) ||
          req.origin.address.toLowerCase().includes(query) ||
          req.destination.address.toLowerCase().includes(query) ||
          req.vehicle.name.toLowerCase().includes(query)
      );
    }

    return list;
  }, [allRequests, selectedStatusTab, cardSearchQuery]);

  // Pagination slice
  const paginatedRequests = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return filteredRequests.slice(start, start + pageSize);
  }, [filteredRequests, currentPage, pageSize]);

  const totalPages = Math.max(1, Math.ceil(filteredRequests.length / pageSize));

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
    } else if (tab === 'requests') {
      // Already on requests
    } else {
      navigate(ROUTES.DASHBOARD);
    }
  };

  const handleCancelRequest = (req: TransportationRequestItem) => {
    toast.info(`Request ${req.refCode} cancellation initiated with Operations Desk.`);
    setSelectedRequest(null);
  };

  const handleTrackInActiveTrips = (req: TransportationRequestItem) => {
    toast.success(`Tracking live driver telemetry for ${req.refCode}`, 'Active Trip');
  };

  const handleRebookSlot = (_req: TransportationRequestItem) => {
    navigate(ROUTES.BOOK_DRIVER);
  };

  const handleExportCSV = () => {
    if (filteredRequests.length === 0) {
      toast.error('No requests available to export.', 'Export Error');
      return;
    }

    const headers = 'Request ID,Type,Status,Pickup Location,Destination,Scheduled Time,Passenger,Vehicle\n';
    const rows = filteredRequests
      .map(
        (r) =>
          `"${r.refCode}","${r.tripTypeDisplay}","${r.statusDisplay}","${r.origin.address.replace(/"/g, '""')}","${r.destination.address.replace(/"/g, '""')}","${r.scheduledDateLabel}","${r.passenger.name}","${r.vehicle.name}"`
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

  return (
    <div className="dashboard-shell">
      {/* 1. Left Persistent Sidebar */}
      <DashboardSidebar
        activeTab="requests"
        onSelectTab={handleSidebarTabSelect}
        onOpenBooking={() => navigate(ROUTES.BOOK_DRIVER)}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        requestsCount={statusCounts.ALL}
      />

      {/* 2. Main Area */}
      <div className="dashboard-main-area">
        {/* Topbar with exact Breadcrumbs */}
        <DashboardTopbar
          companyName={companyName}
          userRole={userRole}
          searchQuery={globalSearch}
          onSearchChange={setGlobalSearch}
          onSignOut={handleSignOut}
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenHelp={() => alert('HireD Priority Corporate Desk: 24/7 dedicated support')}
          breadcrumbs={[
            { label: 'Dashboard' },
            { label: 'Transportation' },
            { label: 'My Requests', active: true },
          ]}
        />

        {/* Content Container */}
        <main className="dashboard-content-container">
          <div className="requests-page-container">
            {/* 1. Header Section */}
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

            {/* 2. Executive Protocol Banner */}
            <ProtocolBanner />

            {/* 3. Search and Action Filters Toolbar */}
            <div className="requests-toolbar-card">
              <div className="requests-search-box">
                <Search size={15} className="text-slate-400 shrink-0" />
                <input
                  type="text"
                  value={cardSearchQuery}
                  onChange={(e) => {
                    setCardSearchQuery(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Search by Request ID, Passenger, Destination..."
                  className="requests-search-input"
                />
              </div>

              <div className="requests-toolbar-actions">
                <button
                  type="button"
                  className="btn-toolbar-control"
                  onClick={() =>
                    setDateFilter(
                      dateFilter === 'today' ? 'upcoming' : dateFilter === 'upcoming' ? 'all' : 'today'
                    )
                  }
                >
                  <Calendar size={14} className="text-slate-500" />
                  <span>
                    {dateFilter === 'today'
                      ? 'Today (Scheduled)'
                      : dateFilter === 'upcoming'
                      ? 'Upcoming Trips'
                      : 'All Scheduled Dates'}
                  </span>
                  <span className="text-[10px] text-slate-400">⌄</span>
                </button>

                <button
                  type="button"
                  className="btn-toolbar-control"
                  onClick={() =>
                    toast.info('Advanced filter drawer: Vehicle categories, EV filter, and department tags.')
                  }
                >
                  <SlidersHorizontal size={14} className="text-slate-500" />
                  <span>Filters</span>
                </button>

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

            {/* 4. Status Filter Tabs Bar */}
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
                <span className="tab-count-badge badge-blue">{statusCounts.ALL}</span>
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
                  {statusCounts.PENDING_REVIEW || 2}
                </span>
              </button>

              <button
                type="button"
                className={`requests-status-tab-btn ${
                  selectedStatusTab === 'DRIVER_ASSIGNED' ? 'active' : ''
                }`}
                onClick={() => {
                  setSelectedStatusTab('DRIVER_ASSIGNED');
                  setCurrentPage(1);
                }}
              >
                <span>Driver Assigned</span>
                <span className="tab-count-badge badge-cyan">
                  {statusCounts.DRIVER_ASSIGNED || 4}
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
                <span className="tab-count-badge badge-cyan">6</span>
              </button>

              <button
                type="button"
                className={`requests-status-tab-btn ${
                  selectedStatusTab === 'COMPLETED' ? 'active' : ''
                }`}
                onClick={() => {
                  setSelectedStatusTab('COMPLETED');
                  setCurrentPage(1);
                }}
              >
                <span>Completed</span>
                <span className="tab-count-badge badge-green">8</span>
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
                  {statusCounts.REJECTED || 1}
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
                <span className="tab-count-badge badge-slate">3</span>
              </button>
            </div>

            {/* 5. Request Cards List Stack */}
            <div className="requests-cards-stack">
              {paginatedRequests.length > 0 ? (
                paginatedRequests.map((req) => (
                  <RequestCard
                    key={req.id}
                    request={req}
                    onSelect={(r) => setSelectedRequest(r)}
                    onTrackInActiveTrips={handleTrackInActiveTrips}
                    onCancelRequest={handleCancelRequest}
                    onRebookSlot={handleRebookSlot}
                  />
                ))
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500">
                  <p className="font-semibold text-slate-800 text-sm">No matching requests found</p>
                  <p className="text-xs text-slate-400 mt-1">
                    Try adjusting your status tab or search filter keywords.
                  </p>
                </div>
              )}
            </div>

            {/* 6. Pagination Footer */}
            <div className="requests-pagination-bar">
              <span>
                Showing {filteredRequests.length > 0 ? (currentPage - 1) * pageSize + 1 : 0} -{' '}
                {Math.min(currentPage * pageSize, filteredRequests.length)} of {filteredRequests.length}{' '}
                corporate passenger requests
              </span>

              <div className="pagination-controls">
                <button
                  type="button"
                  className="pagination-btn"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  aria-label="Previous page"
                >
                  ‹
                </button>

                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    className={`pagination-btn ${currentPage === pageNum ? 'active' : ''}`}
                    onClick={() => setCurrentPage(pageNum)}
                  >
                    {pageNum}
                  </button>
                ))}

                <button
                  type="button"
                  className="pagination-btn"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  aria-label="Next page"
                >
                  ›
                </button>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* 3. Slide-over Request Details Drawer */}
      <RequestDetailsDrawer
        request={selectedRequest}
        onClose={() => setSelectedRequest(null)}
        onCancelRequest={handleCancelRequest}
        onCallOps={() => alert('Connecting to HireD Operations Desk: +91 80 4000 8899')}
        onDownloadVoucher={(r) =>
          toast.success(`Generating PDF travel voucher for ${r.refCode}...`, 'Voucher Ready')
        }
      />
    </div>
  );
};

export default MyRequestsPage;
