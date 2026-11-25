/**
 * InvoicesPage — SRP: Enterprise layout container for Invoices & Settlement Statements.
 */
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/useAuthStore';
import { ROUTES } from '../routes/paths';

// Shell Layout
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { InvoicesView } from '../components/invoices/InvoicesView';

// Core Styles
import '../components/dashboard/dashboard.css';

export const InvoicesPage: React.FC = () => {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const company = useAuthStore((state) => state.company);
  const logout = useAuthStore((state) => state.logout);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [helpNoticeModal, setHelpNoticeModal] = useState(false);

  const companyName = company?.companyName || user?.companyName || user?.name || 'ABC Technologies';
  const userRole = user?.role || 'Transport Admin';

  const handleSignOut = () => {
    logout();
    navigate(ROUTES.LOGIN);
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
      // already on invoices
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
        activeTab="invoices"
        onSelectTab={handleSelectTab}
        onOpenBooking={() => navigate(ROUTES.BOOK_DRIVER)}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* 2. Main Content Area */}
      <div className="dashboard-main-area">
        {/* Topbar */}
        <DashboardTopbar
          companyName={companyName}
          userRole={userRole}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSignOut={handleSignOut}
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenHelp={() => setHelpNoticeModal(true)}
        />

        {/* Invoices View */}
        <main className="dashboard-content-container" style={{ padding: 0 }}>
          <InvoicesView />
        </main>
      </div>

      {/* Help Modal */}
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
              Billing &amp; Settlement Support
            </h3>
            <p className="text-sm text-slate-600 mb-4">
              For billing inquiries, GST credit notes, TDS certificates, and payment remittance support:
            </p>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-xs text-slate-700 space-y-1 mb-5">
              <div><strong>Finance Desk:</strong> billing-finance@hiredmobility.com</div>
              <div><strong>Hotline:</strong> +91 80 4000 8899 (Ext. 4 - Corporate Billing)</div>
              <div><strong>Turnaround:</strong> Within 4 business hours</div>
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

export default InvoicesPage;
