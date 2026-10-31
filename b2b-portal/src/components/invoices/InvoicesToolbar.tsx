/**
 * InvoicesToolbar.tsx — Compact, responsive search and view mode toolbar.
 * Styled in the royal violet brand palette.
 */
import React from 'react';
import { Search, LayoutGrid, Table, Calendar } from 'lucide-react';
import type { InvoicesStatusFilter, InvoicesViewMode } from './invoicesTypes';

interface Props {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: InvoicesStatusFilter;
  onStatusFilterChange: (status: InvoicesStatusFilter) => void;
  viewMode: InvoicesViewMode;
  onViewModeChange: (mode: InvoicesViewMode) => void;
  allCount: number;
  pendingCount: number;
  settledCount: number;
  selectedMonth?: string;
  onMonthChange?: (m: string) => void;
  onRefresh?: () => void;
}

export const InvoicesToolbar: React.FC<Props> = ({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  viewMode,
  onViewModeChange,
  allCount,
  pendingCount,
  settledCount,
  selectedMonth,
  onMonthChange,
}) => {
  return (
    <div className="inv-toolbar">
      {/* Left: Search & Month Badge */}
      <div className="inv-toolbar-left">
        <div className="inv-search-wrap">
          <Search size={14} className="text-slate-400 shrink-0" />
          <input
            type="text"
            className="inv-search-input"
            placeholder="Search invoices, statement number..."
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
          />
        </div>

        {onMonthChange && (
          <div className="inv-month-badge">
            <Calendar size={13} className="text-purple-600 shrink-0" />
            <select
              aria-label="Filter by month"
              value={selectedMonth || ''}
              onChange={(e) => onMonthChange(e.target.value)}
              className="bg-transparent text-xs font-semibold text-purple-900 border-none outline-none cursor-pointer"
            >
              <option value="">All Cycles</option>
              <option value="2026-10">October 2026</option>
              <option value="2026-09">September 2026</option>
              <option value="2026-08">August 2026</option>
            </select>
          </div>
        )}
      </div>

      {/* Right: Status Tabs & View Toggles */}
      <div className="inv-toolbar-right">
        {/* Status Filter Tabs */}
        <div className="inv-status-tabs">
          <button
            type="button"
            className={`inv-tab-btn ${statusFilter === 'all' ? 'active' : ''}`}
            onClick={() => onStatusFilterChange('all')}
          >
            All ({allCount})
          </button>
          <button
            type="button"
            className={`inv-tab-btn ${statusFilter === 'pending' ? 'active' : ''}`}
            onClick={() => onStatusFilterChange('pending')}
          >
            Pending ({pendingCount})
          </button>
          <button
            type="button"
            className={`inv-tab-btn ${statusFilter === 'settled' ? 'active' : ''}`}
            onClick={() => onStatusFilterChange('settled')}
          >
            Settled ({settledCount})
          </button>
        </div>

        {/* View Mode Toggle */}
        <div className="inv-view-toggle">
          <button
            type="button"
            className={`inv-view-btn ${viewMode === 'dossier' ? 'active' : ''}`}
            onClick={() => onViewModeChange('dossier')}
            title="Dossier Cards View"
          >
            <LayoutGrid size={13} />
            <span className="hidden sm:inline">Dossier</span>
          </button>
          <button
            type="button"
            className={`inv-view-btn ${viewMode === 'matrix' ? 'active' : ''}`}
            onClick={() => onViewModeChange('matrix')}
            title="Financial Matrix Table"
          >
            <Table size={13} />
            <span className="hidden sm:inline">Matrix</span>
          </button>
        </div>
      </div>
    </div>
  );
};
