import { useState, useEffect, useMemo, useRef, Suspense } from 'react'
import { PageLoader } from '@/Components/Layout/PageLoader'
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom'
import {
  LayoutDashboard,
  Inbox,
  Truck,
  History,
  Activity,
  Users,
  UserPlus,
  Building2,
  CreditCard,
  FileText,
  BarChart3,
  ClipboardCheck,
  Package,
  UserCog,
  X,
  User,
  type LucideIcon,
} from 'lucide-react'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useLogout } from '@/Features/Auth/Hooks/UseLogout'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import type { Permission } from '@/Features/Auth/Utils/Permissions'
import { Modal, Button } from '@/Components/Ui'
import { TopNavbar } from '@/Components/Layout/TopNavbar'
import { ChangePasswordModal } from '@/Features/Auth/Components/ChangePasswordModal'
import { useFcmNotifications } from '@/Features/Notifications/Hooks/useFcmNotifications'
import { NotificationPermissionBanner } from '@/Features/Notifications/Components/NotificationPermissionBanner'
import { usePendingApprovalsCount } from '@/Features/Approvals/Hooks/UseApprovalsQueries'
import { B2CPackagesModal } from '@/Features/Trips/Components/B2CPackagesModal'
import {
  DASHBOARD,
  ORDERS,
  TRIPS,
  TRIP_LOGS,
  LIVE_MONITOR,
  USER_MANAGEMENT,
  COMPANIES,
  DRIVERS,
  DRIVER_ONBOARDING,
  INVOICES,
  PAYROLL,
  APPROVALS,
  REPORTS,
  PROFILE,
} from '@/Lib/Constants'
import { cn } from '@/Lib/Utils'

interface NavItem {
  label: string
  icon: LucideIcon
  path?: string
  onClick?: () => void
  showPendingBadge?: boolean
  permission?: Permission
  disabled?: boolean
}

interface NavSection {
  title: string
  items: NavItem[]
}

const baseNavSections: NavSection[] = [
  {
    title: 'OPERATIONS',
    items: [
      { label: 'Dashboard', icon: LayoutDashboard, path: DASHBOARD },
      { label: 'Orders Inbox', icon: Inbox, path: ORDERS, permission: 'orders:view' },
      { label: 'Trips Management', icon: Truck, path: TRIPS, permission: 'trips:view' },
      { label: 'Live Monitor', icon: Activity, path: LIVE_MONITOR, permission: 'live_monitor:view' },
    ],
  },
  {
    title: 'DRIVERS & APPROVALS',
    items: [
      { label: 'Drivers', icon: Users, path: DRIVERS, permission: 'drivers:view' },
      { label: 'Driver Onboarding', icon: UserPlus, path: DRIVER_ONBOARDING, permission: 'drivers:onboard' },
      { label: 'Approvals', icon: ClipboardCheck, path: APPROVALS, showPendingBadge: true, permission: 'approvals:view' },
      { label: 'Trip Logs', icon: History, path: TRIP_LOGS, permission: 'trip_logs:view' },
    ],
  },
  {
    title: 'COMPANIES & BILLING',
    items: [
      { label: 'Companies', icon: Building2, path: COMPANIES, permission: 'companies:view' },
      { label: 'Invoices & Statements', icon: FileText, path: INVOICES, permission: 'invoices:view' },
      { label: 'Payroll Settings', icon: CreditCard, path: PAYROLL, permission: 'payroll:view' },
      { label: 'Reports', icon: BarChart3, path: REPORTS, permission: 'reports:view' },
    ],
  },
]

