import React, { useState, useEffect, useRef, useMemo } from 'react';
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
import { useAuthStore } from '../../store/useAuthStore';
import { decodeJwtPayload, STORAGE_KEYS } from '../../services/tokenStorage';

/**
 * Resolves the company name from all potential localStorage keys and claims.
 */
function getStoredCompanyName(): string {
  try {
    if (typeof window === 'undefined') return '';

    // 1. Direct 'companyName' key
    const directName = localStorage.getItem('companyName');
    if (directName && directName.trim() && directName !== 'undefined' && directName !== 'null') {
      return directName.trim();
    }

    // 2. 'hired_company' key
    const rawCompany = localStorage.getItem(STORAGE_KEYS.COMPANY_DETAILS) || localStorage.getItem('company');
    if (rawCompany) {
      try {
        const parsed = JSON.parse(rawCompany);
        if (typeof parsed === 'string' && parsed.trim()) return parsed.trim();
        if (parsed && typeof parsed === 'object') {
          const name = parsed.companyName || parsed.name;
          if (typeof name === 'string' && name.trim()) return name.trim();
        }
      } catch {
        if (rawCompany.trim() && !rawCompany.startsWith('{')) return rawCompany.trim();
      }
    }

    // 3. 'hired_user' key
    const rawUser = localStorage.getItem(STORAGE_KEYS.USER_PROFILE) || localStorage.getItem('user');
    if (rawUser) {
      try {
        const parsed = JSON.parse(rawUser);
        if (parsed && typeof parsed === 'object') {
          const name = parsed.companyName || parsed.name;
          if (typeof name === 'string' && name.trim()) return name.trim();
        }
      } catch {
        // Safe fallback
      }
    }

    // 4. JWT token claims in localStorage
    const token = localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
    if (token) {
      const claims = decodeJwtPayload<{ companyName?: string; name?: string }>(token);
      if (claims?.companyName && claims.companyName.trim()) {
        return claims.companyName.trim();
      }
      if (claims?.name && claims.name.trim()) {
        return claims.name.trim();
      }
    }
  } catch {
    // Safe fallback
  }
  return '';
}

export interface DashboardTopbarProps {
  companyName: string;
  userRole?: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSignOut: () => void;
  onToggleMobileMenu: () => void;
  onOpenHelp: () => void;
  breadcrumbs?: Array<{ label: string; href?: string; active?: boolean }>;
  pageTitle?: string;
}

