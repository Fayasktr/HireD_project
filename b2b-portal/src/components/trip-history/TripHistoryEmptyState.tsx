/**
 * TripHistoryEmptyState — SRP: Renders empty/no results state for Trip History.
 */
import React from 'react';
import { SearchX, RotateCcw } from 'lucide-react';

interface Props {
  onResetFilters: () => void;
}

export const TripHistoryEmptyState: React.FC<Props> = ({ onResetFilters }) => {
  return (
    <div className="th-empty-card">
      <div className="th-empty-icon-wrap">
        <SearchX size={32} className="text-slate-400" />
      </div>
      <h3 className="th-empty-title">No Reconciliation Records Found</h3>
      <p className="th-empty-desc">
        We could not find any closed trips matching your selected date period, vehicle, or search keyword.
      </p>
      <button
        type="button"
        className="th-empty-reset-btn"
        onClick={onResetFilters}
      >
        <RotateCcw size={13} />
        <span>Reset Filters to Default</span>
      </button>
    </div>
  );
};
