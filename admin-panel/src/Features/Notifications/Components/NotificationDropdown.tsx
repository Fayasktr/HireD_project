import React, { useState, useRef, useEffect, useMemo } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  Bell,
  CheckCircle2,
  Clock,
  Calendar,
  Car,
  UserCheck,
  FileText,
  AlertCircle,
  Loader2,
} from 'lucide-react'
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '../Hooks/useNotifications'
import { formatRelativeTime } from '../Utils/formatRelativeTime'
import {
  deduplicateNotifications,
  getMatchingNotificationIds,
} from '../Utils/deduplicateNotifications'
import type { NotificationItem } from '../Types'

export const NotificationDropdown: React.FC = () => {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'ALL' | 'UNREAD'>('ALL')
  const dropdownRef = useRef<HTMLDivElement>(null)

  // Fetch staff notifications for logged-in admin (no all: true to prevent cross-admin duplicate leakage)
  const { data, isLoading } = useNotifications({ limit: 50 })
  const markReadMutation = useMarkNotificationRead()
  const markAllReadMutation = useMarkAllNotificationsRead()

  const rawNotifications = useMemo(() => data?.notifications || [], [data?.notifications])
  const allNotifications = useMemo(() => deduplicateNotifications(rawNotifications), [rawNotifications])
  const unreadCount = useMemo(
    () => allNotifications.filter((n) => !n.isMarkAsRead && !n.isRead).length,
    [allNotifications]
  )

  const displayedNotifications = activeTab === 'UNREAD'
    ? allNotifications.filter((n) => !n.isMarkAsRead && !n.isRead)
    : allNotifications

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsOpen(false)
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      document.addEventListener('keydown', handleKeyDown)
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen])

  const handleNotificationClick = (item: NotificationItem) => {
    const isUnread = !item.isMarkAsRead && !item.isRead
    if (isUnread) {
      const matchingIds = getMatchingNotificationIds(rawNotifications, item)
      markReadMutation.mutate(matchingIds)
    }

    // Optional contextual navigation
    if (item.data?.approvalId) {
      navigate(`/approvals?approval=${encodeURIComponent(String(item.data.approvalId))}`)
      setIsOpen(false)
    } else if (item.data?.concernId) {
      navigate('/concerns')
      setIsOpen(false)
    } else if (item.data?.leaveRequestId) {
      navigate('/drivers?tab=availability')
      setIsOpen(false)
    } else if (item.type === 'ODOMETER_REVIEW_ESCALATED' && item.data?.tripId) {
      navigate(`/trips/${encodeURIComponent(String(item.data.tripId))}`)
      setIsOpen(false)
    } else if (item.data?.tripId || item.data?.tripCode) {
      navigate('/trips')
      setIsOpen(false)
    } else if (item.data?.driverId) {
      navigate('/driver-onboarding')
      setIsOpen(false)
    } else if (item.data?.orderId) {
      navigate('/orders')
      setIsOpen(false)
    }
  }

  const handleMarkAllRead = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (unreadCount > 0 && !markAllReadMutation.isPending) {
      markAllReadMutation.mutate()
    }
  }

  const renderTypeIcon = (type: string) => {
    const upper = type.toUpperCase()
    if (upper.includes('LEAVE')) {
      return <Calendar className="w-4 h-4 text-amber-600" />
    }
    if (upper.includes('TRIP')) {
      return <Car className="w-4 h-4 text-emerald-600" />
    }
    if (upper.includes('DRIVER') || upper.includes('ONBOARDING')) {
      return <UserCheck className="w-4 h-4 text-indigo-600" />
    }
    if (upper.includes('ORDER')) {
      return <FileText className="w-4 h-4 text-primary" />
    }
    if (upper.includes('ALERT') || upper.includes('CONCERN')) {
      return <AlertCircle className="w-4 h-4 text-rose-600" />
    }
    return <Clock className="w-4 h-4 text-foreground-muted" />
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label="Notifications"
        aria-expanded={isOpen}
        className="p-2 rounded-xl border border-border text-foreground-muted hover:text-foreground hover:bg-surface-muted transition-colors relative cursor-pointer"
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-badge"
            className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[9px] font-bold shadow-2xs animate-in zoom-in-50 duration-150"
          >
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div
          data-testid="notification-dropdown-menu"
          className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-surface border border-border rounded-2xl shadow-xl py-3 z-30 animate-in fade-in slide-in-from-top-2 duration-150"
        >
          {/* Header */}
          <div className="px-4 pb-2.5 border-b border-border flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-foreground">Notifications</span>
              {unreadCount > 0 && (
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-primary/10 text-primary">
                  {unreadCount} unread
                </span>
              )}
            </div>

            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                disabled={markAllReadMutation.isPending}
                className="text-[11px] font-medium text-primary hover:underline cursor-pointer disabled:opacity-50"
              >
                {markAllReadMutation.isPending ? 'Marking...' : 'Mark all read'}
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="px-4 py-2 border-b border-border/60 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setActiveTab('ALL')}
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'ALL'
                  ? 'bg-primary text-white'
                  : 'text-foreground-muted hover:text-foreground hover:bg-surface-muted'
              }`}
            >
              All ({allNotifications.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('UNREAD')}
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'UNREAD'
                  ? 'bg-primary text-white'
                  : 'text-foreground-muted hover:text-foreground hover:bg-surface-muted'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>

          {/* Notifications List */}
          <div className="max-h-80 overflow-y-auto divide-y divide-border">
            {isLoading ? (
              <div className="py-8 text-center text-xs text-foreground-muted flex flex-col items-center justify-center gap-2">
                <Loader2 className="w-5 h-5 text-primary animate-spin" />
                <span>Loading notifications...</span>
              </div>
            ) : displayedNotifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-foreground-muted flex flex-col items-center justify-center px-4">
                <CheckCircle2 className="w-7 h-7 text-emerald-500 mb-1.5" />
                <span className="font-semibold text-foreground">
                  {activeTab === 'UNREAD' ? 'No unread notifications' : 'No notifications'}
                </span>
                <p className="text-[11px] text-foreground-muted mt-0.5">
                  {activeTab === 'UNREAD'
                    ? 'All current alerts have been read.'
                    : "You're all caught up with platform updates!"}
                </p>
              </div>
            ) : (
              displayedNotifications.map((n) => {
                const isUnread = !n.isMarkAsRead && !n.isRead
                return (
                  <div
                    key={n.id}
                    data-testid={`notification-item-${n.id}`}
                    onClick={() => handleNotificationClick(n)}
                    className={`px-4 py-3 flex gap-3 text-left hover:bg-surface-muted transition-colors cursor-pointer group ${
                      isUnread ? 'bg-primary/5' : ''
                    }`}
                  >
                    <div className="mt-0.5 shrink-0 p-1.5 rounded-lg bg-surface-muted border border-border/80 group-hover:border-primary/20 transition-colors">
                      {renderTypeIcon(n.type)}
                    </div>

                    <div className="flex-1 min-w-0">
                      <p
                        className={`text-xs ${
                          isUnread ? 'font-bold text-foreground' : 'font-medium text-foreground-muted'
                        }`}
                      >
                        {n.title}
                      </p>
                      {n.body && (
                        <p className="text-[11px] text-foreground-muted line-clamp-2 mt-0.5">
                          {n.body}
                        </p>
                      )}
                      <span className="text-[10px] text-foreground-muted/80 mt-1 block font-mono">
                        {formatRelativeTime(n.createdAt)}
                      </span>
                    </div>

                    {isUnread && (
                      <div className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" title="Unread" />
                    )}
                  </div>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