export const DashboardTopbar: React.FC<DashboardTopbarProps> = ({
  companyName,
  userRole = 'Transport Admin',
  searchQuery,
  onSearchChange,
  onSignOut,
  onToggleMobileMenu,
  onOpenHelp,
  breadcrumbs,
  pageTitle,
}) => {
  const authCompany = useAuthStore((state) => state.company);
  const authUser = useAuthStore((state) => state.user);

  // Compute effective company name from state, localStorage, or props
  const effectiveCompanyName = useMemo(() => {
    // 1. From Zustand auth store
    if (authCompany?.companyName && authCompany.companyName.trim()) {
      return authCompany.companyName.trim();
    }
    if (authUser?.companyName && authUser.companyName.trim()) {
      return authUser.companyName.trim();
    }
    if (companyName && companyName.trim() && companyName !== 'ABC Technologies') {
      return companyName.trim();
    }

    // 2. From localStorage
    const fromStorage = getStoredCompanyName();
    if (fromStorage) {
      return fromStorage;
    }

    // 3. Fallback to passed prop or user name
    if (companyName && companyName.trim()) {
      return companyName.trim();
    }
    if (authUser?.name && authUser.name.trim()) {
      return authUser.name.trim();
    }

    return 'Company Partner';
  }, [authCompany, authUser, companyName]);

  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const notificationsRef = useRef<HTMLDivElement>(null);

  // Dynamic Date string matching format: "Monday, 4 Oct 2026"
  const [todayFormatted] = useState(() =>
    new Intl.DateTimeFormat('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date())
  );

  // Click-outside listener to auto-close dropdown menus
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (profileMenuRef.current && !profileMenuRef.current.contains(target)) {
        setShowProfileMenu(false);
      }
      if (notificationsRef.current && !notificationsRef.current.contains(target)) {
        setShowNotifications(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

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

        {breadcrumbs && breadcrumbs.length > 0 ? (
          <nav className="flex items-center gap-1.5 text-xs text-slate-500 font-medium" aria-label="Breadcrumb">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.label}>
                {idx > 0 && <span className="text-slate-300 font-normal">›</span>}
                {crumb.active ? (
                  <span className="font-semibold text-slate-900">{crumb.label}</span>
                ) : (
                  <span className="text-slate-500 hover:text-slate-700 transition cursor-pointer">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        ) : (
          <div>
            <h1 className="topbar-page-title">{pageTitle || 'Operations Dashboard'}</h1>
            <p className="topbar-page-date">{todayFormatted}</p>
          </div>
        )}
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
        <div className="relative" ref={notificationsRef}>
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
              className="notifications-dropdown-menu"
              role="dialog"
              aria-label="Notifications"
            >
              <div className="notifications-dropdown-header">
                <span className="notifications-dropdown-title">Operational Updates</span>
                <span className="notifications-dropdown-badge">
                  3 New
                </span>
              </div>

              <div className="notifications-list">
                <div className="notification-item">
                  <div className="notification-icon-box bg-blue-50 text-blue-600">
                    <Car size={14} />
                  </div>
                  <div>
                    <p className="notification-item-title">Chauffeur Assigned</p>
                    <p className="notification-item-desc">
                      Amit Sharma assigned to #TRP-8490 (Terminal 1)
                    </p>
                    <span className="notification-item-time">2 mins ago</span>
                  </div>
                </div>

                <div className="notification-item">
                  <div className="notification-icon-box bg-indigo-50 text-indigo-600">
                    <Plane size={14} />
                  </div>
                  <div>
                    <p className="notification-item-title">Flight BA-118 Synced</p>
                    <p className="notification-item-desc">
                      Client delegation landed on schedule at BLR.
                    </p>
                    <span className="notification-item-time">14 mins ago</span>
                  </div>
                </div>

                <div className="notification-item">
                  <div className="notification-icon-box bg-emerald-50 text-emerald-600">
                    <FileCheck size={14} />
                  </div>
                  <div>
                    <p className="notification-item-title">August Statement Verified</p>
                    <p className="notification-item-desc">
                      Two-person administrative audit verified ₹1,28,400.
                    </p>
                    <span className="notification-item-time">1 hour ago</span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Profile Pill Trigger */}
        <div className="relative" ref={profileMenuRef}>
          <button
            type="button"
            onClick={() => setShowProfileMenu(!showProfileMenu)}
            className={`profile-pill-trigger ${showProfileMenu ? 'active' : ''}`}
            aria-expanded={showProfileMenu}
            aria-label="User account menu"
          >
            <div className="profile-avatar-circle">
              {effectiveCompanyName ? effectiveCompanyName.charAt(0).toUpperCase() : 'A'}
            </div>
            <div className="text-left hidden sm:block">
              <p className="text-xs font-bold text-slate-900 leading-tight">
                {effectiveCompanyName}
              </p>
              <p className="text-[10.5px] text-slate-500 leading-tight">{userRole}</p>
            </div>
            <ChevronDown
              size={14}
              className={`text-slate-400 ml-0.5 transition-transform duration-200 ${
                showProfileMenu ? 'rotate-180 text-slate-600' : ''
              }`}
            />
          </button>

          {showProfileMenu && (
            <div
              className="profile-dropdown-menu"
              role="menu"
            >
              <div className="profile-dropdown-header">
                <p className="profile-dropdown-company-name">{effectiveCompanyName}</p>
                <p className="profile-dropdown-user-role">{userRole}</p>
                <div className="profile-dropdown-badge">
                  <CheckCircle2 size={12} className="text-emerald-600 shrink-0" />
                  <span>Enterprise SLA Active</span>
                </div>
              </div>

              <div className="profile-dropdown-items">
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    const el = document.getElementById('support-section');
                    if (el) el.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="profile-dropdown-item"
                  role="menuitem"
                >
                  <Building2 size={15} className="profile-dropdown-item-icon" />
                  <span>Company Operations</span>
                </button>
              </div>

              <div className="profile-dropdown-divider" />

              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  onSignOut();
                }}
                className="profile-dropdown-item-danger"
                role="menuitem"
              >
                <LogOut size={15} className="profile-dropdown-item-danger-icon" />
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
