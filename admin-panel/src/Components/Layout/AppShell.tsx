<<<<<<< HEAD
import { useState, useEffect } from 'react'
import { Link, useLocation, Outlet } from 'react-router-dom'
=======
import { useState } from 'react'
import { Link, useLocation, useNavigate, Outlet } from 'react-router-dom'
>>>>>>> origin/develop
import {
  LayoutDashboard,
  Inbox,
  Truck,
  Radio,
  Users,
  UserPlus,
  Building2,
  CreditCard,
  FileText,
  BarChart3,
  ShieldCheck,
<<<<<<< HEAD
  X,
=======
  User,
>>>>>>> origin/develop
  type LucideIcon,
} from 'lucide-react'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useLogout } from '@/Features/Auth/Hooks/UseLogout'
import { Modal, Button } from '@/Components/Ui'
import { TopNavbar } from '@/Components/Layout/TopNavbar'
import { ChangePasswordModal } from '@/Features/Auth/Components/ChangePasswordModal'
import {
  DASHBOARD,
  ORDERS,
  TRIPS,
  LIVE_MONITOR,
  ADMINS,
  COMPANIES,
  DRIVERS,
  DRIVER_ONBOARDING,
  INVOICES,
  PAYROLL,
  REPORTS,
  PROFILE,
} from '@/Lib/Constants'
import { cn } from '@/Lib/Utils'

interface NavItem {
  label: string
  icon: LucideIcon
  path?: string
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
      { label: 'Orders Inbox', icon: Inbox, path: ORDERS },
      { label: 'Trips Management', icon: Truck, path: TRIPS },
      { label: 'Live Tracking Desk', icon: Radio, path: LIVE_MONITOR },
      { label: 'Driver Directory', icon: Users, path: DRIVERS },
      { label: 'Driver Onboarding', icon: UserPlus, path: DRIVER_ONBOARDING },
    ],
  },
  {
    title: 'MANAGEMENT',
    items: [
      { label: 'Companies', icon: Building2, path: COMPANIES },
      { label: 'Payroll Settings', icon: CreditCard, path: PAYROLL },
      { label: 'Invoices & Statements', icon: FileText, path: INVOICES },
    ],
  },
  {
    title: 'REPORTS',
    items: [
      { label: 'Reports', icon: BarChart3, path: REPORTS },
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
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false)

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

  const navSections: NavSection[] = [
    ...baseNavSections,
    ...(admin?.isSuperAdmin
      ? [
        {
          title: 'ADMINISTRATION',
          items: [
            { label: 'Admin Management', icon: ShieldCheck, path: ADMINS },
            { label: 'Profile', icon: User, path: PROFILE },
          ],
        },
      ]
      : []),
  ]

  const renderNavContent = (onItemClick?: () => void) => (
    <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
      {navSections.map((section) => (
        <div key={section.title} className="space-y-1">
          <p className="px-3 text-[11px] font-bold text-foreground-muted tracking-wider uppercase">
            {section.title}
          </p>
          <div className="space-y-0.5 mt-2">
            {section.items.map((item) => {
              const Icon = item.icon
              const isActive = item.path ? location.pathname === item.path : false

              if (item.disabled || !item.path) {
                return (
                  <div
                    key={item.label}
                    aria-disabled="true"
                    className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-foreground-muted/50 cursor-not-allowed opacity-60"
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </div>
                )
              }

              return (
                <Link
                  key={item.label}
                  to={item.path}
                  onClick={onItemClick}
                  className={cn(
                    'flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-all group relative',
                    isActive
                      ? 'bg-primary text-white font-semibold shadow-sm shadow-primary/20'
                      : 'text-foreground hover:bg-surface-muted hover:text-foreground'
                  )}
                >
                  <Icon
                    className={cn(
                      'h-4 w-4 shrink-0 transition-transform group-hover:scale-105',
                      isActive ? 'text-white' : 'text-foreground-muted group-hover:text-foreground'
                    )}
                  />
                  <span className="truncate">{item.label}</span>
                </Link>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )

  return (
    <div className="min-h-screen bg-page flex font-sans">
      {/* Desktop Fixed Left Sidebar */}
      <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 w-[260px] bg-surface border-r border-border flex-col justify-between z-20 select-none">
        <div className="flex-1 flex flex-col min-h-0">
          <div className="h-16 px-6 flex items-center border-b border-border gap-2 shrink-0">
            <img src="/logo.png" alt="HireD" className="h-10 w-auto object-contain" />
            <span className="bg-primary/10 text-primary text-[10px] font-semibold tracking-wider px-2 py-0.5 rounded-full uppercase">
              OPS
            </span>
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
            className="lg:hidden fixed left-0 top-0 bottom-0 w-[280px] max-w-[85vw] bg-surface border-r border-border flex flex-col justify-between z-50 select-none shadow-2xl animate-in slide-in-from-left duration-250 ease-in-out"
            aria-label="Mobile Navigation"
          >
            <div className="flex-1 flex flex-col min-h-0">
              <div className="h-16 px-5 flex items-center justify-between border-b border-border shrink-0">
                <div className="flex items-center gap-2">
                  <img src="/logo.png" alt="HireD" className="h-9 w-auto object-contain" />
                  <span className="bg-primary/10 text-primary text-[10px] font-semibold tracking-wider px-2 py-0.5 rounded-full uppercase">
                    OPS
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(false)}
                  aria-label="Close navigation menu"
                  className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-page transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {renderNavContent(() => setIsMobileSidebarOpen(false))}
            </div>
          </aside>
        </>
      )}

      {/* Main Content Area */}
      <div className="lg:ml-[260px] ml-0 flex-1 min-h-screen flex flex-col min-w-0 bg-page transition-all">
        <TopNavbar
          admin={admin}
          onOpenChangePassword={() => setIsChangePasswordOpen(true)}
          onOpenSignOut={() => setIsSignOutModalOpen(true)}
          onSignOutClick={() => setIsSignOutModalOpen(true)}
<<<<<<< HEAD
          onToggleMobileSidebar={() => setIsMobileSidebarOpen((prev) => !prev)}
=======
          onOpenProfile={() => {
            if (admin?.isSuperAdmin) {
              navigate(PROFILE)
            }
          }}
>>>>>>> origin/develop
        />
        <main className="flex-1 min-w-0 p-3.5 sm:p-5 md:p-6">
          <Outlet />
        </main>
      </div>

      {/* Modals */}
      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />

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
