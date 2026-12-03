import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Layers } from 'lucide-react';
import type { RequestStatus } from './myRequestsTypes';
import type { StatusCountsMap } from './StatusFilterTabs';
export type { StatusCountsMap };
import { ORDER_STATUS } from '../../constants/orderStatuses';
import { useAnimatedPresence } from '../../hooks/useAnimatedPresence';

export interface StatusFilterDropdownProps {
  selectedStatus: RequestStatus;
  onChange: (status: RequestStatus) => void;
  counts: StatusCountsMap;
  disabled?: boolean;
}

interface StatusOption {
  id: RequestStatus;
  label: string;
  countKey: keyof StatusCountsMap;
  dotColor?: 'amber' | 'blue' | 'purple' | 'teal' | 'emerald' | 'rose' | 'slate' | 'indigo';
  badgeTheme: 'all' | 'amber' | 'blue' | 'purple' | 'teal' | 'emerald' | 'rose' | 'slate' | 'indigo';
}

const STATUS_OPTIONS: StatusOption[] = [
  {
    id: 'ALL',
    label: 'All Statuses',
    countKey: 'all',
    badgeTheme: 'all',
  },
  {
    id: ORDER_STATUS.RECEIVED,
    label: 'Pending',
    countKey: 'received',
    dotColor: 'amber',
    badgeTheme: 'amber',
  },
  {
    id: ORDER_STATUS.HELD_FOR_CREDIT_APPROVAL,
    label: 'Credit Hold',
    countKey: 'heldForCreditApproval',
    dotColor: 'indigo',
    badgeTheme: 'indigo',
  },
  {
    id: ORDER_STATUS.ACCEPTED,
    label: 'Accepted',
    countKey: 'accepted',
    dotColor: 'blue',
    badgeTheme: 'blue',
  },
  {
    id: ORDER_STATUS.DRIVER_ASSIGNED,
    label: 'Driver Assigned',
    countKey: 'driverAssigned',
    dotColor: 'purple',
    badgeTheme: 'purple',
  },
  {
    id: ORDER_STATUS.ONGOING,
    label: 'Ongoing',
    countKey: 'ongoing',
    dotColor: 'teal',
    badgeTheme: 'teal',
  },
  {
    id: ORDER_STATUS.REJECTED,
    label: 'Rejected',
    countKey: 'rejected',
    dotColor: 'rose',
    badgeTheme: 'rose',
  },
  {
    id: ORDER_STATUS.CANCELLED,
    label: 'Cancelled',
    countKey: 'cancelled',
    dotColor: 'slate',
    badgeTheme: 'slate',
  },
  {
    id: ORDER_STATUS.COMPLETED,
    label: 'Completed',
    countKey: 'completed',
    dotColor: 'emerald',
    badgeTheme: 'emerald',
  },
];

/**
 * StatusFilterDropdown
 * Compact, professional status selector placed directly inside the toolbar.
 * Eliminates the wide horizontal tab bar, saving vertical and horizontal space.
 * Follows SOLID Principles:
 * - SRP: Exclusively handles the status filter dropdown menu and selection.
 * - OCP: Adding new status filters requires only extending STATUS_OPTIONS.
 * - LSP: Provides standard dropdown accessible listbox behavior.
 * - ISP: Exposes only selectedStatus, onChange, and counts.
 * - DIP: Decoupled from page queries; relies purely on callback abstractions.
 */
export const StatusFilterDropdown: React.FC<StatusFilterDropdownProps> = ({
  selectedStatus,
  onChange,
  counts,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { shouldRender: shouldRenderMenu, isClosing: isClosingMenu } = useAnimatedPresence(
    isOpen,
    280
  );

  // Close when clicking outside
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsOpen(false);
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const activeOption =
    STATUS_OPTIONS.find((opt) => opt.id === selectedStatus) ||
    (selectedStatus === 'PENDING_REVIEW'
      ? STATUS_OPTIONS.find((opt) => opt.id === ORDER_STATUS.RECEIVED)
      : selectedStatus === 'IN_PROGRESS'
        ? STATUS_OPTIONS.find((opt) => opt.id === ORDER_STATUS.ACCEPTED)
        : null) ||
    STATUS_OPTIONS[0];
  const activeCount = counts[activeOption.countKey] ?? 0;
  const isFiltered = selectedStatus !== 'ALL';

  return (
    <div className="relative inline-block text-left" ref={containerRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        className={`btn-toolbar-control ${isFiltered
            ? 'border-[#6F2794] text-[#6F2794] bg-[#F3E8FA]/60 font-semibold shadow-2xs'
            : ''
          }`}
        title={`Filter by status (currently: ${activeOption.label})`}
      >
        {activeOption.dotColor ? (
          <span
            className={`tab-status-dot dot-${activeOption.dotColor} shrink-0`}
            aria-hidden="true"
          />
        ) : (
          <Layers size={13} className="text-slate-500 shrink-0" />
        )}

        <span className="truncate min-w-0">
          {activeOption.label}
        </span>

        {/* Count Badge */}
        <span
          className={`tab-count-badge shrink-0 ${isFiltered ? `badge-${activeOption.badgeTheme} active-badge` : 'badge-all'
            } ${activeCount === 0 ? 'zero-count' : ''}`}
        >
          {activeCount}
        </span>

        <ChevronDown
          size={13}
          className={`text-slate-400 transition-transform duration-300 ease-in-out shrink-0 ${isOpen ? 'rotate-180 text-[#6F2794]' : ''
            }`}
        />
      </button>

      {/* Popover Dropdown Menu */}
      {shouldRenderMenu && (
        <div
          role="listbox"
          aria-label="Filter requests by status"
          className={`absolute left-0 sm:right-0 sm:left-auto mt-1.5 w-48 rounded-xl bg-white border border-slate-200 shadow-xl py-1 z-40 focus:outline-none ${isClosingMenu ? 'status-dropdown-menu-closing' : 'status-dropdown-menu-open'
            }`}
        >
          <div className="space-y-0.5 px-1">
            {STATUS_OPTIONS.map((opt) => {
              const isSelected = selectedStatus === opt.id;
              const count = counts[opt.countKey] ?? 0;

              return (
                <button
                  key={opt.id}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => {
                    onChange(opt.id);
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-2.5 py-2 rounded-lg text-xs transition cursor-pointer text-left ${isSelected
                      ? 'bg-[#F3E8FA] text-[#6F2794] font-semibold'
                      : 'text-slate-700 hover:bg-slate-100/80 hover:text-slate-900'
                    }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    {opt.dotColor ? (
                      <span
                        className={`tab-status-dot dot-${opt.dotColor} shrink-0`}
                        aria-hidden="true"
                      />
                    ) : (
                      <Layers size={13} className="text-slate-400 shrink-0" />
                    )}
                    <span className="truncate">{opt.label}</span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`tab-count-badge badge-${opt.badgeTheme} ${isSelected ? 'active-badge' : ''
                        } ${count === 0 ? 'zero-count' : ''}`}
                    >
                      {count}
                    </span>
                    <span className="w-3.5 flex items-center justify-center">
                      {isSelected && <Check size={13} className="text-[#6F2794] stroke-[2.5]" />}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default StatusFilterDropdown;
