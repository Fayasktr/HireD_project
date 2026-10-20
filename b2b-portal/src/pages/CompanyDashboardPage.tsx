import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { getCompanyProfileApi } from '../services/authService';
import { ROUTES } from '../routes/paths';

// Modular Dashboard Components
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { WelcomeBanner } from '../components/dashboard/WelcomeBanner';
import { KpiSummaryCards } from '../components/dashboard/KpiSummaryCards';
import { ActiveJourneysSection } from '../components/dashboard/ActiveJourneysSection';
import { RequestsTable, type TransportRequest } from '../components/dashboard/RequestsTable';
import { DriverBookingCard } from '../components/dashboard/DriverBookingCard';
import { ScheduleCard } from '../components/dashboard/ScheduleCard';
import { OpsSupportCard } from '../components/dashboard/OpsSupportCard';
import { BillingSummaryCard } from '../components/dashboard/BillingSummaryCard';
import { LiveTrackingModal } from '../components/dashboard/LiveTrackingModal';
import { DriverCallModal } from '../components/dashboard/DriverCallModal';
import { RequestDetailsModal } from '../components/dashboard/RequestDetailsModal';
import { FleetManagementSection } from '../components/dashboard/FleetManagementSection';
import type { CompanyVehicle } from '../components/dashboard/fleetTypes';
import {
  getCompanyVehiclesApi,
  deleteCompanyVehicleApi,
  mapBackendVehicleToCompanyVehicle,
} from '../services/vehicleService';

// Dedicated Dashboard Styles
import '../components/dashboard/dashboard.css';

