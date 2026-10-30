/**
 * TripHistoryToolbar — SRP: Handles search, filtering, and view mode switching.
 */
import React from 'react';
import { Search, Calendar, Car, Building2, Layers, Compass, EyeOff } from 'lucide-react';
import type { TripHistoryFilters, TripHistoryViewMode } from './tripHistoryTypes';

interface Props {
  filters: TripHistoryFilters;
  onFilterChange: (newFilters: Partial<TripHistoryFilters>) => void;
  viewMode: TripHistoryViewMode;
  onViewModeChange: (mode: TripHistoryViewMode) => void;
}

export const TripHistoryToolbar: React.FC<Props> = ({
  filters,
  onFilterChange,
  viewMode,
  onViewModeChange,
}) => {
  return (
    <div className="th-toolbar">
      {/* Search Input */}
      <div className="th-search-wrap">
        <Search size={15} className="text-slate-400" />
        <input
          type="text"
          className="th-search-input"
          placeholder="Search by Trip ID, Passenger, Driver, Cost..."
          value={filters.search}
          onChange={(e) => onFilterChange({ search: e.target.value })}
        />
      </div>

      {/* Period Filter */}
      <div className="th-select-wrapper">
        <Calendar size={14} className="th-select-icon" />
        <select
          className="th-select"
          value={filters.period}
          onChange={(e) => onFilterChange({ period: e.target.value as TripHistoryFilters['period'] })}
        >
          <option value="this_month">This Month (Sep 2026)</option>
          <option value="last_month">Last Month (Aug 2026)</option>
          <option value="last_3_months">Last 3 Months</option>
          <option value="all">All Time</option>
        </select>
      </div>

      {/* Vehicle Filter */}
      <div className="th-select-wrapper">
        <Car size={14} className="th-select-icon" />
        <select
          className="th-select"
          value={filters.vehicle}
          onChange={(e) => onFilterChange({ vehicle: e.target.value })}
        >
          <option value="all">All Vehicles</option>
          <option value="innova">Toyota Innova Crysta</option>
          <option value="camry">Toyota Camry</option>
          <option value="dzire">Maruti Dzire</option>
        </select>
      </div>

      {/* Cost Center Filter */}
      <div className="th-select-wrapper">
        <Building2 size={14} className="th-select-icon" />
        <select
          className="th-select"
          value={filters.costCenter}
          onChange={(e) => onFilterChange({ costCenter: e.target.value })}
        >
          <option value="all">All Cost Centers</option>
          <option value="sales">SALES-EXEC-09</option>
          <option value="client">SALES-EXEC-01</option>
          <option value="commute">CLG-COMMUTE-04</option>
        </select>
      </div>

      <div className="th-filter-sep" />

      {/* View Mode Action Buttons */}
      <div className="th-toolbar-actions">
        <button
          type="button"
          className={`th-view-btn ${viewMode === 'ledger' ? 'active' : ''}`}
          onClick={() => onViewModeChange('ledger')}
          title="Switch to Audit Ledger Cards"
        >
          <Layers size={13} />
          <span>Audit Ledger Cards</span>
        </button>

        <button
          type="button"
          className={`th-view-btn ${viewMode === 'itinerary' ? 'active' : ''}`}
          onClick={() => onViewModeChange('itinerary')}
          title="Switch to Executive Itinerary Pass"
        >
          <Compass size={13} />
          <span>Executive Itinerary Pass</span>
        </button>

        <button
          type="button"
          className={`th-view-btn ${viewMode === 'empty' ? 'active' : ''}`}
          onClick={() => onViewModeChange('empty')}
          title="Preview Empty State"
        >
          <EyeOff size={13} />
          <span>Empty State Preview</span>
        </button>
      </div>
    </div>
  );
};
