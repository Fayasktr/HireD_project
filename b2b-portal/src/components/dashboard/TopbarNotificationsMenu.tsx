import React, { useState, useRef, useEffect } from 'react';
import { Bell, Car, Plane, FileCheck } from 'lucide-react';

export interface NotificationItem {
  id: string;
  title: string;
  description: string;
  timeAgo: string;
  type: 'ride' | 'flight' | 'statement';
}

const DEFAULT_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: 'Chauffeur Assigned',
    description: 'Amit Sharma assigned to #TRP-8490 (Terminal 1)',
    timeAgo: '2 mins ago',
    type: 'ride',
  },
  {
    id: 'notif-2',
    title: 'Flight BA-118 Synced',
    description: 'Client delegation landed on schedule at BLR.',
    timeAgo: '14 mins ago',
    type: 'flight',
  },
  {
    id: 'notif-3',
    title: 'August Statement Verified',
    description: 'Two-person administrative audit verified ₹1,28,400.',
    timeAgo: '1 hour ago',
    type: 'statement',
  },
];

/**
 * Encapsulated Topbar Notifications Menu Component.
 * Follows Single Responsibility Principle (SRP).
 */
export const TopbarNotificationsMenu: React.FC = () => {
  const [showNotifications, setShowNotifications] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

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

  const renderIcon = (type: NotificationItem['type']) => {
    switch (type) {
      case 'ride':
        return (
          <div className="notification-icon-box bg-blue-50 text-blue-600">
            <Car size={14} />
          </div>
        );
      case 'flight':
        return (
          <div className="notification-icon-box bg-indigo-50 text-indigo-600">
            <Plane size={14} />
          </div>
        );
      case 'statement':
      default:
        return (
          <div className="notification-icon-box bg-emerald-50 text-emerald-600">
            <FileCheck size={14} />
          </div>
        );
    }
  };

  return (
    <div className={`relative ${showNotifications ? 'z-30' : ''}`} ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setShowNotifications((prev) => !prev)}
        className="btn-icon-topbar"
        aria-label={`${DEFAULT_NOTIFICATIONS.length} Unread Notifications`}
        aria-expanded={showNotifications}
      >
        <Bell size={18} />
        {DEFAULT_NOTIFICATIONS.length > 0 && (
          <span className="notification-count-badge">
            {DEFAULT_NOTIFICATIONS.length}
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
            <span className="notifications-dropdown-title">Operational Updates</span>
            <span className="notifications-dropdown-badge">
              {DEFAULT_NOTIFICATIONS.length} New
            </span>
          </div>

          <div className="notifications-list">
            {DEFAULT_NOTIFICATIONS.map((item) => (
              <div key={item.id} className="notification-item">
                {renderIcon(item.type)}
                <div>
                  <p className="notification-item-title">{item.title}</p>
                  <p className="notification-item-desc">{item.description}</p>
                  <span className="notification-item-time">{item.timeAgo}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
