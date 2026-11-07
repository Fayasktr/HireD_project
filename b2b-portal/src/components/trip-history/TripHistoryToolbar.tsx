/**
 * TripHistoryToolbar — SRP: Handles search and drawer trigger on a single row.
 */
import React from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { TripHistoryFilters } from './tripHistoryTypes';

export interface TripHistoryToolbarProps {
  filters: TripHistoryFilters;
  onFilterChange: (newFilters: Partial<TripHistoryFilters>) => void;
  onOpenFilterDrawer: () => void;
  activeFilterCount?: number;
}

export const TripHistoryToolbar: React.FC<TripHistoryToolbarProps> = ({
  filters,
  onFilterChange,
  onOpenFilterDrawer,
  activeFilterCount = 0,
}) => {
  return (
    <div className="th-toolbar">
      {/* Search Input */}
      <div className="th-search-wrap">
        <Search size={15} className="text-slate-400 shrink-0" />
        <input
          type="text"
          className="th-search-input"
          placeholder="Search by Trip ID, Passenger, Driver, Cost..."
          value={filters.search}
          onChange={(e) => onFilterChange({ search: e.target.value })}
        />
        {filters.search && (
          <button
            type="button"
            onClick={() => onFilterChange({ search: '' })}
            className="text-slate-400 hover:text-slate-600 p-1 cursor-pointer bg-transparent border-0"
            title="Clear search"
          >
            <X size={13} />
          </button>
        )}
      </div>

      {/* Filter Button */}
      <button
        type="button"
        className={`th-filter-btn ${activeFilterCount > 0 ? 'active' : ''}`}
        onClick={onOpenFilterDrawer}
        aria-label="Open filter options"
      >
        <SlidersHorizontal
          size={14}
          className={activeFilterCount > 0 ? 'text-[#6F2794]' : 'text-slate-500'}
        />
        <span>Filters</span>
        {activeFilterCount > 0 && (
          <span className="th-filter-badge">{activeFilterCount}</span>
        )}
      </button>
    </div>
  );
};

