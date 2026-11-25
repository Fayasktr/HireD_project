import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { defaultStorageProvider } from '../services/storage/storageProvider';
import { useCompanyProfile } from '../hooks/useCompanyProfile';
import { useVehicleMutations } from '../hooks/useVehicles';
import { useDashboardOverview } from '../hooks/useDashboardOverview';
import { useLogout } from '../hooks/useLogout';
import { ROUTES } from '../routes/paths';
import { QUERY_KEYS } from '../config/queryKeys';
import { DASHBOARD_COUNTS_QUERY_KEY } from '../hooks/useDashboardCounts';

// Modular Dashboard Components
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { WelcomeBanner } from '../components/dashboard/WelcomeBanner';
import { CreditLimitCard } from '../components/dashboard/CreditLimitCard';
import { SpendingTrendGraph } from '../components/dashboard/SpendingTrendGraph';
import { ActiveJourneysSection } from '../components/dashboard/ActiveJourneysSection';
import { RequestsTable } from '../components/dashboard/RequestsTable';
import { ScheduleCard } from '../components/dashboard/ScheduleCard';
import { DriverCallModal } from '../components/dashboard/DriverCallModal';

// Lazily load heavy map-dependent modal to prevent Leaflet/Google Maps from blocking initial dashboard refresh
const LiveTrackingModal = React.lazy(() =>
  import('../components/dashboard/LiveTrackingModal').then((m) => ({ default: m.LiveTrackingModal }))
);
import { RequestDetailsDrawer } from '../components/my-requests/RequestDetailsDrawer';
import type { TransportationRequestItem } from '../components/my-requests/myRequestsTypes';
import {
  mapTransportRequestToItem,
  mapActiveJourneyToItem,
  mapScheduledDepartureToItem,
} from '../utils/dashboardTripMappers';
import { toast } from '../store/useToastStore';
import { FleetManagementSection } from '../components/dashboard/FleetManagementSection';
import type { CompanyVehicle } from '../types/vehicle';

// Dedicated Dashboard Styles
import '../components/dashboard/dashboard.css';
import '../components/my-requests/myRequests.css';

