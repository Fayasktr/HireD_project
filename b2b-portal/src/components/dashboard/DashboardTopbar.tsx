import React, { useState, useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { HelpCircle, Menu } from 'lucide-react';
import { useAuthStore } from '../../store/useAuthStore';
import { tokenStorage } from '../../services/tokenStorage';
import { resolveRouteTitle } from '../../config/routeRegistry';
import { TopbarNotificationsMenu } from './TopbarNotificationsMenu';
import { TopbarUserMenu } from './TopbarUserMenu';

export interface BreadcrumbItem {
  label: string;
  active?: boolean;
}

export interface DashboardTopbarProps {
  companyName: string;
  userRole?: string;
  title?: string;
  /** Optional breadcrumbs — when provided, replaces the auto-resolved title */
  breadcrumbs?: BreadcrumbItem[];
  searchQuery?: string;
  onSearchChange?: (q: string) => void;
  onSignOut: () => void;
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
  onToggleMobileMenu,
  onOpenHelp,
}) => {
  const location = useLocation();
  const authCompany = useAuthStore((state) => state.company);
  const authUser = useAuthStore((state) => state.user);

  // Dynamically resolve topbar title based on route metadata registry (OCP compliant)
  const resolvedTitle = useMemo(() => {
    return resolveRouteTitle(location.pathname, title);
  }, [title, location.pathname]);

  // Compute effective company name via auth store, tokenStorage abstraction, or props (DIP compliant)
  const effectiveCompanyName = useMemo(() => {
    if (authCompany?.companyName && authCompany.companyName.trim()) {
      return authCompany.companyName.trim();
    }
    if (authUser?.companyName && authUser.companyName.trim()) {
      return authUser.companyName.trim();
    }
    const storedCompany = tokenStorage.getCompanyDetails();
    if (storedCompany?.companyName && storedCompany.companyName.trim()) {
      return storedCompany.companyName.trim();
    }
    const storedUser = tokenStorage.getUserProfile();
    if (storedUser?.companyName && storedUser.companyName.trim()) {
      return storedUser.companyName.trim();
    }
    if (companyName && companyName.trim() && companyName !== 'ABC Technologies') {
      return companyName.trim();
    }
    if (authUser?.name && authUser.name.trim()) {
      return authUser.name.trim();
    }
    return companyName && companyName.trim() ? companyName.trim() : 'Company Partner';
  }, [authCompany, authUser, companyName]);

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
          className="p-2 rounded-xl text-slate-500 hover:text-slate-800 hover:bg-slate-100 lg:hidden"
          aria-label="Open sidebar"
        >
          <Menu size={20} />
        </button>

        {breadcrumbs && breadcrumbs.length > 0 ? (
          <div>
            <nav className="flex items-center gap-1.5 text-xs text-slate-500 font-medium" aria-label="Breadcrumb">
              {breadcrumbs.map((crumb, idx) => (
                <React.Fragment key={crumb.label}>
                  {idx > 0 && <span className="text-slate-300 font-normal">›</span>}
                  {crumb.active ? (
                    <span className="font-semibold text-slate-900">{crumb.label}</span>
                  ) : (
                    <span className="text-slate-500">{crumb.label}</span>
                  )}
                </React.Fragment>
              ))}
            </nav>
            <h1 className="topbar-page-title">{breadcrumbs.find((b) => b.active)?.label ?? resolvedTitle}</h1>
          </div>
        ) : (
          <div>
            <h1 className="topbar-page-title">{resolvedTitle}</h1>
            <p className="topbar-page-date">{todayFormatted}</p>
          </div>
        )}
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
          <HelpCircle size={18} />
        </button>

        {/* Notifications Dropdown (SRP) */}
        <TopbarNotificationsMenu />

        {/* User Account & Sign Out Menu (SRP) */}
        <TopbarUserMenu
          companyName={effectiveCompanyName}
          userRole={userRole}
          userEmail={authUser?.email}
          onSignOut={onSignOut}
        />
      </div>
    </header>
  );
};

export default DashboardTopbar;
