import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CarFront,
  CirclePlus,
  FileText,
  Navigation,
  RotateCcw,
  Receipt,
  BadgePercent,
  Building2,
  LogOut,
  X,
} from 'lucide-react';
import { HeaderLogo } from '../HeaderLogo';
import { ROUTES } from '../../routes/paths';
import { useDashboardCounts } from '../../hooks/useDashboardCounts';
import { useLogout } from '../../hooks/useLogout';
import { SignOutConfirmationModal } from './SignOutConfirmationModal';

export interface DashboardSidebarProps {
  activeTab: string;
  onSelectTab?: (tab: string) => void;
  onOpenBooking?: () => void;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export const DashboardSidebar: React.FC<DashboardSidebarProps> = ({
  activeTab,
  onSelectTab,
  onOpenBooking,
  isOpenMobile,
  onCloseMobile,
}) => {
  const navigate = useNavigate();
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const { logout: handleSignOut, isLoggingOut } = useLogout();

  /** Single, shared, cache-once API call for sidebar badge counts */
  const { data: counts } = useDashboardCounts();

  const handleNavClick = (tabId: string) => {
    if (tabId === 'book-driver') {
      if (onOpenBooking) {
        onOpenBooking();
      } else if (onSelectTab) {
        onSelectTab('book-driver');
      } else {
        navigate(ROUTES.BOOK_DRIVER);
      }
    } else if (onSelectTab) {
      onSelectTab(tabId);
    } else {
      switch (tabId) {
        case 'dashboard':
          navigate(ROUTES.DASHBOARD);
          break;
        case 'fleet':
        case 'vehicles':
          navigate(ROUTES.VEHICLES);
          break;
        case 'requests':
          navigate(ROUTES.MY_REQUESTS);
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
        case 'profile':
        case 'company-profile':
          navigate(ROUTES.PROFILE);
          break;
        default:
          navigate(ROUTES.DASHBOARD);
          break;
      }
    }

    if (onCloseMobile) {
      onCloseMobile();
    }
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpenMobile && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden"
          onClick={onCloseMobile}
          aria-hidden="true"
        />
      )}

      <aside className={`dashboard-sidebar ${isOpenMobile ? 'mobile-open' : ''}`}>
        {/* Brand Row with HireD logo */}
        <div className="sidebar-brand-row">
          <button
            type="button"
            className="flex items-center cursor-pointer border-none bg-transparent p-0 text-left"
            onClick={() => handleNavClick('dashboard')}
            title="Go to Dashboard"
            aria-label="Go to Dashboard"
          >
            <HeaderLogo />
          </button>
          {isOpenMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              className="p-1 rounded-lg text-slate-400 hover:text-slate-600 lg:hidden"
              aria-label="Close menu"
            >
              <X size={18} />
            </button>
          )}
        </div>

        {/* Navigation Group Items */}
        <nav className="sidebar-nav-scroll" aria-label="Portal Navigation">
          <div className="sidebar-group-title">Overview</div>
          <button
            type="button"
            className={`sidebar-nav-item ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => handleNavClick('dashboard')}
          >
            <div className="sidebar-nav-left">
              <LayoutDashboard size={17} />
              <span>Dashboard</span>
            </div>
          </button>

          <div className="sidebar-group-title">Transportation</div>
          <button
            type="button"
            className={`sidebar-nav-item ${activeTab === 'book-driver' ? 'active' : ''}`}
            onClick={() => handleNavClick('book-driver')}
          >
            <div className="sidebar-nav-left">
              <CirclePlus size={17} />
              <span>Request a Driver</span>
            </div>
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeTab === 'fleet' ? 'active' : ''}`}
            onClick={() => handleNavClick('fleet')}
          >
            <div className="sidebar-nav-left">
              <CarFront size={17} />
              <span>Fleet &amp; Vehicles</span>
            </div>
            {typeof counts?.fleetCount === 'number' && counts.fleetCount > 0 && (
              <span className="sidebar-badge badge-blue">{counts.fleetCount}</span>
            )}
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeTab === 'requests' ? 'active' : ''}`}
            onClick={() => handleNavClick('requests')}
          >
            <div className="sidebar-nav-left">
              <FileText size={17} />
              <span>My Requests</span>
            </div>
            {typeof counts?.pendingRequestsCount === 'number' && counts.pendingRequestsCount > 0 && (
              <span className="sidebar-badge badge-amber">{counts.pendingRequestsCount}</span>
            )}
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeTab === 'active-trips' ? 'active' : ''}`}
            onClick={() => handleNavClick('active-trips')}
          >
            <div className="sidebar-nav-left">
              <Navigation size={17} />
              <span>Active Trips</span>
            </div>
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => handleNavClick('history')}
          >
            <div className="sidebar-nav-left">
              <RotateCcw size={17} />
              <span>Trip History</span>
            </div>
          </button>

          <div className="sidebar-group-title">Finance</div>
          <button
            type="button"
            className={`sidebar-nav-item ${activeTab === 'invoices' ? 'active' : ''}`}
            onClick={() => handleNavClick('invoices')}
          >
            <div className="sidebar-nav-left">
              <Receipt size={17} />
              <span>Invoices</span>
            </div>
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeTab === 'rate-card' ? 'active' : ''}`}
            onClick={() => handleNavClick('rate-card')}
          >
            <div className="sidebar-nav-left">
              <BadgePercent size={17} />
              <span>Rate Card</span>
            </div>
          </button>

          <div className="sidebar-group-title">Account</div>
          <button
            type="button"
            className={`sidebar-nav-item ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => navigate(ROUTES.PROFILE)}
          >
            <div className="sidebar-nav-left">
              <Building2 size={17} />
              <span>Company Profile</span>
            </div>
          </button>
        </nav>

        {/* Bottom Sign Out Action */}
        <div className="p-3 border-t border-slate-100 mt-auto">
          <button
            type="button"
            onClick={() => setShowSignOutModal(true)}
            className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition cursor-pointer"
          >
            <LogOut size={16} />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <SignOutConfirmationModal
        isOpen={showSignOutModal}
        isLoading={isLoggingOut}
        onClose={() => {
          if (!isLoggingOut) setShowSignOutModal(false);
        }}
        onConfirm={handleSignOut}
      />
    </>
  );
};

export default DashboardSidebar;
