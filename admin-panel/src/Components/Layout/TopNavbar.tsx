import React, { useState, useRef, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Bell,
  User,
  KeyRound,
  LogOut,
  ChevronDown,
  Clock,
  Menu,
  ShieldCheck,
} from 'lucide-react'
import type { AuthAdmin } from '@/Features/Auth/Types'
import { ROLE_PROFILES_METADATA, normalizeRole } from '@/Features/Auth/Utils/Permissions'
import { RegionSelector } from './RegionSelector'
import { PendingApprovalsQueue } from '@/Features/Approvals/Components/PendingApprovalsQueue'

interface TopNavbarProps {
  admin?: AuthAdmin | null
  onOpenChangePassword: () => void
  onOpenSignOut?: () => void
  onSignOutClick?: () => void
  onOpenProfile?: () => void
  onToggleMobileSidebar?: () => void
}

interface NotificationItem {
  id: string
  title: string
  time: string
  read: boolean
  type: 'order' | 'b2b' | 'system'
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = []

export const TopNavbar: React.FC<TopNavbarProps> = ({
  admin,
  onOpenChangePassword,
  onOpenSignOut,
  onSignOutClick,
  onOpenProfile,
  onToggleMobileSidebar,
}) => {
  const location = useLocation()
  const [isAccountOpen, setIsAccountOpen] = useState(false)
  const [isNotifOpen, setIsNotifOpen] = useState(false)
  const [isApprovalsOpen, setIsApprovalsOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS)

  const accountRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)

  const unreadCount = notifications.filter((n) => !n.read).length
  const isSuperAdmin = Boolean(
    admin?.isSuperAdmin || admin?.role === 'SUPER_ADMIN' || admin?.role === 'super_admin',
  )
  const roleProfile = React.useMemo(() => {
    if (isSuperAdmin) return ROLE_PROFILES_METADATA.SUPER_ADMIN
    const normalized = normalizeRole(admin?.role)
    return ROLE_PROFILES_METADATA[normalized] || ROLE_PROFILES_METADATA.ADMIN
  }, [isSuperAdmin, admin?.role])

