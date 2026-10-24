import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  CarFront,
  CirclePlus,
  FileText,
  Navigation,
  RotateCcw,
  Receipt,
  Users,
  Building2,
  Headphones,
  ShieldCheck,
  HelpCircle,
  X,
} from 'lucide-react';
import { HeaderLogo } from '../HeaderLogo';
import { ROUTES } from '../../routes/paths';
import { useDashboardCounts } from '../../hooks/useDashboardCounts';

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
        {/* Brand Row with HireD logo and B2B Partner Pill */}
        <div className="sidebar-brand-row">
          <button
            type="button"
            className="flex items-center gap-2 cursor-pointer border-none bg-transparent p-0 text-left"
            onClick={() => handleNavClick('dashboard')}
            title="Go to Dashboard"
          >
            <HeaderLogo />
            <span className="b2b-partner-badge">B2B Partner</span>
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
            {typeof counts?.activeTripsCount === 'number' && counts.activeTripsCount > 0 && (
              <span className="sidebar-badge badge-green">{counts.activeTripsCount}</span>
            )}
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
            <span className="sidebar-badge badge-teal flex items-center gap-1">
              <ShieldCheck size={11} />
              <span>Verified</span>
            </span>
          </button>

          <div className="sidebar-group-title">Organization</div>
          <button
            type="button"
            className={`sidebar-nav-item ${activeTab === 'team' ? 'active' : ''}`}
            onClick={() => handleNavClick('team')}
          >
            <div className="sidebar-nav-left">
              <Users size={17} />
              <span>Team &amp; Access</span>
            </div>
          </button>

          <button
            type="button"
            className={`sidebar-nav-item ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => handleNavClick('profile')}
          >
            <div className="sidebar-nav-left">
              <Building2 size={17} />
              <span>Company Profile</span>
            </div>
          </button>
        </nav>

        {/* Bottom Support Section */}
        <div className="sidebar-footer-card">
          <div className="w-9 h-9 rounded-full bg-indigo-100 text-indigo-600 flex items-center justify-center mx-auto mb-2">
            <Headphones size={18} />
          </div>
          <p className="text-xs font-semibold text-slate-800 leading-tight">Need help?</p>
          <p className="text-[11px] text-slate-500 mb-2.5">24/7 Operations Support</p>

          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('support-section');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className="w-full py-1.5 px-3 bg-white hover:bg-slate-50 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 transition shadow-2xs"
          >
            <HelpCircle size={13} />
            <span>Help &amp; Support</span>
          </button>

          <p className="text-[10px] text-slate-400 mt-3 font-mono">HireD Partner Portal v2.0.0</p>
        </div>
      </aside>
    </>
  );
};

export default DashboardSidebar;
