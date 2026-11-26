/**
 * TripHistoryPage — SRP: Page-level view container for Trip History & Audit Archive.
 * Integrates enterprise layout shell: DashboardSidebar (active: history) and DashboardTopbar.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { resolveCompanyName } from '../utils/companyName';
import { useLogout } from '../hooks/useLogout';
import { ROUTES } from '../routes/paths';

// Layout shell components
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { TripHistoryView } from '../components/trip-history/TripHistoryView';

// Core stylesheets
import '../components/dashboard/dashboard.css';

export const TripHistoryPage: React.FC = () => {
  const navigate = useNavigate();
  const { user, company } = useAuthStore();
  const { logout: handleSignOut, isLoggingOut } = useLogout();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [helpNoticeModal, setHelpNoticeModal] = useState(false);

  const companyName = resolveCompanyName(company?.companyName || user?.companyName);
  const userRole = user?.role || 'Transport Admin';

  const handleSelectTab = (tabId: string) => {
    if (tabId === 'fleet' || tabId === 'vehicles') {
      navigate(ROUTES.VEHICLES);
    } else if (tabId === 'dashboard') {
      navigate(ROUTES.DASHBOARD);
    } else if (tabId === 'book-driver') {
      navigate(ROUTES.BOOK_DRIVER);
    } else if (tabId === 'history' || tabId === 'trip-history') {
      // already here
    } else if (tabId === 'requests') {
      navigate(ROUTES.MY_REQUESTS);
    } else if (tabId === 'active-trips') {
      navigate(ROUTES.ACTIVE_TRIPS);
    } else if (tabId === 'invoices') {
      navigate(ROUTES.INVOICES);
    } else if (tabId === 'rate-card') {
      navigate(ROUTES.RATE_CARD);
    } else {
      navigate(ROUTES.DASHBOARD);
    }
  };

  return (
    <div className="dashboard-shell">
      {/* 1. Left Persistent Sidebar */}
      <DashboardSidebar
        activeTab="history"
        onSelectTab={handleSelectTab}
        onOpenBooking={() => navigate(ROUTES.BOOK_DRIVER)}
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

        {/* Trip History View */}
        <main className="dashboard-content-container" style={{ padding: 0 }}>
          <TripHistoryView />
        </main>
      </div>

      {/* Help Desk Modal Notice */}
      {helpNoticeModal && (
        <div
          className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs z-50 flex items-center justify-center p-4"
          onClick={() => setHelpNoticeModal(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 max-w-md w-full shadow-2xl border border-slate-100"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900 mb-2">
              Enterprise 24/7 Support Desk
            </h3>
            <p className="text-sm text-slate-600 mb-4">
              Need assistance with trip reconciliation, billing disputes, or corporate invoice audits?
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 space-y-1 mb-5">
              <div><strong>Toll-free Hotline:</strong> +91 80 4000 8899</div>
              <div><strong>Email:</strong> billing-support@hired.in</div>
              <div><strong>Audit Support:</strong> Mon - Sun, 24/7 Available</div>
            </div>
            <button
              type="button"
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl text-sm transition"
              onClick={() => setHelpNoticeModal(false)}
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TripHistoryPage;
