import { LIVE_MONITOR } from '@/Lib/Constants'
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
  Gauge,
  Loader2,
} from 'lucide-react'
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '../Hooks/useNotifications'
import { formatRelativeTime } from '../Utils/formatRelativeTime'
import { QueryErrorState } from '@/Components/Ui/QueryErrorState'
import {
  deduplicateNotifications,
  getMatchingNotificationIds,
} from '../Utils/deduplicateNotifications'
import type { NotificationItem } from '../Types'

export const NotificationDropdown: React.FC = () => {
  const navigate = useNavigate()
  const [isOpen, setIsOpen] = useState(false)
  const [activeTab, setActiveTab] = useState<'ALL' | 'UNREAD'>('UNREAD')
  const dropdownRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  // Fetch staff notifications for logged-in admin (no all: true to prevent cross-admin duplicate leakage)
  const { data, isLoading, isError, refetch } = useNotifications({ limit: 50 })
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
        triggerRef.current?.focus()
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
      navigate(LIVE_MONITOR)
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
    if (upper.includes('CONCERN') || upper.includes('ALERT')) {
      return <AlertCircle className="size-4 text-rose-600" />
    }
    if (upper.includes('ODOMETER')) {
      return <Gauge className="size-4 text-amber-600" />
    }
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
    return <Clock className="w-4 h-4 text-foreground-muted" />
  }

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Bell Trigger Button */}
      <button
        ref={triggerRef}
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
          className="fixed inset-x-3 top-16 z-30 flex max-h-[min(28rem,calc(100dvh-5rem))] flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xl animate-in fade-in slide-in-from-top-2 duration-150 sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-2 sm:w-96"
        >
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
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
          <div className="flex shrink-0 items-center gap-1.5 border-b border-border/60 px-4 py-2">
            <button
              type="button"
              onClick={() => setActiveTab('UNREAD')}
              aria-pressed={activeTab === 'UNREAD'}
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'UNREAD'
                  ? 'bg-primary text-white'
                  : 'text-foreground-muted hover:text-foreground hover:bg-surface-muted'
              }`}
            >
              Unread ({unreadCount})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('ALL')}
              aria-pressed={activeTab === 'ALL'}
              className={`text-[11px] font-semibold px-2.5 py-1 rounded-lg transition-colors cursor-pointer ${
                activeTab === 'ALL'
                  ? 'bg-primary text-white'
                  : 'text-foreground-muted hover:text-foreground hover:bg-surface-muted'
              }`}
            >
              All ({allNotifications.length})
            </button>
          </div>

          {/* Notifications List */}
          <div className="min-h-0 divide-y divide-border overflow-y-auto overscroll-contain [scrollbar-width:thin]">
            {isError ? (
              <QueryErrorState
                compact
                title="Failed to load notifications"
                message="Could not fetch recent alerts."
                onRetry={() => void refetch()}
              />
            ) : isLoading ? (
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
                  <button
                    key={n.id}
                    type="button"
                    data-testid={`notification-item-${n.id}`}
                    onClick={() => handleNotificationClick(n)}
                    className={`group flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-muted focus-visible:bg-surface-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary ${
                      isUnread ? 'bg-primary/5' : ''
                    }`}
                  >
                    <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg border border-border/80 bg-surface-muted transition-colors group-hover:border-primary/20">
                      {renderTypeIcon(n.type)}
                    </span>

                    <span className="min-w-0 flex-1">
                      <span
                        className={`block text-sm wrap-anywhere ${
                          isUnread ? 'font-bold text-foreground' : 'font-medium text-foreground-muted'
                        }`}
                      >
                        {n.title}
                      </span>
                      {n.body && (
                        <span className="mt-0.5 block text-xs wrap-anywhere text-foreground-muted">
                          {n.body}
                        </span>
                      )}
                      <time dateTime={n.createdAt} className="mt-1 block text-[11px] text-foreground-muted">
                        {formatRelativeTime(n.createdAt)}
                      </time>
                    </span>

                    {isUnread && (
                      <span className="mt-1.5 size-2 shrink-0 rounded-full bg-primary">
                        <span className="sr-only">Unread</span>
                      </span>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </div>
      )}
    </div>
  )
}