export const CompanyDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const user = useAuthStore((state) => state.user);
  const company = useAuthStore((state) => state.company);
  const accessToken = useAuthStore((state) => state.accessToken);
  const logout = useAuthStore((state) => state.logout);
  const queryClient = useQueryClient();

  // Profile Query for live company metadata
  const profileQuery = useQuery({
    queryKey: ['companyProfile', accessToken],
    queryFn: () => getCompanyProfileApi(accessToken!),
    enabled: Boolean(accessToken),
    retry: 1,
  });

  const activeCompany = profileQuery.data?.data || company;
  const companyName = activeCompany?.companyName || user?.companyName || user?.name || '';
  const userRole = user?.role || 'Transport Admin';

  // Live Company Vehicles Query from GET /api/v1/company/vehicles (for Sidebar & Fleet Stats)
  const vehiclesQuery = useQuery({
    queryKey: ['companyVehicles', 'all', accessToken],
    queryFn: async () => {
      if (!accessToken) return [];
      const response = await getCompanyVehiclesApi({ limit: 100 }, accessToken);
      const list = Array.isArray(response?.data?.vehicles)
        ? response.data.vehicles
        : Array.isArray(response?.data)
        ? (response.data as any)
        : [];
      return list.map(mapBackendVehicleToCompanyVehicle);
    },
    enabled: Boolean(accessToken),
    retry: 1,
    staleTime: 30 * 1000,
  });

  const vehicles = vehiclesQuery.data ?? [];

  // Clean up any legacy fallback data from localStorage
  React.useEffect(() => {
    try {
      localStorage.removeItem('hired_b2b_fleet');
    } catch {}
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
  const [selectedRequest, setSelectedRequest] = useState<TransportRequest | null>(null);
  const [helpNoticeModal, setHelpNoticeModal] = useState<boolean>(false);

  const handleAddVehicle = (newVehicle: CompanyVehicle) => {
    queryClient.setQueryData<CompanyVehicle[]>(['companyVehicles', accessToken], (old = []) => [
      newVehicle,
      ...old,
    ]);
    queryClient.invalidateQueries({ queryKey: ['companyVehicles'] });
  };

  const handleEditVehicle = (updatedVehicle: CompanyVehicle) => {
    queryClient.setQueryData<CompanyVehicle[]>(['companyVehicles', accessToken], (old = []) =>
      old.map((v) => (v.id === updatedVehicle.id ? updatedVehicle : v))
    );
    queryClient.invalidateQueries({ queryKey: ['companyVehicles'] });
  };

  const handleDeleteVehicle = async (vehicleId: string) => {
    // Snapshot previous cache state for rollback
    const previousVehicles = queryClient.getQueryData<CompanyVehicle[]>(['companyVehicles', accessToken]);

    // Optimistically update React Query cache
    queryClient.setQueryData<CompanyVehicle[]>(['companyVehicles', accessToken], (old = []) =>
      old.filter((v) => v.id !== vehicleId)
    );

    try {
      if (accessToken) {
        await deleteCompanyVehicleApi(vehicleId, accessToken);
      }
    } catch (err) {
      // Revert cache on error
      if (previousVehicles) {
        queryClient.setQueryData(['companyVehicles', accessToken], previousVehicles);
      }
      throw err;
    } finally {
      queryClient.invalidateQueries({ queryKey: ['companyVehicles'] });
    }
  };

  const handleSignOut = () => {
    logout();
    navigate(ROUTES.LOGIN);
  };

  const handleSelectTab = (tabId: string) => {
    if (tabId === 'fleet') {
      navigate(ROUTES.VEHICLES);
    } else if (tabId === 'dashboard') {
      navigate(ROUTES.DASHBOARD);
    } else if (tabId === 'book-driver') {
      navigate(ROUTES.BOOK_DRIVER);
    } else {
      // If navigating to other tabs (like requests), ensure we switch back to dashboard
      if (isFleetRoute) {
        navigate(ROUTES.DASHBOARD);
      }
      if (tabId === 'requests') {
        setTimeout(() => {
          const el = document.getElementById('requests-section');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 100);
      } else if (tabId === 'active-trips') {
        setTimeout(() => {
          const el = document.getElementById('active-journeys-section');
          if (el) el.scrollIntoView({ behavior: 'smooth' });
        }, 100);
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
        fleetCount={vehicles.length}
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
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenHelp={() => setHelpNoticeModal(true)}
        />

        {/* Dashboard Body Content */}
        <main className="dashboard-content-container">
          {activeTab === 'fleet' ? (
            <FleetManagementSection
              vehicles={vehicles}
              isLoading={vehiclesQuery.isLoading}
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

              {/* Main 2-Column Content Layout (Left: Live Journeys + Requests, Right: Booking + Schedule + Ops + Billing) */}
              <div className="dashboard-columns-grid">
                {/* Left Column (Main Operational Feed) */}
                <div className="dashboard-column-stack dashboard-column-stack--primary">
                  {/* Live Active Journeys */}
                  <ActiveJourneysSection
                    onOpenLiveTracking={(tripId) => setActiveTrackingTripId(tripId)}
                    onCallDriver={(name, phone) => setCallDriverData({ name, phone })}
                  />

                  {/* Recent Transportation Requests */}
                  <RequestsTable
                    searchQuery={searchQuery}
                    onViewDetails={(req) => setSelectedRequest(req)}
                    onViewAllRequests={() => {
                      const el = document.getElementById('requests-section');
                      if (el) el.scrollIntoView({ behavior: 'smooth' });
                    }}
                  />
                </div>

                {/* Right Column (Dispatch & Management Utilities) */}
                <div className="dashboard-column-stack dashboard-column-stack--secondary">
                  {/* Book a Driver Panel */}
                  <DriverBookingCard />

                  {/* Today's Schedule */}
                  <ScheduleCard />

                  {/* Dedicated Ops Support Desk 24/7 */}
                  <OpsSupportCard />

                  {/* Billing & Statements */}
                  <BillingSummaryCard />
                </div>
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

      <RequestDetailsModal
        request={selectedRequest}
        onClose={() => setSelectedRequest(null)}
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
              className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-xl transition"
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
