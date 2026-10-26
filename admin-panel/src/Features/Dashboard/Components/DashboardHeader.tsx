import React from 'react'
import { Calendar, RotateCw, Filter, Clock } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import type { DashboardTimeFilter, DashboardFilterState } from '../Types'

interface DashboardHeaderProps {
  filters: DashboardFilterState
  onFilterTypeChange: (type: DashboardTimeFilter) => void
  onDateChange: (date: string) => void
  onMonthChange: (month: string) => void
  onCustomRangeChange: (start: string, end: string) => void
  onRefresh: () => void
  isRefreshing?: boolean
}

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  filters,
  onFilterTypeChange,
  onDateChange,
  onMonthChange,
  onCustomRangeChange,
  onRefresh,
  isRefreshing = false,
}) => {
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-border">
      {/* Title & Subtitle */}
      <div>
        <div className="flex items-center gap-2.5">
          <h1 className="text-2xl font-bold tracking-tight text-text">Dashboard</h1>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20 uppercase tracking-wide">
            Live Telemetry
          </span>
        </div>
        <p className="text-xs text-text-muted mt-1">
          Real-time order throughput, platform revenue metrics, and enterprise fleet tracking.
        </p>
      </div>

      {/* Filter Controls Bar */}
      <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
        {/* Time Filter Segmented Switch */}
        <div
          role="tablist"
          aria-label="Timeframe Filters"
          className="bg-surface border border-border p-1 rounded-xl flex items-center shadow-2xs"
        >
          <button
            type="button"
            role="tab"
            aria-selected={filters.filterType === 'day'}
            onClick={() => onFilterTypeChange('day')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              filters.filterType === 'day'
                ? 'bg-primary text-white shadow-xs'
                : 'text-text-muted hover:text-text hover:bg-page'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            <span>Day</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={filters.filterType === 'month'}
            onClick={() => onFilterTypeChange('month')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              filters.filterType === 'month'
                ? 'bg-primary text-white shadow-xs'
                : 'text-text-muted hover:text-text hover:bg-page'
            }`}
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Month</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={filters.filterType === 'custom'}
            onClick={() => onFilterTypeChange('custom')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer flex items-center gap-1.5 ${
              filters.filterType === 'custom'
                ? 'bg-primary text-white shadow-xs'
                : 'text-text-muted hover:text-text hover:bg-page'
            }`}
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Custom Range</span>
          </button>
        </div>

        {/* Dynamic Contextual Date Selectors */}
        {filters.filterType === 'day' && (
          <div className="flex items-center gap-2 bg-surface border border-border px-3 py-1.5 rounded-xl shadow-2xs">
            <span className="text-[11px] font-semibold text-text-muted">Target Day:</span>
            <input
              aria-label="Select target day"
              type="date"
              value={filters.selectedDate}
              onChange={(e) => onDateChange(e.target.value)}
              className="text-xs bg-transparent border-0 font-medium text-text focus:outline-none cursor-pointer"
            />
          </div>
        )}

        {filters.filterType === 'month' && (
          <div className="flex items-center gap-2 bg-surface border border-border px-3 py-1.5 rounded-xl shadow-2xs">
            <span className="text-[11px] font-semibold text-text-muted">Target Month:</span>
            <input
              aria-label="Select target month"
              type="month"
              value={filters.selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              className="text-xs bg-transparent border-0 font-medium text-text focus:outline-none cursor-pointer"
            />
          </div>
        )}

        {filters.filterType === 'custom' && (
          <div className="flex items-center gap-2 bg-surface border border-border px-3 py-1.5 rounded-xl shadow-2xs">
            <input
              aria-label="Start date"
              type="date"
              value={filters.startDate}
              onChange={(e) => onCustomRangeChange(e.target.value, filters.endDate)}
              className="text-xs bg-transparent border-0 font-medium text-text focus:outline-none cursor-pointer"
            />
            <span className="text-text-muted text-xs font-semibold">to</span>
            <input
              aria-label="End date"
              type="date"
              value={filters.endDate}
              onChange={(e) => onCustomRangeChange(filters.startDate, e.target.value)}
              className="text-xs bg-transparent border-0 font-medium text-text focus:outline-none cursor-pointer"
            />
          </div>
        )}

        {/* Refresh Action Button */}
        <Button
          type="button"
          variant="secondary"
          onClick={onRefresh}
          disabled={isRefreshing}
          className="h-9 px-3 gap-1.5 text-xs font-semibold rounded-xl"
          aria-label="Refresh dashboard metrics"
        >
          <RotateCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Refresh</span>
        </Button>
      </div>
    </div>
  )
}
