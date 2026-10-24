import React, { useState, useRef, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import {
  Bell,
  User,
  KeyRound,
  LogOut,
  ChevronDown,
  Clock,
  ShieldCheck,
  Building2,
  Inbox,
  LayoutDashboard,
  CreditCard,
  Truck,
} from 'lucide-react'
import type { AuthAdmin } from '@/Features/Auth/Types'

interface TopNavbarProps {
  admin?: AuthAdmin | null
  onOpenChangePassword: () => void
  onOpenSignOut?: () => void
  onSignOutClick?: () => void
  onOpenProfile?: () => void
}

interface NotificationItem {
  id: string
  title: string
  time: string
  read: boolean
  type: 'order' | 'b2b' | 'system'
}

const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'New order ORD-261020-0012 awaiting commercial quote',
    time: '10m ago',
    read: false,
    type: 'order',
  },
  {
    id: 'notif-2',
    title: 'Driver Arun Kumar assigned to trip ORD-261020-0014',
    time: '45m ago',
    read: false,
    type: 'order',
  },
  {
    id: 'notif-3',
    title: 'Kochi Logistics Hub profile updated by SPOC',
    time: '2h ago',
    read: true,
    type: 'b2b',
  },
]

export const TopNavbar: React.FC<TopNavbarProps> = ({
  admin,
  onOpenChangePassword,
  onOpenSignOut,
  onSignOutClick,
  onOpenProfile,
}) => {
  const location = useLocation()
  const [isAccountOpen, setIsAccountOpen] = useState(false)
  const [isNotifOpen, setIsNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS)

  const accountRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)

  const unreadCount = notifications.filter((n) => !n.read).length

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

  const getPageInfo = () => {
    const p = location.pathname
    if (p.startsWith('/orders')) {
      return { title: 'Orders Inbox', icon: Inbox }
    }
    if (p.startsWith('/trips')) {
      return { title: 'Trips Management', icon: Truck }
    }
    if (p.startsWith('/drivers')) {
      return { title: 'Driver Directory', icon: User }
    }
    if (p.startsWith('/driver-onboarding')) {
      return { title: 'Driver Onboarding Queue', icon: User }
    }
    if (p.startsWith('/companies') || p.startsWith('/b2b-accounts')) {
      return { title: 'Companies & Payouts', icon: Building2 }
    }
    if (p.startsWith('/admin-management') || p.startsWith('/admins')) {
      return { title: 'Admin Directory', icon: ShieldCheck }
    }
    if (p.startsWith('/payroll')) {
      return { title: 'Payroll Settings & Settlements', icon: CreditCard }
    }
    return { title: 'Operations Dashboard', icon: LayoutDashboard }
  }

  const pageInfo = getPageInfo()
  const PageIcon = pageInfo.icon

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
    <header className="h-16 border-b border-border bg-surface px-6 flex items-center justify-between sticky top-0 z-10 select-none">
      {/* Left: Route Title & Section Breadcrumb */}
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-surface-muted flex items-center justify-center text-foreground border border-border">
          <PageIcon className="w-4 h-4 text-primary" />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-foreground-muted font-medium">Operations</span>
          <span className="text-foreground-muted/40">/</span>
          <span className="font-bold text-foreground">{pageInfo.title}</span>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3">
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
            <div className="absolute right-0 mt-2 w-80 bg-surface border border-border rounded-2xl shadow-xl py-3 z-30 animate-in fade-in slide-in-from-top-2 duration-150">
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
                {admin?.name || 'Admin'}
              </span>
              <span className="text-[10px] text-foreground-muted block leading-tight">
                {admin?.isSuperAdmin ? 'Super Admin' : 'Admin'}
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
                  {admin?.email || 'admin@hired.com'}
                </p>
                <span className="inline-block mt-1 text-[9px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                  {admin?.isSuperAdmin ? 'Super Admin' : 'Admin'}
                </span>
              </div>

              {/* Menu Actions */}
              <div className="p-1.5 space-y-0.5">
                {onOpenProfile && (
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
    </header>
  )
}
