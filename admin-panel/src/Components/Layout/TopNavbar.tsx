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
} from 'lucide-react'
import type { AuthAdmin } from '@/Features/Auth/Types'

interface TopNavbarProps {
  admin: AuthAdmin | null
  onOpenChangePassword: () => void
  onOpenSignOut: () => void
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
  onOpenProfile,
}) => {
  const location = useLocation()
  const [isAccountOpen, setIsAccountOpen] = useState(false)
  const [isNotifOpen, setIsNotifOpen] = useState(false)
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS)

  const accountRef = useRef<HTMLDivElement>(null)
  const notifRef = useRef<HTMLDivElement>(null)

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

  const initials = admin?.name
    ? admin.name
        .split(' ')
        .map((p: string) => p[0])
        .join('')
        .slice(0, 2)
        .toUpperCase()
    : 'AD'

  const unreadCount = notifications.filter((n) => !n.read).length

  const handleMarkAllRead = () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }

  // Get current page friendly name
  const getPageInfo = () => {
    const path = location.pathname
    if (path.startsWith('/orders')) {
      return { title: 'Orders Inbox', icon: Inbox }
    }
    if (path.startsWith('/companies')) {
      return { title: 'Companies & Payouts', icon: Building2 }
    }
    if (path.startsWith('/admins')) {
      return { title: 'Admin Management', icon: ShieldCheck }
    }
    if (path.startsWith('/dashboard')) {
      return { title: 'Dashboard', icon: LayoutDashboard }
    }
    return { title: 'Operations', icon: LayoutDashboard }
  }

  const pageInfo = getPageInfo()
  const PageIcon = pageInfo.icon

  return (
    <header className="sticky top-0 z-20 h-16 bg-surface/90 backdrop-blur-md border-b border-border px-6 sm:px-8 flex items-center justify-between">
      {/* Left: Breadcrumb / Page Status */}
      <div className="flex items-center gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-page flex items-center justify-center text-text-muted border border-border">
          <PageIcon className="w-4 h-4" />
        </div>
        <div className="flex items-center gap-2 text-xs">
          <span className="text-text-muted font-medium">Operations</span>
          <span className="text-gray-300">/</span>
          <span className="font-bold text-text">{pageInfo.title}</span>
        </div>
      </div>

      {/* Right: Notifications & Account Dropdown */}
      <div className="flex items-center gap-3">
        {/* Global Notifications Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            aria-label="Notifications"
            onClick={() => {
              setIsNotifOpen((prev) => !prev)
              setIsAccountOpen(false)
            }}
            className="p-2 rounded-xl text-text-muted hover:text-text hover:bg-page transition-colors cursor-pointer relative"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
            )}
          </button>

          {isNotifOpen && (
            <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 rounded-2xl bg-surface border border-border shadow-lg p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="flex items-center justify-between pb-3 border-b border-border">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-text">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-primary border border-indigo-100">
                      {unreadCount} new
                    </span>
                  )}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={handleMarkAllRead}
                    className="text-xs text-primary hover:text-primary-hover font-medium cursor-pointer transition-colors"
                  >
                    Mark all read
                  </button>
                )}
              </div>

              <div className="divide-y divide-gray-100 max-h-72 overflow-y-auto mt-2">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className={`py-3 px-2 rounded-xl transition-colors ${
                      !n.read ? 'bg-indigo-50/30' : 'hover:bg-page/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-xs ${!n.read ? 'font-semibold text-text' : 'text-text-muted'}`}>
                        {n.title}
                      </p>
                      {!n.read && (
                        <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0 mt-1" />
                      )}
                    </div>
                    <span className="text-[10px] text-text-muted flex items-center gap-1 mt-1">
                      <Clock className="w-3 h-3 text-gray-400" />
                      {n.time}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* User Account Button & Dropdown */}
        <div className="relative" ref={accountRef}>
          <button
            type="button"
            aria-label="Account menu"
            onClick={() => {
              setIsAccountOpen((prev) => !prev)
              setIsNotifOpen(false)
            }}
            className="flex items-center gap-2.5 p-1.5 pl-2.5 rounded-xl hover:bg-page transition-colors cursor-pointer border border-transparent hover:border-border"
          >
            <div className="h-8 w-8 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-xs shrink-0">
              {initials}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-xs font-semibold text-text leading-tight truncate max-w-[120px]">
                {admin?.name || 'Administrator'}
              </p>
              <p className="text-[10px] text-text-muted leading-tight truncate max-w-[120px]">
                {admin?.isSuperAdmin ? 'Super Admin' : 'Admin'}
              </p>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-text-muted shrink-0" />
          </button>

          {isAccountOpen && (
            <div className="absolute right-0 top-full mt-2 w-72 rounded-2xl bg-surface border border-border shadow-lg py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              {/* Profile Card Header */}
              <div className="px-4 py-3 border-b border-border">
                <div className="flex items-center gap-3">
                  <div className="h-10 w-10 rounded-full bg-primary/10 text-primary font-bold flex items-center justify-center text-sm shrink-0">
                    {initials}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-text truncate">
                      {admin?.name || 'Administrator'}
                    </p>
                    <p className="text-xs text-text-muted truncate">
                      {admin?.email || 'admin@hired.com'}
                    </p>
                    <span className="inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-50 text-primary border border-indigo-100">
                      {admin?.isSuperAdmin ? 'Super Administrator' : 'Operations Admin'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Links */}
              <div className="p-1.5 space-y-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsAccountOpen(false)
                    onOpenProfile?.()
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-text hover:bg-page transition-colors cursor-pointer text-left"
                >
                  <User className="w-4 h-4 text-gray-500" />
                  <span>Account Details</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsAccountOpen(false)
                    onOpenChangePassword()
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-medium text-text hover:bg-page transition-colors cursor-pointer text-left"
                >
                  <KeyRound className="w-4 h-4 text-gray-500" />
                  <span>Change Password</span>
                </button>
              </div>

              {/* Sign Out Button */}
              <div className="border-t border-border p-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsAccountOpen(false)
                    onOpenSignOut()
                  }}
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
