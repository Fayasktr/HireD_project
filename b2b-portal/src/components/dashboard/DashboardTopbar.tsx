import React, { useState, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { HelpCircle, Menu } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { resolveCompanyName } from '../../utils/companyName';
import { useLogout } from '../../hooks/useLogout';
import { resolveRouteTitle } from '../../config/routeRegistry';
import { TopbarNotificationsMenu } from './TopbarNotificationsMenu';
import { TopbarUserMenu } from './TopbarUserMenu';

export interface BreadcrumbItem {
  label: string;
  active?: boolean;
}

export interface DashboardTopbarProps {
  companyName?: string;
  userRole?: string;
  title?: string;
  /** Optional breadcrumbs — when provided, replaces the auto-resolved title */
  breadcrumbs?: BreadcrumbItem[];
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onSignOut?: () => void;
  isSigningOut?: boolean;
  onToggleMobileMenu: () => void;
  onOpenHelp: () => void;
}

/**
 * Dashboard Topbar Presentation Coordinator.
 * Follows Single Responsibility Principle (SRP) by delegating
 * route resolution (OCP), notifications, and user session menu to specialized units.
 */
export const DashboardTopbar: React.FC<DashboardTopbarProps> = ({
  companyName,
  userRole = 'Transport Admin',
  title,
  breadcrumbs,
  onSignOut,
  isSigningOut,
  onToggleMobileMenu,
  onOpenHelp,
}) => {
  const location = useLocation();
  const authCompany = useAuthStore((state) => state.company);
  const authUser = useAuthStore((state) => state.user);
  const { logout: defaultLogout, isLoggingOut: defaultIsLoggingOut } = useLogout();

  const handleSignOutAction = onSignOut || defaultLogout;
  const effectiveIsSigningOut = isSigningOut !== undefined ? isSigningOut : defaultIsLoggingOut;

  // Dynamically resolve topbar title based on route metadata registry (OCP compliant)
  const resolvedTitle = useMemo(() => {
    return resolveRouteTitle(location.pathname, title);
  }, [title, location.pathname]);

  // Compute authoritative company display name via domain resolution utility (Phase 2.1)
  const effectiveCompanyName = useMemo(() => {
    return resolveCompanyName(
      companyName ||
      authCompany?.companyName ||
      authUser?.companyName
    );
  }, [authCompany?.companyName, authUser?.companyName, companyName]);

  // Dynamic Date string matching format: "Monday, 4 Oct 2026"
  const [todayFormatted] = useState(() =>
    new Intl.DateTimeFormat('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(new Date())
  );

  return (
    <header className="dashboard-topbar">
      {/* Left: Mobile Toggle & Page Header */}
      <div className="topbar-left">
        <button
          type="button"
          onClick={onToggleMobileMenu}
          className="p-1.5 sm:p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 lg:hidden shrink-0"
          aria-label="Open sidebar"
        >
          <Menu size={18} className="sm:hidden" />
          <Menu size={20} className="hidden sm:block" />
        </button>

        <div className="min-w-0 flex-1 overflow-hidden">
          <h1 className="topbar-page-title truncate">
            {breadcrumbs?.find((b) => b.active)?.label ?? resolvedTitle}
          </h1>
          <p className="topbar-page-date truncate">{todayFormatted}</p>
        </div>
      </div>

      {/* Right: Help SLA, Notifications, User Menu */}
      <div className="topbar-right">
        <button
          type="button"
          onClick={onOpenHelp}
          className="btn-icon-topbar"
          title="Operations Guide & SLA"
          aria-label="Help and SLA info"
        >
          <HelpCircle size={16} className="sm:hidden" />
          <HelpCircle size={18} className="hidden sm:block" />
        </button>

        {/* Notifications Dropdown (SRP) */}
        <TopbarNotificationsMenu />

        {/* User Account & Sign Out Menu (SRP) */}
        <TopbarUserMenu
          companyName={effectiveCompanyName}
          userRole={userRole}
          userEmail={authUser?.email}
          onSignOut={handleSignOutAction}
          isSigningOut={effectiveIsSigningOut}
        />
      </div>
    </header>
  );
};

export default DashboardTopbar;
