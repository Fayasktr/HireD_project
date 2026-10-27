import { Calendar, Download, RefreshCw, BarChart3, Clock } from 'lucide-react'
import { Button } from '@/Components/Ui'

interface ReportsHeaderProps {
  startDate: string
  endDate: string
  onDateChange: (start: string, end: string) => void
  onRefresh: () => void
  onExport: () => void
  isExportDisabled?: boolean
  isRefreshing?: boolean
}

export function ReportsHeader({
  startDate,
  endDate,
  onDateChange,
  onRefresh,
  onExport,
  isExportDisabled = false,
  isRefreshing = false,
}: ReportsHeaderProps) {
  const today = new Date().toISOString().split('T')[0]
  const pastDate = new Date(); pastDate.setDate(pastDate.getDate() - 7); const sevenDaysAgo = pastDate.toISOString().split('T')[0]
  const mtdFirstDay = `${today.substring(0, 7)}-01`

  const isToday = startDate === today && endDate === today
  const is7Days = startDate === sevenDaysAgo && endDate === today
  const isMtd = startDate === mtdFirstDay && endDate === today
  const isAll = !startDate && !endDate

  const handlePreset = (preset: 'today' | '7days' | 'mtd' | 'all') => {
    if (preset === 'today') {
      onDateChange(today, today)
    } else if (preset === '7days') {
      onDateChange(sevenDaysAgo, today)
    } else if (preset === 'mtd') {
      onDateChange(mtdFirstDay, today)
    } else {
      onDateChange('', '')
    }
  }

  return (
    <div className="flex flex-col gap-4 bg-surface p-5 rounded-2xl border border-border shadow-2xs">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        {/* Title and Badge */}
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="p-2 rounded-xl bg-primary/10 text-primary">
              <BarChart3 className="w-5 h-5" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-text">
              Operational Reports & Analytics
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20 uppercase tracking-wider">
              PRD A-13
            </span>
          </div>
          <p className="text-xs text-text-muted mt-1.5 max-w-2xl">
            Real-time fleet telemetry, SLA compliance, channel intake attribution, driver settlements, and billing discrepancies.
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2.5 self-start lg:self-auto shrink-0">
          <Button
            variant="secondary"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-2 cursor-pointer text-xs h-9 px-3.5 rounded-xl font-medium shadow-2xs hover:bg-page"
            aria-label="Refresh reports data"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-text-muted ${isRefreshing ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </Button>

          <Button
            variant="secondary"
            onClick={onExport}
            disabled={isExportDisabled}
            className="flex items-center gap-2 cursor-pointer text-xs h-9 px-3.5 rounded-xl font-medium shadow-2xs hover:bg-page"
            aria-label="Export report to CSV"
          >
            <Download className="w-3.5 h-3.5 text-text-muted" />
            <span>Export CSV</span>
          </Button>
        </div>
      </div>

      {/* Date Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-3.5 border-t border-border/80 text-xs">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 text-text font-semibold">
            <Calendar className="w-4 h-4 text-primary" />
            <span>Time Horizon:</span>
          </div>

          <div className="flex items-center gap-2 bg-page border border-border px-2.5 py-1 rounded-xl shadow-2xs">
            <label className="text-text-muted text-[11px] font-medium" htmlFor="start-date-filter">
              From:
            </label>
            <input
              id="start-date-filter"
              type="date"
              value={startDate}
              onChange={(e) => onDateChange(e.target.value, endDate)}
              className="bg-transparent border-0 text-xs text-text font-medium focus:outline-none cursor-pointer"
            />

            <span className="text-text-muted text-xs">→</span>

            <label className="text-text-muted text-[11px] font-medium" htmlFor="end-date-filter">
              To:
            </label>
            <input
              id="end-date-filter"
              type="date"
              value={endDate}
              onChange={(e) => onDateChange(startDate, e.target.value)}
              className="bg-transparent border-0 text-xs text-text font-medium focus:outline-none cursor-pointer"
            />
          </div>

          {(startDate || endDate) && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-text-muted">
              <Clock className="w-3 h-3 text-primary" />
              <span>
                Filtering: {startDate || 'Earliest'} to {endDate || 'Latest'}
              </span>
            </span>
          )}
        </div>

        {/* Quick Presets */}
        <div className="flex items-center gap-1 bg-page p-1 rounded-xl border border-border">
          <button
            type="button"
            onClick={() => handlePreset('today')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
              isToday
                ? 'bg-primary text-white shadow-2xs'
                : 'text-text-muted hover:text-text hover:bg-surface'
            }`}
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => handlePreset('7days')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
              is7Days
                ? 'bg-primary text-white shadow-2xs'
                : 'text-text-muted hover:text-text hover:bg-surface'
            }`}
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => handlePreset('mtd')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
              isMtd
                ? 'bg-primary text-white shadow-2xs'
                : 'text-text-muted hover:text-text hover:bg-surface'
            }`}
          >
            Month-to-Date
          </button>
          <button
            type="button"
            onClick={() => handlePreset('all')}
            className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-all ${
              isAll
                ? 'bg-primary text-white shadow-2xs'
                : 'text-text-muted hover:text-text hover:bg-surface'
            }`}
          >
            All Time
          </button>
        </div>
      </div>
    </div>
  )
}
