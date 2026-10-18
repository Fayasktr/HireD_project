import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Bell,
  HelpCircle,
  Menu,
  ChevronDown,
  LogOut,
  Building2,
  CheckCircle2,
  Plane,
  Car,
  FileCheck,
} from 'lucide-react';

export interface DashboardTopbarProps {
  companyName: string;
  userRole?: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSignOut: () => void;
  onToggleMobileMenu: () => void;
  onOpenHelp: () => void;
}

export const DashboardTopbar: React.FC<DashboardTopbarProps> = ({
  companyName,
  userRole = 'Transport Admin',
  searchQuery,
  onSearchChange,
  onSignOut,
  onToggleMobileMenu,
  onOpenHelp,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Dynamic Date string matching format: "Monday, 4 Oct 2026"
  const todayFormatted = new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(new Date());

  // Keyboard shortcut listener for Command/Ctrl + K to focus search
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <header className="dashboard-topbar">
      {/* Left: Mobile Toggle & Page Header */}
      <div className="topbar-left">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu size={20} />
        </button>

        <div>
          <h1 className="topbar-page-title">Operations Dashboard</h1>
          <p className="topbar-page-date">{todayFormatted}</p>
        </div>
      </div>

      {/* Center: Global Search Input */}
      <div className="topbar-search-wrapper">
        <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Search by Trip ID, Booking Ref, Passenger, Destination..."
          className="topbar-search-input"
          aria-label="Global search trips and requests"
        />
        <span className="topbar-search-shortcut" title="Press ⌘K to search">
          ⌘ K
        </span>
      </div>

      {/* Right: Actions, Notifications, Profile */}
      <div className="topbar-right">
        {/* Help Action */}
        <button
          type="button"
          onClick={onOpenHelp}
          className="btn-icon-topbar"
          title="Operations Guide & SLA"
          aria-label="Help and SLA info"
        >
          <HelpCircle size={18} />
        </button>

        {/* Notifications Popover Trigger */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowNotifications(!showNotifications)}
            className="btn-icon-topbar"
            aria-label="3 Unread Notifications"
          >
            <Bell size={18} />
            <span className="notification-count-badge">3</span>
          </button>

          {showNotifications && (
            <div
              className="absolute right-0 mt-2 w-80 bg-white rounded-2xl shadow-xl border border-slate-200 p-3 z-50 text-left animate-in fade-in slide-in-from-top-1"
              role="dialog"
              aria-label="Notifications"
            >
              <div className="flex items-center justify-between pb-2 border-b border-slate-100 px-1">
                <span className="text-xs font-bold text-slate-800">Operational Updates</span>
                <span className="text-[10px] font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-full">
                  3 New
                </span>
              </div>

              <div className="divide-y divide-slate-100 text-xs">
                <div className="py-2.5 px-1 hover:bg-slate-50 rounded-lg cursor-pointer transition">
                  <div className="flex items-start gap-2.5">
                    <div className="p-1.5 rounded-lg bg-blue-50 text-blue-600 mt-0.5">
                      <Car size={13} />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">Chauffeur Assigned</p>
                      <p className="text-slate-500 text-[11px]">
                        Amit Sharma assigned to #TRP-8490 (Terminal 1)
                      </p>
                      <span className="text-[10px] text-slate-400">2 mins ago</span>
                    </div>
                  </div>
                </div>

                <div className="py-2.5 px-1 hover:bg-slate-50 rounded-lg cursor-pointer transition">
                  <div className="flex items-start gap-2.5">
                    <div className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600 mt-0.5">
                      <Plane size={13} />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">Flight BA-118 Synced</p>
                      <p className="text-slate-500 text-[11px]">
                        Client delegation landed on schedule at BLR.
                      </p>
                      <span className="text-[10px] text-slate-400">14 mins ago</span>
                    </div>
                  </div>
                </div>

                <div className="py-2.5 px-1 hover:bg-slate-50 rounded-lg cursor-pointer transition">
                  <div className="flex items-start gap-2.5">
                    <div className="p-1.5 rounded-lg bg-emerald-50 text-emerald-600 mt-0.5">
                      <FileCheck size={13} />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-800">August Statement Verified</p>
                      <p className="text-slate-500 text-[11px]">
                        Two-person administrative audit verified ₹1,28,400.
                      </p>
                      <span className="text-[10px] text-slate-400">1 hour ago</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Profile Pill Trigger */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className="profile-pill-trigger"
            aria-expanded={showProfileMenu}
            aria-label="User account menu"
          >
            <div className="profile-avatar-circle">
              {companyName ? companyName.charAt(0).toUpperCase() : 'A'}
            </div>
            <div className="text-left hidden sm:block">
              <p className="text-xs font-bold text-slate-900 leading-tight">
                {companyName || 'ABC Technologies'}
              </p>
              <p className="text-[10.5px] text-slate-500 leading-tight">{userRole}</p>
            </div>
            <ChevronDown size={14} className="text-slate-400 ml-0.5" />
          </button>

          {showProfileMenu && (
            <div
              className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-xl border border-slate-200 py-1.5 z-50 animate-in fade-in slide-in-from-top-1"
              role="menu"
            >
              <div className="px-4 py-2 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-900">{companyName}</p>
                <div className="flex items-center gap-1 text-[11px] text-emerald-600 font-semibold mt-0.5">
                  <CheckCircle2 size={11} />
                  <span>Enterprise SLA Active</span>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  const el = document.getElementById('support-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="w-full px-4 py-2 text-left text-xs text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                role="menuitem"
              >
                <Building2 size={14} className="text-slate-400" />
                <span>Company Operations</span>
              </button>

              <div className="border-t border-slate-100 my-1" />

              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  onSignOut();
                }}
                className="w-full px-4 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50 flex items-center gap-2"
                role="menuitem"
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default DashboardTopbar;
