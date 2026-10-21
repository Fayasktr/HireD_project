import { useState } from 'react'
import { Link, useLocation, Outlet } from 'react-router-dom'
import {
  LayoutDashboard,
  Inbox,
  Truck,
  Users,
  UserPlus,
  Building2,
  CreditCard,
  FileText,
  BarChart3,
  ShieldCheck,
  KeyRound,
  LogOut,
  type LucideIcon,
} from 'lucide-react'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useLogout } from '@/Features/Auth/Hooks/UseLogout'
import { Modal, Button } from '@/Components/Ui'
import { ChangePasswordModal } from '@/Features/Auth/Components/ChangePasswordModal'
import { DASHBOARD, ORDERS, ADMINS, COMPANIES } from '@/Lib/Constants'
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
      { label: 'Ongoing Trips', icon: Truck, disabled: true },
      { label: 'Driver Directory', icon: Users, disabled: true },
      { label: 'Driver Onboarding', icon: UserPlus, disabled: true },
    ],
  },
  {
    title: 'MANAGEMENT',
    items: [
      { label: 'Companies', icon: Building2, path: COMPANIES },
      { label: 'Payroll Settings', icon: CreditCard, disabled: true },
      { label: 'Invoices & Statements', icon: FileText, disabled: true },
    ],
  },
  {
    title: 'REPORTS',
    items: [
      { label: 'Reports', icon: BarChart3, disabled: true },
    ],
  },
]

export function AppShell() {
  const location = useLocation()
  const admin = useAuthStore((state) => state.admin)
  const logoutMutation = useLogout()
  const [isChangePasswordOpen, setIsChangePasswordOpen] = useState(false)
  const [isSignOutModalOpen, setIsSignOutModalOpen] = useState(false)

  const navSections: NavSection[] = [
    ...baseNavSections,
    ...(admin?.isSuperAdmin
      ? [
          {
            title: 'ADMINISTRATION',
            items: [
              { label: 'Admin Management', icon: ShieldCheck, path: ADMINS },
            ],
          },
        ]
      : []),
  ]

  const initials = admin?.name
    ? admin.name
        .split(' ')
        .map((p) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'AD'

  return (
    <div className="min-h-screen bg-page flex font-sans">
      {/* Fixed Left Sidebar */}
      <aside className="fixed left-0 top-0 bottom-0 w-[260px] bg-surface border-r border-border flex flex-col justify-between z-20 select-none">
        {/* Top: Logo & Nav */}
        <div className="flex-1 flex flex-col min-h-0">
          {/* Logo Header */}
          <div className="h-16 px-6 flex items-center border-b border-border gap-2 shrink-0">
            <span className="text-xl font-bold tracking-tight text-text">
              Hire<span className="text-primary">D</span>
            </span>
            <span className="bg-primary/10 text-primary text-[10px] font-semibold tracking-wider px-2 py-0.5 rounded-full uppercase">
              OPS
            </span>
          </div>

          {/* Navigation Links */}
          <div className="flex-1 overflow-y-auto px-4 py-5 space-y-6">
            {navSections.map((section) => (
              <div key={section.title} className="space-y-1">
                <h4 className="px-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted mb-2">
                  {section.title}
                </h4>
                {section.items.map((item) => {
                  const Icon = item.icon
                  const isActive = item.path ? location.pathname === item.path : false

                  if (item.disabled || !item.path) {
                    return (
                      <div
                        key={item.label}
                        aria-disabled="true"
                        className="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium text-text-muted/50 cursor-not-allowed opacity-60"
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
                      className={cn(
                        'flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors',
                        isActive
                          ? 'bg-primary text-white shadow-xs'
                          : 'text-text-muted hover:bg-page hover:text-text'
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{item.label}</span>
                    </Link>
                  )
                })}
              </div>
            ))}
          </div>
        </div>

        {/* Pinned Bottom Profile & Actions */}
        <div className="p-4 border-t border-border shrink-0 bg-surface">
          <div className="flex items-center gap-3 px-2 py-2">
            <div className="h-9 w-9 rounded-full bg-primary/10 text-primary font-semibold flex items-center justify-center text-xs shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-text truncate">
                {admin?.name || 'Administrator'}
              </p>
              <p className="text-xs text-text-muted truncate">
                {admin?.email || 'admin@hired.com'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled
            title="Password change endpoint pending backend development"
            className="w-full mt-2 flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium text-text-muted/50 bg-page/40 cursor-not-allowed"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 shrink-0" />
              <span>Change password</span>
            </div>
            <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface border border-border text-text-muted/60">Soon</span>
          </button>

          <button
            type="button"
            onClick={() => setIsSignOutModalOpen(true)}
            className="w-full mt-1 flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-text-muted hover:text-danger-text hover:bg-danger-bg transition-colors cursor-pointer"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="ml-[260px] flex-1 min-h-screen overflow-y-auto">
        <Outlet />
      </main>

      <ChangePasswordModal
        isOpen={isChangePasswordOpen}
        onClose={() => setIsChangePasswordOpen(false)}
      />

      <Modal
        isOpen={isSignOutModalOpen}
        onClose={() => {
          if (!logoutMutation.isPending) {
            setIsSignOutModalOpen(false)
          }
        }}
        title="Sign Out Confirmation"
        description="Are you sure you want to sign out?"
      >
        <div className="space-y-4 pt-2">
          <p className="text-sm text-text-muted">
            You will need to sign in again to access the operations dashboard.
          </p>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsSignOutModalOpen(false)}
              disabled={logoutMutation.isPending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={() => {
                logoutMutation.mutate(undefined, {
                  onSettled: () => {
                    setIsSignOutModalOpen(false)
                  },
                })
              }}
              loading={logoutMutation.isPending}
            >
              Confirm Sign Out
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  )
}