export function AppShell() {
  const location = useLocation()
  const navigate = useNavigate()
  const admin = useAuthStore((state) => state.admin)
  const logoutMutation = useLogout()
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false)
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false)
  const [isB2CPackagesOpen, setIsB2CPackagesOpen] = useState(false)
  useFcmNotifications()
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)
  const mainRef = useRef<HTMLElement>(null)
  const { count: pendingApprovalsCount } = usePendingApprovalsCount()

  // Automatically close mobile drawer when navigating to a new route
  const [prevPathname, setPrevPathname] = useState(location.pathname)
  if (prevPathname !== location.pathname) {
    setPrevPathname(location.pathname)
    setIsMobileSidebarOpen(false)
  }

  // Close mobile drawer on Escape key and prevent background scroll when open
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMobileSidebarOpen(false)
      }
    }
    if (isMobileSidebarOpen) {
      document.addEventListener('keydown', handleKeyDown)
      document.body.style.overflow = 'hidden'
    } else {
      document.body.style.overflow = ''
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      document.body.style.overflow = ''
    }
  }, [isMobileSidebarOpen])

  const { can, isSuperAdmin } = usePermission()

  const navSections: NavSection[] = useMemo(() => {
    const sections: NavSection[] = baseNavSections
      .map((section) => ({
        ...section,
        items: section.items.filter((item) => {
          if (!item.permission) return true
          if (isSuperAdmin) return true
          return can(item.permission)
        }),
      }))
      .filter((section) => section.items.length > 0)

    const adminItems: NavItem[] = []
    if (isSuperAdmin || can('users:manage')) {
      adminItems.push({ label: 'User Management', icon: UserCog, path: USER_MANAGEMENT, permission: 'users:manage' as const })
    }
    if (isSuperAdmin) {
      adminItems.push({ label: 'B2C Packages', icon: Package, onClick: () => setIsB2CPackagesOpen(true) })
      adminItems.push({ label: 'Profile', icon: User, path: PROFILE })
    }
    if (adminItems.length > 0) {
      sections.push({
        title: 'CONFIGURATION',
        items: adminItems,
      })
    }

    return sections
  }, [can, isSuperAdmin])

  const allNavPaths = useMemo(() => {
    return navSections
      .flatMap((section) => section.items)
      .map((item) => item.path)
      .filter((path): path is string => Boolean(path))
  }, [navSections])

  const isNavActive = (itemPath?: string) => {
    if (!itemPath) return false
    if (location.pathname === itemPath) return true
    if (itemPath === DASHBOARD || itemPath === '/') return false

    if (location.pathname.startsWith(itemPath + '/')) {
      // Ensure no other more-specific nav item (e.g., /trips/live vs /trips) matches the current location
      const hasMoreSpecificMatch = allNavPaths.some(
        (otherPath) =>
          otherPath !== itemPath &&
          otherPath.length > itemPath.length &&
          (location.pathname === otherPath || location.pathname.startsWith(otherPath + '/'))
      )
      return !hasMoreSpecificMatch
    }

    return false
  }

  const renderNavContent = (onItemClick?: () => void, isMobile?: boolean) => (
    <div
      className={cn(
        'flex-1 overflow-y-auto px-3',
        isMobile ? 'py-3 space-y-4' : 'py-3.5 space-y-5'
      )}
    >
      {navSections.map((section) => (
        <div key={section.title}>
          <p className="px-3 mb-1.5 text-[10px] font-bold uppercase tracking-[0.08em] text-slate-400 select-none">
            {section.title}
          </p>
          <div className="space-y-0.5">
            {section.items.map((item) => {
              const Icon = item.icon
              const isActive = isNavActive(item.path)

              if (item.disabled || (!item.path && !item.onClick)) {
                return (
                  <div
                    key={item.label}
                    aria-disabled="true"
                    className="flex items-center min-h-[36px] px-3 py-1.5 rounded-lg text-[13px] font-medium text-slate-400 cursor-not-allowed opacity-60 gap-2.5 select-none"
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                )
              }

              const className = cn(
                'sidebar-nav-item relative flex items-center justify-between w-full min-h-[36px] px-3 py-1.5 rounded-lg text-[13px] leading-5 transition-colors group select-none',
                isActive
                  ? 'active bg-[#F3E8FA]/80 text-[#6F2794] font-semibold'
                  : 'text-slate-600 hover:bg-slate-100/70 hover:text-slate-900 font-medium'
              )
              const content = (
                <>
                  {isActive && (
                    <span
                      className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r-full bg-primary"
                      aria-hidden="true"
                    />
                  )}
                  <div className="sidebar-nav-left flex items-center gap-2.5 min-w-0">
                    <Icon
                      className={cn(
                        'w-4 h-4 shrink-0 transition-colors',
                        isActive
                          ? 'text-[#6F2794]'
                          : 'text-slate-500 group-hover:text-slate-900'
                      )}
                    />
                    <span className="truncate">{item.label}</span>
                  </div>
                  {item.showPendingBadge && pendingApprovalsCount > 0 && (
                    <span className="min-w-[20px] text-center px-1.5 py-0.5 rounded-full bg-primary text-white text-[10px] font-bold leading-none tabular-nums">
                      {pendingApprovalsCount > 99 ? '99+' : pendingApprovalsCount}
                    </span>
                  )}
                </>
              )

              if (item.path) {
                return (
                  <Link key={item.label} to={item.path} onClick={onItemClick} className={className}>
                    {content}
                  </Link>
                )
              }

              return (
                <button
                  key={item.label}
                  type="button"
                  aria-haspopup="dialog"
                  className={cn(className, 'cursor-pointer')}
                  onClick={() => {
                    onItemClick?.()
                    if (isMobile) mainRef.current?.focus()
                    item.onClick?.()
                  }}
                >
                  {content}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )

  return (
    <div className="min-h-screen bg-page flex font-sans">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-50 focus:px-4 focus:py-2 focus:rounded-xl focus:bg-primary focus:text-white focus:text-xs focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-[252px] bg-surface border-r border-border flex-col justify-between z-20 select-none">
        <div className="flex-1 flex flex-col min-h-0">
          <div className="h-14 px-4 flex items-center border-b border-border shrink-0">
            <img src="/logo.png" alt="HireD" className="h-8 w-auto object-contain" />
          </div>
          {renderNavContent()}
        </div>
      </aside>

      {/* Mobile Sidebar Overlay Backdrop & Drawer (mounted when open) */}
      {isMobileSidebarOpen && (
        <>
          <div
            className="lg:hidden fixed inset-0 z-40 bg-black/50 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
            onClick={() => setIsMobileSidebarOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="lg:hidden fixed left-0 top-0 bottom-0 w-[260px] max-w-[82vw] bg-surface border-r border-border flex flex-col justify-between z-50 select-none shadow-2xl animate-in slide-in-from-left duration-250 ease-in-out"
            aria-label="Mobile Navigation"
          >
            <div className="flex-1 flex flex-col min-h-0">
              <div className="h-14 px-4 flex items-center justify-between border-b border-border shrink-0">
                <img src="/logo.png" alt="HireD" className="h-9 w-auto object-contain" />
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-page transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderNavContent(() => setIsMobileSidebarOpen(false), true)}
            </div>
          </aside>
        </>
      )}

      {/* Main Content Area */}
      <div className="lg:ml-[252px] ml-0 flex-1 min-h-screen flex flex-col min-w-0 bg-page transition-all">
        <TopNavbar
          admin={admin}
          onOpenChangePassword={() => setIsChangePasswordOpen(true)}
          onOpenSignOut={() => setIsSignOutModalOpen(true)}
          onSignOutClick={() => setIsSignOutModalOpen(true)}
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
          onOpenProfile={
            isSuperAdmin
              ? () => navigate(PROFILE)
              : undefined
          }
        />
        <main ref={mainRef} id="main-content" tabIndex={-1} className="flex-1 min-w-0 p-3.5 sm:p-5 md:p-6 focus:outline-none">
          <Suspense fallback={<PageLoader />}>
            <Outlet />
          </Suspense>
        </main>
      </div>

      {/* Modals */}
      {isSuperAdmin && isB2CPackagesOpen && (
        <B2CPackagesModal isOpen={isB2CPackagesOpen} onClose={() => setIsB2CPackagesOpen(false)} />
      )}

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />

      <NotificationPermissionBanner />

      <Modal
        isOpen={isSignOutModalOpen}
        onClose={() => setIsSignOutModalOpen(false)}
        title="Sign Out Confirmation"
      >
        <div className="space-y-4">
          <p className="text-sm text-foreground-muted">
            Are you sure you want to sign out of the HireD Operations Console?
          </p>
          <div className="flex justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsSignOutModalOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                setIsSignOutModalOpen(false)
                logoutMutation.mutate()
              }}
              disabled={logoutMutation.isPending}
            >
              Confirm Sign Out
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
