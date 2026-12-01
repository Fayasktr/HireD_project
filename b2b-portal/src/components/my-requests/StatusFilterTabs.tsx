import React from 'react';
import type { RequestStatus } from './myRequestsTypes';

/**
 * Interface mapping for status count badges.
 */
export interface StatusCountsMap {
  all: number;
  received: number;
  heldForCreditApproval?: number;
  accepted: number;
  driverAssigned: number;
  ongoing: number;
  rejected: number;
  cancelled: number;
  completed: number;
  pendingReview?: number;
  inProgress?: number;
}

export interface StatusFilterTabsProps {
  selectedTab: RequestStatus;
  onTabChange: (tab: RequestStatus) => void;
  counts: StatusCountsMap;
}

interface TabDefinition {
  id: RequestStatus;
  label: string;
  countKey: keyof StatusCountsMap;
  dotColor?: 'amber' | 'blue' | 'purple' | 'teal' | 'emerald' | 'rose' | 'slate' | 'indigo';
  badgeTheme: 'all' | 'amber' | 'blue' | 'purple' | 'teal' | 'emerald' | 'rose' | 'slate' | 'indigo';
}

/**
 * Standard lifecycle order for enterprise transportation requests:
 * All Statuses -> Received -> Accepted -> Driver Assigned -> Ongoing -> Rejected -> Cancelled -> Completed
 */
const STATUS_TABS_CONFIG: TabDefinition[] = [
  {
    id: 'ALL',
    label: 'All Statuses',
    countKey: 'all',
    badgeTheme: 'all',
  },
  {
    id: 'RECEIVED',
    label: 'Received',
    countKey: 'received',
    dotColor: 'amber',
    badgeTheme: 'amber',
  },
  {
    id: 'HELD_FOR_CREDIT_APPROVAL',
    label: 'Credit Hold',
    countKey: 'heldForCreditApproval',
    dotColor: 'indigo',
    badgeTheme: 'indigo',
  },
  {
    id: 'ACCEPTED',
    label: 'Accepted',
    countKey: 'accepted',
    dotColor: 'blue',
    badgeTheme: 'blue',
  },
  {
    id: 'DRIVER_ASSIGNED',
    label: 'Driver Assigned',
    countKey: 'driverAssigned',
    dotColor: 'purple',
    badgeTheme: 'purple',
  },
  {
    id: 'ONGOING',
    label: 'Ongoing',
    countKey: 'ongoing',
    dotColor: 'teal',
    badgeTheme: 'teal',
  },
  {
    id: 'REJECTED',
    label: 'Rejected',
    countKey: 'rejected',
    dotColor: 'rose',
    badgeTheme: 'rose',
  },
  {
    id: 'CANCELLED',
    label: 'Cancelled',
    countKey: 'cancelled',
    dotColor: 'slate',
    badgeTheme: 'slate',
  },
  {
    id: 'COMPLETED',
    label: 'Completed',
    countKey: 'completed',
    dotColor: 'emerald',
    badgeTheme: 'emerald',
  },
];

/**
 * StatusFilterTabs
 * Professional, standard underline tab navigation bar for My Requests page.
 * Follows SOLID Principles:
 * - SRP: Exclusively handles rendering and accessible interaction of the status filter tabs.
 * - OCP: Adding new lifecycle tabs requires only extending STATUS_TABS_CONFIG.
 * - ISP: Exposes only selectedTab, onTabChange, and counts map.
 */
export const StatusFilterTabs: React.FC<StatusFilterTabsProps> = ({
  selectedTab,
  onTabChange,
  counts,
}) => {
  return (
    <nav
      className="requests-status-tabs-container"
      role="tablist"
      aria-label="Filter requests by status"
    >
      {STATUS_TABS_CONFIG.map((tab) => {
        const isActive = selectedTab === tab.id;
        const count = counts[tab.countKey] ?? 0;

        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            className={`requests-status-tab-btn ${isActive ? 'active' : ''}`}
            onClick={() => onTabChange(tab.id)}
          >
            {tab.dotColor && (
              <span
                className={`tab-status-dot dot-${tab.dotColor}${isActive && tab.dotColor === 'blue' ? ' pulse' : ''
                  }`}
                aria-hidden="true"
              />
            )}
            <span className="tab-label-text">{tab.label}</span>
            <span
              className={`tab-count-badge badge-${tab.badgeTheme}${isActive ? ' active-badge' : ''
                }${count === 0 ? ' zero-count' : ''}`}
            >
              {count}
            </span>
          </button>
        );
      })}
    </nav>
  );
};

export default StatusFilterTabs;