  // Close dropdowns on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (accountRef.current && !accountRef.current.contains(event.target as Node)) {
        setIsAccountOpen(false)
      }
      if (notifRef.current && !notifRef.current.contains(event.target as Node)) {
        setIsNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const getPageTitle = (): string => {
    const p = location.pathname
    if (p.startsWith('/concerns') || p.startsWith('/trips/live') || p.startsWith('/live-monitor')) {
      return 'Concern Handling Desk'
    }
    if (p.startsWith('/orders')) {
      return 'Orders Inbox'
    }
    if (p.startsWith('/trips')) {
      return 'Trips Management'
    }
    if (p.startsWith('/driver-onboarding')) {
      return 'Driver Onboarding Desk'
    }
    if (p.startsWith('/drivers')) {
      return 'Driver Fleet Directory'
    }
    if (p.startsWith('/companies') || p.startsWith('/b2b-accounts')) {
      return 'Companies'
    }
    if (p.startsWith('/user-management')) {
      return 'User Management'
    }
    if (p.startsWith('/admin-management') || p.startsWith('/admins')) {
      return 'Admin Management'
    }
    if (p.startsWith('/payroll')) {
      return 'Commercial Payroll & Driver Settlement Desk'
    }
    if (p.startsWith('/invoices')) {
      return 'Invoices & Statements Desk'
    }
    if (p.startsWith('/profile')) {
      return 'Super Admin Profile'
    }
    if (p.startsWith('/reports')) {
      return 'Operational Reports & Analytics'
    }
    return 'Dashboard'
  }

  const pageTitle = getPageTitle()

  const markAllAsRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }

  const markAsRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? ({ ...n, read: true }) : n)))
  }

  const handleSignOut = () => {
    setIsAccountOpen(false)
    const fn = onOpenSignOut || onSignOutClick
    fn?.()
  }

  return (
    <header className="h-16 border-b border-border bg-surface px-3.5 sm:px-6 flex items-center justify-between sticky top-0 z-30 select-none">
      {/* Left: Mobile Menu Trigger & Route Title */}
      <div className="flex items-center gap-2 sm:gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onToggleMobileSidebar}
          aria-label="Open mobile navigation menu"
          className="lg:hidden p-2 -ml-1 rounded-xl text-foreground-muted hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="font-bold text-xs sm:text-sm text-foreground truncate max-w-[160px] xs:max-w-[220px] sm:max-w-xs md:max-w-md lg:max-w-none">
          {pageTitle}
        </h1>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Multi-Region Hub Selector */}
        <RegionSelector />

        {/* Pending Maker-Checker Approvals */}
        <button
          type="button"
          onClick={() => setIsApprovalsOpen(true)}
          aria-label="Pending Approvals"
          title="Pending Maker-Checker Approvals"
          className="p-2 rounded-xl border border-border text-foreground-muted hover:text-foreground hover:bg-surface-muted transition-colors relative cursor-pointer"
        >
          <ShieldCheck className="w-4 h-4 text-primary" />
          <span className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded-full bg-primary text-white text-[9px] font-bold">
            3
          </span>
        </button>

        {/* Notifications Dropdown */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setIsNotifOpen((prev) => !prev)}
            aria-label="Notifications"
            className="p-2 rounded-xl border border-border text-foreground-muted hover:text-foreground hover:bg-surface-muted transition-colors relative cursor-pointer"
          >
            <Bell className="w-4 h-4" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 mt-2 w-72 sm:w-80 max-w-[calc(100vw-2rem)] bg-surface border border-border rounded-2xl shadow-xl py-3 z-30 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-4 pb-2 border-b border-border flex items-center justify-between">
                <span className="text-xs font-bold text-foreground">Notifications</span>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={markAllAsRead}
                    className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto divide-y divide-border">
                {notifications.length === 0 ? (
                  <div className="py-6 text-center text-xs text-foreground-muted">
                    No notifications
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => markAsRead(n.id)}
                      className={`px-4 py-3 flex gap-3 text-left hover:bg-surface-muted transition-colors cursor-pointer ${
                        !n.read ? 'bg-primary/5' : ''
                      }`}
                    >
                      <div className="mt-0.5">
                        <Clock className="w-3.5 h-3.5 text-foreground-muted" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={`text-xs ${!n.read ? 'font-semibold text-foreground' : 'text-foreground-muted'}`}>
                          {n.title}
                        </p>
                        <span className="text-[10px] text-foreground-muted mt-1 block">
                          {n.time}
                        </span>
                      </div>
                      {!n.read && (
                        <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Admin Account Dropdown */}
        <div className="relative" ref={accountRef}>
          <button
            type="button"
            onClick={() => setIsAccountOpen((prev) => !prev)}
            aria-label="Account menu"
            className="flex items-center gap-2.5 p-1.5 pr-2.5 rounded-xl border border-border hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <div className="w-7 h-7 rounded-lg bg-primary/10 text-primary flex items-center justify-center font-bold text-xs">
              {admin?.name?.charAt(0).toUpperCase() || 'A'}
            </div>
            <div className="text-left hidden sm:block">
              <span className="text-xs font-bold text-foreground block leading-tight">
                {admin?.name || 'Administrator'}
              </span>
              <span className="text-[10px] text-foreground-muted block leading-tight">
                {roleProfile.label}
              </span>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-foreground-muted" />
          </button>

          {isAccountOpen && (
            <div className="absolute right-0 mt-2 w-56 bg-surface border border-border rounded-2xl shadow-xl py-1.5 z-30 animate-in fade-in slide-in-from-top-2 duration-150">
              {/* Header profile info */}
              <div className="px-4 py-2.5 border-b border-border">
                <p className="text-xs font-bold text-foreground truncate">
                  {admin?.name || 'Administrator'}
                </p>
                <p className="text-[11px] text-foreground-muted truncate">
                  {admin?.email || ''}
                </p>
                <span className="inline-block mt-1 text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                  {roleProfile.label}
                </span>
              </div>

              {/* Menu Actions */}
              <div className="p-1.5 space-y-0.5">
                {isSuperAdmin && onOpenProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setIsAccountOpen(false)
                      onOpenProfile()
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-surface-muted transition-colors cursor-pointer text-left"
                  >
                    <User className="w-4 h-4 text-foreground-muted" />
                    <span>My Profile</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setIsAccountOpen(false)
                    onOpenChangePassword()
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-foreground hover:bg-surface-muted transition-colors cursor-pointer text-left"
                >
                  <KeyRound className="w-4 h-4 text-foreground-muted" />
                  <span>Change Password</span>
                </button>
              </div>

              {/* Sign Out Button */}
              <div className="border-t border-border p-1.5">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer text-left"
                >
                  <LogOut className="w-4 h-4 text-rose-500" />
                  <span>Sign out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Pending Approvals Slide-Over Queue */}
      <PendingApprovalsQueue
        isOpen={isApprovalsOpen}
        onClose={() => setIsApprovalsOpen(false)}
      />
    </header>
  )
}

