import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Car,
  FileCheck,
  AlertTriangle,
  CheckCheck,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import {
  useCompanyNotifications,
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
} from '@/hooks/useNotifications';
import type { CompanyNotificationItem } from '@/services/notificationService';
import { ROUTES } from '@/routes/paths';

function formatRelativeTime(isoDate: string): string {
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDays = Math.floor(diffHr / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return new Date(isoDate).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
}

function resolveNotificationRoute(item: CompanyNotificationItem): string | null {
  const upperType = (item.type || '').toUpperCase();
  const orderId =
    typeof item.data?.orderId === 'string' && item.data.orderId.trim().length > 0
      ? item.data.orderId.trim()
      : null;
  const orderQuery = orderId ? `?orderId=${encodeURIComponent(orderId)}` : '';

  if (upperType.includes('CREDIT')) return ROUTES.DASHBOARD;
  if (upperType.includes('STATEMENT') || upperType.includes('INVOICE')) return ROUTES.INVOICES;
  if (upperType.includes('ACTIVE') || upperType.includes('ONGOING')) {
    return `${ROUTES.ACTIVE_TRIPS}${orderQuery}`;
  }
  if (upperType.includes('TRIP') || upperType.includes('ORDER') || upperType.includes('DRIVER')) {
    return `${ROUTES.MY_REQUESTS}${orderQuery}`;
  }
  return null;
}

/**
 * Live Topbar Notifications Menu Component backed by /api/v1/company/notifications.
 */
export const TopbarNotificationsMenu: React.FC = () => {
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState(false);
  const [filter, setFilter] = useState<'all' | 'unread'>('unread');
  const dropdownRef = useRef<HTMLDivElement>(null);

  const { data, isLoading, isError, refetch } = useCompanyNotifications(filter);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  const notifications = data?.notifications ?? [];
  const unreadCount = data?.unreadCount ?? 0;

  useEffect(() => {
    const handleOutsideInteraction = (e: MouseEvent | TouchEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
    };
    if (showNotifications) {
      document.addEventListener('mousedown', handleOutsideInteraction);
      document.addEventListener('touchstart', handleOutsideInteraction, { passive: true });
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideInteraction);
      document.removeEventListener('touchstart', handleOutsideInteraction);
    };
  }, [showNotifications]);

  const renderIcon = (type: string) => {
    const upper = (type || '').toUpperCase();
    if (upper.includes('CREDIT') || upper.includes('ALERT') || upper.includes('HOLD')) {
      return (
        <div className="notification-icon-box bg-amber-50 text-amber-600">
          <AlertTriangle size={14} />
        </div>
      );
    }
    if (upper.includes('STATEMENT') || upper.includes('INVOICE')) {
      return (
        <div className="notification-icon-box bg-emerald-50 text-emerald-600">
          <FileCheck size={14} />
        </div>
      );
    }
    if (upper.includes('TRIP') || upper.includes('ORDER') || upper.includes('DRIVER')) {
      return (
        <div className="notification-icon-box bg-blue-50 text-blue-600">
          <Car size={14} />
        </div>
      );
    }
    return (
      <div className="notification-icon-box bg-[#F3E8FA] text-[#6F2794]">
        <Bell size={14} />
      </div>
    );
  };

  const handleNotificationClick = (item: CompanyNotificationItem) => {
    const isRead = Boolean(item.isMarkAsRead || item.isRead);
    if (!isRead) {
      markRead.mutate(item.id);
    }
    const targetRoute = resolveNotificationRoute(item);
    if (targetRoute) {
      setShowNotifications(false);
      navigate(targetRoute);
    }
  };

  return (
    <div className={`relative ${showNotifications ? 'z-30' : ''}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setShowNotifications((prev) => !prev)}
        className="btn-icon-topbar"
        aria-label={
          unreadCount > 0 ? `${unreadCount} Unread Notifications` : 'Notifications'
        }
        aria-expanded={showNotifications}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="notification-count-badge">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {showNotifications && (
        <div
          className="notifications-dropdown-menu"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="notifications-dropdown-header">
            <div className="flex items-center gap-2">
              <span className="notifications-dropdown-title">Operational Updates</span>
              {unreadCount > 0 && (
                <span className="notifications-dropdown-badge">{unreadCount} New</span>
              )}
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllRead.mutate()}
                disabled={markAllRead.isPending}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6F2794] hover:text-[#5A1F7A] disabled:opacity-50 cursor-pointer"
              >
                <CheckCheck size={12} />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 px-4 py-2 border-b border-slate-100 bg-slate-50/60">
            {(['unread', 'all'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setFilter(tab)}
                className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                  filter === tab
                    ? 'bg-[#6F2794] text-white'
                    : 'text-slate-600 hover:bg-slate-200/60'
                }`}
              >
                {tab === 'all' ? 'All' : 'Unread'}
              </button>
            ))}
          </div>

          <div className="notifications-list">
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-slate-500">
                <Loader2 size={14} className="animate-spin text-[#6F2794]" />
                <span>Loading updates...</span>
              </div>
            ) : isError ? (
              <div className="flex flex-col items-center justify-center gap-2 py-6 px-4 text-center">
                <p className="text-xs text-slate-600">Unable to load notifications right now.</p>
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-200 bg-white text-[11px] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw size={11} />
                  <span>Retry</span>
                </button>
              </div>
            ) : notifications.length === 0 ? (
              <div className="py-8 px-4 text-center">
                <p className="text-xs font-semibold text-slate-700">
                  {filter === 'unread' ? 'No unread notifications' : "You're all caught up"}
                </p>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  Credit alerts, trip edits, and statement updates will appear here.
                </p>
              </div>
            ) : (
              notifications.map((item) => {
                const isRead = Boolean(item.isMarkAsRead || item.isRead);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNotificationClick(item)}
                    className={`notification-item w-full text-left cursor-pointer ${
                      !isRead ? 'bg-[#FBF8FD]' : ''
                    }`}
                  >
                    {renderIcon(item.type)}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <p className="notification-item-title">{item.title}</p>
                        {!isRead && (
                          <span
                            className="w-2 h-2 rounded-full bg-[#6F2794] shrink-0 mt-1"
                            aria-label="Unread"
                          />
                        )}
                      </div>
                      <p className="notification-item-desc">{item.body}</p>
                      <span className="notification-item-time">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};
