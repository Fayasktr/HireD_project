import React, { useState, useEffect } from 'react';
import {
  X,
  SlidersHorizontal,
  Calendar,
  Car,
  Building2,
  Layers,
  Compass,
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
  viewMode: TripHistoryViewMode;
  onViewModeChange: (mode: TripHistoryViewMode) => void;
  pageSize?: number;
  onPageSizeChange?: (size: number) => void;
  totalCount: number;
}

export const TripHistoryFilterDrawer: React.FC<TripHistoryFilterDrawerProps> = ({
  isOpen,
  onClose,
  filters,
  onApplyFilters,
  onResetFilters,
  viewMode,
  onViewModeChange,
  pageSize = 10,
  onPageSizeChange,
  totalCount,
}) => {
  // Local staged draft state
  const [draftFilters, setDraftFilters] = useState<TripHistoryFilters>(filters);
  const [draftViewMode, setDraftViewMode] = useState<TripHistoryViewMode>(viewMode);
  const [draftPageSize, setDraftPageSize] = useState<number>(pageSize);

  useEffect(() => {
    if (isOpen) {
      setDraftFilters(filters);
      setDraftViewMode(viewMode);
      setDraftPageSize(pageSize);
    }
  }, [isOpen, filters, viewMode, pageSize]);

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
    if (draftFilters.vehicle !== 'all') count++;
    if (draftFilters.costCenter !== 'all') count++;
    if (draftViewMode !== 'ledger') count++;
    if (draftPageSize !== 10) count++;
    return count;
  };

  const handleApply = () => {
    onApplyFilters(draftFilters);
    onViewModeChange(draftViewMode);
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
    setDraftViewMode('ledger');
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
        {/* Header */}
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
              <p className="fleet-drawer-subtitle">
                Reconcile closed trips by period, allocated vehicle, and cost center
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

        {/* Body */}
        <div className="fleet-drawer-body">
          {/* Section 1: Period Filter */}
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
            <div className="grid grid-cols-2 gap-2">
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
                  <span className="truncate">{opt.label}</span>
                  {draftFilters.period === opt.value && (
                    <Check size={14} className="text-[#6F2794] shrink-0" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Section 2: Vehicle Filter */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <div className="flex items-center gap-1.5">
                <Car size={14} className="text-[#6F2794]" />
                <span>Vehicle Model</span>
              </div>
              {draftFilters.vehicle !== 'all' && (
                <button
                  type="button"
                  onClick={() => setDraftFilters((prev) => ({ ...prev, vehicle: 'all' }))}
                  className="fleet-filter-clear-link"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'all', label: 'All Vehicles' },
                { value: 'innova', label: 'Toyota Innova Crysta' },
                { value: 'camry', label: 'Toyota Camry' },
                { value: 'dzire', label: 'Maruti Dzire' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      vehicle: opt.value,
                    }))
                  }
                  className={`fleet-filter-tile ${
                    draftFilters.vehicle === opt.value ? 'active' : ''
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {draftFilters.vehicle === opt.value && (
                    <Check size={14} className="text-[#6F2794] shrink-0" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Section 3: Cost Center Filter */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <div className="flex items-center gap-1.5">
                <Building2 size={14} className="text-[#6F2794]" />
                <span>Corporate Cost Center</span>
              </div>
              {draftFilters.costCenter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setDraftFilters((prev) => ({ ...prev, costCenter: 'all' }))}
                  className="fleet-filter-clear-link"
                >
                  Clear
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {[
                { value: 'all', label: 'All Cost Centers' },
                { value: 'sales', label: 'SALES-EXEC-09' },
                { value: 'client', label: 'SALES-EXEC-01' },
                { value: 'commute', label: 'CLG-COMMUTE-04' },
              ].map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() =>
                    setDraftFilters((prev) => ({
                      ...prev,
                      costCenter: opt.value,
                    }))
                  }
                  className={`fleet-filter-tile ${
                    draftFilters.costCenter === opt.value ? 'active' : ''
                  }`}
                >
                  <span className="truncate">{opt.label}</span>
                  {draftFilters.costCenter === opt.value && (
                    <Check size={14} className="text-[#6F2794] shrink-0" />
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* Section 4: View Mode Presentation */}
          <div className="fleet-filter-section">
            <div className="fleet-filter-section-title">
              <div className="flex items-center gap-1.5">
                <Layers size={14} className="text-[#6F2794]" />
                <span>View Presentation</span>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setDraftViewMode('ledger')}
                className={`fleet-filter-tile ${draftViewMode === 'ledger' ? 'active' : ''}`}
              >
                <div className="flex items-center gap-1.5">
                  <Layers size={13} className="text-slate-500" />
                  <span>Audit Ledger</span>
                </div>
                {draftViewMode === 'ledger' && <Check size={14} className="text-[#6F2794]" />}
              </button>

              <button
                type="button"
                onClick={() => setDraftViewMode('itinerary')}
                className={`fleet-filter-tile ${draftViewMode === 'itinerary' ? 'active' : ''}`}
              >
                <div className="flex items-center gap-1.5">
                  <Compass size={13} className="text-slate-500" />
                  <span>Itinerary Pass</span>
                </div>
                {draftViewMode === 'itinerary' && <Check size={14} className="text-[#6F2794]" />}
              </button>
            </div>
          </div>

          {/* Section 5: Results Per Page (Pagination Density) */}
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

        {/* Footer */}
        <div className="fleet-drawer-footer">
          <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
            <span>{totalCount} total verified journeys</span>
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

export default TripHistoryFilterDrawer;

