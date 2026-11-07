import React, { useState, useEffect } from 'react';
import {
  X,
  SlidersHorizontal,
  Calendar,
  RotateCcw,
  Check,
  Hash,
} from 'lucide-react';
import type { TripHistoryFilters, TripHistoryViewMode } from './tripHistoryTypes';

export interface TripHistoryFilterDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  filters: TripHistoryFilters;
  onApplyFilters: (newFilters: TripHistoryFilters) => void;
  onResetFilters: () => void;
  viewMode?: TripHistoryViewMode;
  onViewModeChange?: (mode: TripHistoryViewMode) => void;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  totalCount?: number;
}

export const TripHistoryFilterDrawer: React.FC<TripHistoryFilterDrawerProps> = ({
  isOpen,
  onClose,
  filters,
  onApplyFilters,
  onResetFilters,
  pageSize = 10,
  onPageSizeChange,
}) => {
  // Local staged draft state
  const [draftFilters, setDraftFilters] = useState<TripHistoryFilters>(filters);
  const [draftPageSize, setDraftPageSize] = useState<number>(pageSize);

  useEffect(() => {
    if (isOpen) {
      setDraftFilters(filters);
      setDraftPageSize(pageSize);
    }
  }, [isOpen, filters, pageSize]);

  // Handle ESC key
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
    if (draftFilters.period !== 'this_month') count++;
    if (draftPageSize !== 10) count++;
    return count;
  };

  const handleApply = () => {
    onApplyFilters(draftFilters);
    onPageSizeChange?.(draftPageSize);
    onClose();
  };

  const handleReset = () => {
    const cleared: TripHistoryFilters = {
      search: filters.search,
      period: 'this_month',
      vehicle: 'all',
      costCenter: 'all',
    };
    setDraftFilters(cleared);
    setDraftPageSize(10);
    onResetFilters();
  };

  const activeCount = countActiveDrafts();

  return (
    <div
      className="fleet-drawer-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="trip-history-filter-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="fleet-drawer-panel th-filter-drawer-panel">
        {/* Header - Subtext removed per specification */}
        <div className="fleet-drawer-header">
          <div className="fleet-drawer-header-left">
            <div className="fleet-drawer-header-icon">
              <SlidersHorizontal size={18} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 id="trip-history-filter-title" className="fleet-drawer-title">
                  Filter Trip History
                </h2>
                {activeCount > 0 && (
                  <span className="fleet-drawer-badge">
                    {activeCount} active
                  </span>
                )}
              </div>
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

        {/* Body - Only Time Period and Pagination retained */}
        <div className="fleet-drawer-body">
          {/* Section 1: Period Filter - options clearly visible and wrap cleanly */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <div className="flex items-center gap-1.5">
                <Calendar size={14} className="text-[#6F2794]" />
                <span>Time Period</span>
              </div>
              {draftFilters.period !== 'this_month' && (
                <button
                  type="button"
                  onClick={() => setDraftFilters((prev) => ({ ...prev, period: 'this_month' }))}
                  className="fleet-filter-clear-link"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                { value: 'this_month', label: 'This Month (Sep 2026)' },
                { value: 'last_month', label: 'Last Month (Aug 2026)' },
                { value: 'last_3_months', label: 'Last 3 Months' },
                { value: 'all', label: 'All Time' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      period: opt.value as TripHistoryFilters['period'],
                    }))
                  }
                  className={`fleet-filter-tile ${
                    draftFilters.period === opt.value ? 'active' : ''
                  }`}
                >
                  <span className="whitespace-normal leading-tight font-medium text-slate-700">
                    {opt.label}
                  </span>
                  {draftFilters.period === opt.value && (
                    <Check size={14} className="text-[#6F2794] shrink-0 ml-1.5" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Section 2: Results Per Page (Pagination Density) */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <div className="flex items-center gap-1.5">
                <Hash size={14} className="text-[#6F2794]" />
                <span>Journeys Per Page</span>
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[5, 10, 20].map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => setDraftPageSize(size)}
                  className={`fleet-filter-tile justify-center ${
                    draftPageSize === size ? 'active' : ''
                  }`}
                >
                  <Hash size={12} className="text-slate-400 mr-1" />
                  <span>{size} per page</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Footer - Verified journeys count removed; Cancel & Apply buttons styled */}
        <div className="fleet-drawer-footer th-filter-drawer-footer">
          {activeCount > 0 && (
            <div className="flex items-center justify-end mb-2.5">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-rose-600 font-semibold cursor-pointer transition"
              >
                <RotateCcw size={12} />
                <span>Reset all</span>
              </button>
            </div>
          )}
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="th-filter-cancel-btn flex-1"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="th-filter-apply-btn flex-1"
            >
              Apply Filters
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TripHistoryFilterDrawer;
