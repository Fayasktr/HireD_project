import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { resolveCompanyName } from '../utils/companyName';
import { useLogout } from '../hooks/useLogout';
import { ROUTES } from '../routes/paths';
import { deleteCompanyVehicleApi } from '../services/vehicleService';
import { QUERY_KEYS } from '../config/queryKeys';
import { DASHBOARD_COUNTS_QUERY_KEY } from '../hooks/useDashboardCounts';

// Layout shell
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';

// Fleet domain component (SRP — manages its own vehicle list, search, modals)
import { FleetManagementSection } from '../components/dashboard/FleetManagementSection';
import type { CompanyVehicle } from '../components/dashboard/fleetTypes';

// Styles
import '../components/dashboard/dashboard.css';

/**
 * FleetVehiclesPage
 *
 * Standalone page for the /vehicles route.
 * Follows Dependency Inversion Principle — the page owns only the shell
 * and vehicle lifecycle handlers; all fleet UI logic lives in FleetManagementSection.
 */
export const FleetVehiclesPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const user = useAuthStore((state) => state.user);
  const company = useAuthStore((state) => state.company);
  const accessToken = useAuthStore((state) => state.accessToken);
  const { logout: handleSignOut, isLoggingOut } = useLogout();

  const companyName = resolveCompanyName(company?.companyName || user?.companyName);
  const userRole = user?.role || 'Operations Lead';

  // Mobile sidebar toggle
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Shell navigation handler — maps sidebar tab IDs to routes
  const handleSidebarTabSelect = (tab: string) => {
    switch (tab) {
      case 'dashboard':
        navigate(ROUTES.DASHBOARD);
        break;
      case 'requests':
        navigate(ROUTES.MY_REQUESTS);
        break;
      case 'book-driver':
        navigate(ROUTES.BOOK_DRIVER);
        break;
      case 'fleet':
      case 'vehicles':
        // Already here
        break;
      case 'active-trips':
        navigate(ROUTES.ACTIVE_TRIPS);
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
    }
  };

  // ── Vehicle Lifecycle Handlers ─────────────────────────────────────────────
  // These live here (not in FleetManagementSection) per SRP: the page
  // coordinates server-state invalidation; the section handles UI/modals.

  const handleAddVehicle = (vehicle: CompanyVehicle) => {
    queryClient.setQueriesData<CompanyVehicle[]>(
      { queryKey: ['companyVehicles'] },
      (oldData) => {
        if (!oldData || !Array.isArray(oldData)) return [vehicle];
        if (oldData.some((v) => v.id === vehicle.id)) return oldData;
        return [vehicle, ...oldData];
      }
    );
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.all });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.searchRoot });
    queryClient.invalidateQueries({ queryKey: DASHBOARD_COUNTS_QUERY_KEY });
  };

  const handleEditVehicle = (vehicle: CompanyVehicle) => {
    queryClient.setQueriesData<CompanyVehicle[]>(
      { queryKey: ['companyVehicles'] },
      (oldData) => {
        if (!oldData || !Array.isArray(oldData)) return oldData;
        return oldData.map((v) => (v.id === vehicle.id ? vehicle : v));
      }
    );
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.all });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.searchRoot });
    queryClient.invalidateQueries({ queryKey: DASHBOARD_COUNTS_QUERY_KEY });
  };

  const handleDeleteVehicle = async (vehicleId: string) => {
    await deleteCompanyVehicleApi(vehicleId, accessToken ?? undefined);
    queryClient.setQueriesData<CompanyVehicle[]>(
      { queryKey: ['companyVehicles'] },
      (oldData) => {
        if (!oldData || !Array.isArray(oldData)) return oldData;
        return oldData.filter((v) => v.id !== vehicleId);
      }
    );
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.all });
    queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.searchRoot });
    queryClient.invalidateQueries({ queryKey: DASHBOARD_COUNTS_QUERY_KEY });
  };

  return (
    <div className="dashboard-shell">
      {/* ── Left Sidebar ────────────────────────────────────────────────── */}
      <DashboardSidebar
        activeTab="fleet"
        onSelectTab={handleSidebarTabSelect}
        onOpenBooking={() => navigate(ROUTES.BOOK_DRIVER)}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* ── Main Area ───────────────────────────────────────────────────── */}
      <div className="dashboard-main-area">
        <DashboardTopbar
          companyName={companyName}
          userRole={userRole}
          onSignOut={handleSignOut}
          isSigningOut={isLoggingOut}
          onToggleMobileMenu={() => setMobileMenuOpen((o) => !o)}
          onOpenHelp={() =>
            alert('HireD Fleet Operations Desk: 24/7 dedicated chauffeur dispatch support')
          }
        />

        <main className="dashboard-content-container">
          {/* Fleet Management Section owns its own search, filters, modals & pagination */}
          <FleetManagementSection
            onAddVehicle={handleAddVehicle}
            onEditVehicle={handleEditVehicle}
            onDeleteVehicle={handleDeleteVehicle}
          />
        </main>
      </div>
    </div>
  );
};

export default FleetVehiclesPage;