export const CompanyDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { logout: handleSignOut, isLoggingOut } = useLogout();
  const { companyName, userRole } = useCompanyProfile();
  const { deleteVehicleMutation } = useVehicleMutations();

  // Clean up any legacy fallback data from storage provider
  React.useEffect(() => {
    try {
      defaultStorageProvider.removeItem('hired_b2b_fleet');
    } catch { }
  }, []);

  // Real-time authoritative dashboard overview (Today's departures, live journeys, recent requests)
  const {
    data: overview,
    isLoading: isOverviewLoading,
    isError: isOverviewError,
    error: overviewError,
    refetch: refetchOverview,
  } = useDashboardOverview();

  const scheduledDepartures = overview?.scheduledDepartures?.items ?? [];
  const activeJourneys = overview?.activeJourneys?.items ?? [];
  const recentTransportRequests = overview?.recentTransportRequests?.items ?? [];

  // Interactive UI State (Route-driven tab synchronization)
  const isFleetRoute =
    location.pathname.startsWith(ROUTES.VEHICLES) ||
    location.pathname.startsWith('/vehicle') ||
    location.pathname.startsWith('/fleet') ||
    location.pathname.startsWith('/dashboard/fleet');
  const activeTab = isFleetRoute ? 'fleet' : 'dashboard';

  const [searchQuery, setSearchQuery] = useState<string>('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [activeTrackingTripId, setActiveTrackingTripId] = useState<string | null>(null);
  const [callDriverData, setCallDriverData] = useState<{ name: string; phone: string } | null>(null);
  const [activeDrawerRequest, setActiveDrawerRequest] = useState<TransportationRequestItem | null>(null);
  const [activeDrawerRequestId, setActiveDrawerRequestId] = useState<string | null>(null);
  const [helpNoticeModal, setHelpNoticeModal] = useState<boolean>(false);

  // Active tracking journey object for live modal
  const activeTrackingJourney =
    activeJourneys.find((j) => j.id === activeTrackingTripId) || null;

  const handleAddVehicle = (vehicle?: CompanyVehicle) => {
    if (vehicle) {
      queryClient.setQueriesData<CompanyVehicle[]>(
        { queryKey: ['companyVehicles'] },
        (oldData) => {
          if (!oldData || !Array.isArray(oldData)) return [vehicle];
          if (oldData.some((v) => v.id === vehicle.id)) return oldData;
          return [vehicle, ...oldData];
        }
      );
    }
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.all });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.searchRoot });
    queryClient.invalidateQueries({ queryKey: DASHBOARD_COUNTS_QUERY_KEY });
  };

  const handleEditVehicle = (vehicle?: CompanyVehicle) => {
    if (vehicle) {
      queryClient.setQueriesData<CompanyVehicle[]>(
        { queryKey: ['companyVehicles'] },
        (oldData) => {
          if (!oldData || !Array.isArray(oldData)) return oldData;
          return oldData.map((v) => (v.id === vehicle.id ? vehicle : v));
        }
      );
    }
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.all });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.searchRoot });
    queryClient.invalidateQueries({ queryKey: DASHBOARD_COUNTS_QUERY_KEY });
  };

  const handleDeleteVehicle = (vehicleId: string) => {
    deleteVehicleMutation.mutate(vehicleId);
  };

  const handleSelectTab = (tabId: string) => {
    if (tabId === 'fleet' || tabId === 'vehicles') {
      navigate(ROUTES.VEHICLES);
    } else if (tabId === 'dashboard') {
      navigate(ROUTES.DASHBOARD);
    } else if (tabId === 'book-driver') {
      navigate(ROUTES.BOOK_DRIVER);
    } else if (tabId === 'requests') {
      navigate(ROUTES.MY_REQUESTS);
    } else if (tabId === 'active-trips') {
      navigate(ROUTES.ACTIVE_TRIPS);
    } else if (tabId === 'history' || tabId === 'trip-history') {
      navigate(ROUTES.TRIP_HISTORY);
    } else if (tabId === 'invoices') {
      navigate(ROUTES.INVOICES);
    } else if (tabId === 'rate-card') {
      navigate(ROUTES.RATE_CARD);
    } else {
      if (isFleetRoute) {
        navigate(ROUTES.DASHBOARD);
      }
    }
  };

  const openBookDriverPage = () => {
    navigate(ROUTES.BOOK_DRIVER);
  };

  return (
    <div className="dashboard-shell">
      {/* 1. Left Persistent Sidebar */}
      <DashboardSidebar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenBooking={openBookDriverPage}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* 2. Main Scrollable Content Area */}
      <div className="dashboard-main-area">
        {/* Top Navigation Bar */}
        <DashboardTopbar
          companyName={companyName}
          userRole={userRole}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSignOut={handleSignOut}
          isSigningOut={isLoggingOut}
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenHelp={() => setHelpNoticeModal(true)}
        />

        {/* Dashboard Body Content */}
        <main className="dashboard-content-container">
          {activeTab === 'fleet' ? (
            <FleetManagementSection
              onAddVehicle={handleAddVehicle}
              onEditVehicle={handleEditVehicle}
              onDeleteVehicle={handleDeleteVehicle}
            />
          ) : (
            <>
              {/* Welcome Banner */}
              <WelcomeBanner
                companyName={companyName}
                onBookDriverClick={openBookDriverPage}
              />

              {/* Revolving Credit Limit Overview */}
              <CreditLimitCard compact />

              {/* Corporate Spending & Scheduled Trips Analytics Graph with integrated KPI stats cards */}
              <SpendingTrendGraph />

              {/* Main Operational Feed: 1. Today's Schedule, 2. Live Active Journeys, 3. Transportation Requests */}
              <div className="flex flex-col gap-6">
                {/* 1. Today's Schedule */}
                <ScheduleCard
                  departures={scheduledDepartures}
                  isLoading={isOverviewLoading}
                  error={isOverviewError ? overviewError?.message || 'Failed to load scheduled departures.' : null}
                  onRetry={() => refetchOverview()}
                  onCallDriver={(name, phone) => setCallDriverData({ name, phone })}
                  onViewDetails={(dep) => {
                    setActiveDrawerRequestId(dep.id || dep.orderCode);
                    setActiveDrawerRequest(mapScheduledDepartureToItem(dep));
                  }}
                />

                {/* 2. Live Active Journeys */}
                <ActiveJourneysSection
                  journeys={activeJourneys}
                  isLoading={isOverviewLoading}
                  error={isOverviewError ? overviewError?.message || 'Failed to load active journeys.' : null}
                  onRetry={() => refetchOverview()}
                  onOpenLiveTracking={(tripId) => setActiveTrackingTripId(tripId)}
                  onCallDriver={(name, phone) => setCallDriverData({ name, phone })}
                  onViewDetails={(journey) => {
                    setActiveDrawerRequestId(journey.id);
                    setActiveDrawerRequest(mapActiveJourneyToItem(journey));
                  }}
                />

                {/* 3. Recent Transportation Requests */}
                <RequestsTable
                  requests={recentTransportRequests}
                  isLoading={isOverviewLoading}
                  error={isOverviewError ? overviewError?.message || 'Failed to load transport requests.' : null}
                  onRetry={() => refetchOverview()}
                  searchQuery={searchQuery}
                  onCallDriver={(name, phone) => setCallDriverData({ name, phone })}
                  onViewDetails={(req) => {
                    setActiveDrawerRequestId(req.id || req.code.replace(/^#/, ''));
                    setActiveDrawerRequest(mapTransportRequestToItem(req));
                  }}
                  onViewAllRequests={() => {
                    navigate(ROUTES.MY_REQUESTS);
                  }}
                />
              </div>
            </>
          )}
        </main>
      </div>

      {/* Modals & Overlays */}
      <React.Suspense fallback={null}>
        {activeTrackingTripId && (
          <LiveTrackingModal
            tripId={activeTrackingTripId}
            journey={activeTrackingJourney}
            onClose={() => setActiveTrackingTripId(null)}
            onCallDriver={(name, phone) => {
              setActiveTrackingTripId(null);
              setCallDriverData({ name, phone });
            }}
          />
        )}
      </React.Suspense>

      <DriverCallModal
        driverData={callDriverData}
        onClose={() => setCallDriverData(null)}
      />

      {/* Shared Trip Details Drawer with Lifecycle Timeline (Reusing My Requests Drawer) */}
      <RequestDetailsDrawer
        requestId={activeDrawerRequestId}
        request={activeDrawerRequest}
        onClose={() => {
          setActiveDrawerRequestId(null);
          setActiveDrawerRequest(null);
        }}
        onEditRequest={() => {
          setActiveDrawerRequestId(null);
          setActiveDrawerRequest(null);
          navigate(ROUTES.MY_REQUESTS);
        }}
        onCancelRequest={() => {
          setActiveDrawerRequestId(null);
          setActiveDrawerRequest(null);
          navigate(ROUTES.MY_REQUESTS);
        }}
        onCallOps={() => toast.info('Connecting to HireD Operations Desk: +91 80 4000 8899', 'Operations Desk')}
        onDownloadVoucher={(r) =>
          toast.success(`Generating PDF travel voucher for ${r.refCode}...`, 'Voucher Ready')
        }
      />

      {/* Operations Help & SLA Modal */}
      {helpNoticeModal && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-in fade-in"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 text-left">
            <h3 className="text-base font-bold text-slate-900 mb-1">
              HireD B2B Operations SLA &amp; Support Guide
            </h3>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Your company account is backed by Tier-1 Corporate SLA guarantees:
            </p>
            <ul className="space-y-2 text-xs text-slate-700 mb-4">
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold">&bull;</span>
                <span><strong>Instant Dispatch:</strong> Confirmed chauffeur matching within 15 minutes.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold">&bull;</span>
                <span><strong>Zero-Surge Guarantee:</strong> Predetermined corporate tariff across airport transfers and daily drops.</span>
              </li>
              <li className="flex items-start gap-2">
                <span className="text-emerald-600 font-bold">&bull;</span>
                <span><strong>24/7 Dedicated Ops Desk:</strong> Telephone and WhatsApp hotline for flight delays and executive route changes.</span>
              </li>
            </ul>

            <button
              type="button"
              onClick={() => setHelpNoticeModal(false)}
              className="w-full py-2 bg-[#6F2794] hover:bg-[#5B1F7A] text-white font-semibold text-xs rounded-xl transition cursor-pointer"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanyDashboardPage;
