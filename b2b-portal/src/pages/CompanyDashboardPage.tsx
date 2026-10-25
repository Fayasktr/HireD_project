import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { getCompanyProfileApi } from '../services/authService';
import { defaultStorageProvider } from '../services/storage/storageProvider';
import { tokenStorage } from '../services/tokenStorage';
import { resolveCompanyName } from '../utils/companyName';
import { useLogout } from '../hooks/useLogout';
import { ROUTES } from '../routes/paths';

// Modular Dashboard Components
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { WelcomeBanner } from '../components/dashboard/WelcomeBanner';
import { KpiSummaryCards } from '../components/dashboard/KpiSummaryCards';
import { ActiveJourneysSection } from '../components/dashboard/ActiveJourneysSection';
import { RequestsTable } from '../components/dashboard/RequestsTable';
import { ScheduleCard } from '../components/dashboard/ScheduleCard';
import { LiveTrackingModal } from '../components/dashboard/LiveTrackingModal';
import { DriverCallModal } from '../components/dashboard/DriverCallModal';
import { RequestDetailsDrawer } from '../components/my-requests/RequestDetailsDrawer';
import type { TransportationRequestItem } from '../components/my-requests/myRequestsTypes';
import {
  mapTransportRequestToItem,
  mapActiveJourneyToItem,
  mapScheduledDepartureToItem,
} from '../utils/dashboardTripMappers';
import { toast } from '../store/useToastStore';
import { FleetManagementSection } from '../components/dashboard/FleetManagementSection';
import {
  deleteCompanyVehicleApi,
} from '../services/vehicleService';
import { QUERY_KEYS } from '../config/queryKeys';

// Dedicated Dashboard Styles
import '../components/dashboard/dashboard.css';
import '../components/my-requests/myRequests.css';

export const CompanyDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const company = useAuthStore((state) => state.company);
  const accessToken = useAuthStore((state) => state.accessToken);
  const { logout: handleSignOut, isLoggingOut } = useLogout();
  const queryClient = useQueryClient();

  // Profile Query for live company metadata
  const profileQuery = useQuery({
    queryKey: QUERY_KEYS.profile.byToken(accessToken),
    queryFn: () => getCompanyProfileApi(accessToken!),
    enabled: Boolean(accessToken),
    retry: false,
    staleTime: 60 * 1000,
    refetchOnWindowFocus: true,
  });

  const rawProfile = profileQuery.data?.data as any;
  const liveCompanyName =
    rawProfile?.company?.companyName ||
    rawProfile?.companyName;

  const companyName = React.useMemo(() => {
    return resolveCompanyName(
      liveCompanyName ||
      company?.companyName ||
      user?.companyName
    );
  }, [liveCompanyName, company?.companyName, user?.companyName]);

  const userRole = user?.role || 'Transport Admin';

  // Automatically sync resolved real company name to authStore and storage
  React.useEffect(() => {
    if (liveCompanyName && typeof liveCompanyName === 'string' && liveCompanyName.trim()) {
      const resolved = resolveCompanyName(liveCompanyName);
      if (user?.companyName !== resolved || company?.companyName !== resolved) {
        const updatedUser = {
          ...(user || { email: '', role: userRole }),
          name: resolved,
          companyName: resolved,
        };
        tokenStorage.setUserProfile(updatedUser);
        tokenStorage.setCompanyDetails({
          id: rawProfile?.company?.id || company?.id || '',
          companyName: resolved,
          contactEmail: rawProfile?.company?.contactEmail || company?.contactEmail || user?.email || '',
          isActive: true,
        });
        useAuthStore.setState((prev) => ({
          ...prev,
          user: updatedUser,
          company: {
            id: rawProfile?.company?.id || company?.id || '',
            companyName: resolved,
            contactEmail: rawProfile?.company?.contactEmail || company?.contactEmail || user?.email || '',
            isActive: true,
          },
        }));
      }
    }
  }, [liveCompanyName, user, company, rawProfile, userRole]);

  // Clean up any legacy fallback data from storage provider
  React.useEffect(() => {
    try {
      defaultStorageProvider.removeItem('hired_b2b_fleet');
    } catch { }
  }, []);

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

  const handleAddVehicle = () => {
    // Cache invalidation and refetch is already handled by AddVehicleModal
  };

  const handleEditVehicle = () => {
    // Cache invalidation and refetch is already handled by AddVehicleModal
  };

  const handleDeleteVehicle = async (vehicleId: string) => {
    try {
      if (accessToken) {
        await deleteCompanyVehicleApi(vehicleId, accessToken);
      }
    } finally {
      await queryClient.invalidateQueries({
        queryKey: QUERY_KEYS.vehicles.searchRoot,
        exact: false,
        refetchType: 'active',
      });
    }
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

              {/* 4 KPI Summary Cards */}
              <KpiSummaryCards />

              {/* Main Operational Feed: 1. Today's Schedule, 2. Live Active Journeys, 3. Transportation Requests */}
              <div className="flex flex-col gap-6">
                {/* 1. Today's Schedule */}
                <ScheduleCard
                  onCallDriver={(name, phone) => setCallDriverData({ name, phone })}
                  onViewDetails={(dep) => {
                    setActiveDrawerRequestId(dep.orderCode);
                    setActiveDrawerRequest(mapScheduledDepartureToItem(dep));
                  }}
                />

                {/* 2. Live Active Journeys */}
                <ActiveJourneysSection
                  onOpenLiveTracking={(tripId) => setActiveTrackingTripId(tripId)}
                  onCallDriver={(name, phone) => setCallDriverData({ name, phone })}
                  onViewDetails={(journey) => {
                    setActiveDrawerRequestId(journey.id);
                    setActiveDrawerRequest(mapActiveJourneyToItem(journey));
                  }}
                />

                {/* 3. Recent Transportation Requests of Today */}
                <RequestsTable
                  searchQuery={searchQuery}
                  onViewDetails={(req) => {
                    setActiveDrawerRequestId(req.code.replace(/^#/, ''));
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
      <LiveTrackingModal
        tripId={activeTrackingTripId}
        onClose={() => setActiveTrackingTripId(null)}
        onCallDriver={(name, phone) => {
          setActiveTrackingTripId(null);
          setCallDriverData({ name, phone });
        }}
      />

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
