import React, { useState, useEffect } from 'react';
import {
  X,
  SlidersHorizontal,
  Clock,
  RotateCcw,
  Check,
  Calendar,
  ArrowUpDown,
  Hash,
  Navigation,
} from 'lucide-react';
import { ACTIVE_TRIP_STAGE } from '../../constants/orderStatuses';

export interface ActiveTripsFilters {
  status: 'ALL' | 'IN_TRANSIT' | 'DRIVER_ARRIVING';
  dateMode: 'all' | 'today' | 'custom';
  customDate: string;
  sortBy: 'latest' | 'eta' | 'distance';
  pageSize: number;
}

export interface ActiveTripsFilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  filters: ActiveTripsFilters;
  onApplyFilters: (newFilters: ActiveTripsFilters) => void;
  onResetFilters: () => void;
  totalCount: number;
  filteredCount: number;
}

export const ActiveTripsFilterDrawer: React.FC<ActiveTripsFilterDrawerProps> = ({
  isOpen,
  onClose,
  filters,
  onApplyFilters,
  onResetFilters,
  totalCount,
  filteredCount,
}) => {
  // Local staged/draft state for filters inside drawer
  const [draftFilters, setDraftFilters] = useState<ActiveTripsFilters>(filters);

  // Synchronize draft state when isOpen changes or filters update
  useEffect(() => {
    if (isOpen) {
      setDraftFilters(filters);
    }
  }, [isOpen, filters]);

  // Handle ESC key to close
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const countActiveDrafts = (): number => {
    let count = 0;
    if (draftFilters.status !== 'ALL') count++;
    if (draftFilters.dateMode !== 'all') count++;
    if (draftFilters.sortBy !== 'latest') count++;
    if (draftFilters.pageSize !== 10) count++;
    return count;
  };

  const handleApply = () => {
    onApplyFilters(draftFilters);
    onClose();
  };

  const handleReset = () => {
    const cleared: ActiveTripsFilters = {
      status: 'ALL',
      dateMode: 'all',
      customDate: '',
      sortBy: 'latest',
      pageSize: 10,
    };
    setDraftFilters(cleared);
    onResetFilters();
  };

  const activeCount = countActiveDrafts();

  return (
    <div
      className="fleet-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="active-trips-filter-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fleet-drawer-panel active-trips-filter-drawer">
        {/* Header */}
        <div className="fleet-drawer-header">
          <div className="fleet-drawer-header-left">
            <div className="fleet-drawer-header-icon">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="active-trips-filter-title" className="fleet-drawer-title">
                  Filter Active Trips
                </h2>
                {activeCount > 0 && (
                  <span className="fleet-drawer-badge">
                    {activeCount} active
                  </span>
                )}
              </div>
              <p className="fleet-drawer-subtitle">
                Refine ongoing fleet journeys by status, date, and priority
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="fleet-modal-close-btn"
            aria-label="Close filter drawer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="fleet-drawer-body">
          {/* Section 1: Trip Status */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <span>Trip Status</span>
              {draftFilters.status !== 'ALL' && (
                <button
                  type="button"
                  onClick={() => setDraftFilters((prev) => ({ ...prev, status: 'ALL' }))}
                  className="fleet-filter-clear-link"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="fleet-filter-options-grid grid-cols-3">
              {[
                { value: 'ALL', label: 'All Active' },
                { value: ACTIVE_TRIP_STAGE.IN_TRANSIT, label: 'In Transit', icon: Navigation, dotColor: '#10B981' },
                { value: ACTIVE_TRIP_STAGE.DRIVER_ARRIVING, label: 'Driver Arriving', icon: Clock, dotColor: '#6F2794' },
              ].map((opt) => {
                const isSelected = draftFilters.status === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setDraftFilters((prev) => ({
                        ...prev,
                        status: opt.value as ActiveTripsFilters['status'],
                      }))
                    }
                    className={`fleet-filter-tile ${isSelected ? 'active' : ''}`}
                  >
                    <div className="flex items-center gap-1.5">
                      {opt.dotColor && (
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: opt.dotColor }}
                        />
                      )}
                      <span className="truncate">{opt.label}</span>
                    </div>
                    {isSelected && <Check size={14} className="text-[#6F2794] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Section 2: Date Window */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <span>Date Window</span>
              {draftFilters.dateMode !== 'all' && (
                <button
                  type="button"
                  onClick={() =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      dateMode: 'all',
                      customDate: '',
                    }))
                  }
                  className="fleet-filter-clear-link"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'all', label: 'All Dates' },
                { value: 'today', label: 'Today Only' },
                { value: 'custom', label: 'Custom Date' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      dateMode: opt.value as ActiveTripsFilters['dateMode'],
                    }))
                  }
                  className={`fleet-filter-tile ${
                    draftFilters.dateMode === opt.value ? 'active' : ''
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <Calendar size={13} className="text-slate-500" />
                    <span>{opt.label}</span>
                  </div>
                  {draftFilters.dateMode === opt.value && (
                    <Check size={14} className="text-[#6F2794]" />
                  )}
                </button>
              ))}
            </div>

            {draftFilters.dateMode === 'custom' && (
              <div className="mt-2.5">
                <input
                  type="date"
                  value={draftFilters.customDate}
                  onChange={(e) =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      customDate: e.target.value,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg outline-none focus:border-[#6F2794] text-slate-800"
                />
              </div>
            )}
          </div>

          {/* Section 3: Sort Priority */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <span>Sort Trips By</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { value: 'latest', label: 'Latest Update' },
                { value: 'eta', label: 'Estimated Time' },
                { value: 'distance', label: 'Distance' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      sortBy: opt.value as ActiveTripsFilters['sortBy'],
                    }))
                  }
                  className={`fleet-filter-tile ${
                    draftFilters.sortBy === opt.value ? 'active' : ''
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <ArrowUpDown size={12} className="text-slate-500" />
                    <span className="truncate">{opt.label}</span>
                  </div>
                  {draftFilters.sortBy === opt.value && (
                    <Check size={14} className="text-[#6F2794]" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Section 4: Results Per Page (Pagination Density) */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <span>Trips Per Page</span>
            </div>
            <div className="grid grid-cols-4 gap-2">
              {[5, 10, 20, 50].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setDraftFilters((prev) => ({ ...prev, pageSize: size }))}
                  className={`fleet-filter-tile justify-center ${
                    draftFilters.pageSize === size ? 'active' : ''
                  }`}
                >
                  <Hash size={12} className="text-slate-400 mr-1" />
                  <span>{size}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="fleet-drawer-footer">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>
              Showing {filteredCount} of {totalCount} active trips
            </span>
            {activeCount > 0 && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-rose-600 font-semibold cursor-pointer transition"
              >
                <RotateCcw size={12} />
                <span>Reset all</span>
              </button>
            )}
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="fleet-drawer-reset-btn flex-1"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="fleet-drawer-apply-btn flex-1"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ActiveTripsFilterDrawer;
