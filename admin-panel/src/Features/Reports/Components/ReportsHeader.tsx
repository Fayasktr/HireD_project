import { Calendar, Download, RefreshCw } from 'lucide-react'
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
  const handlePreset = (preset: 'today' | '7days' | 'mtd' | 'all') => {
    const today = new Date().toISOString().split('T')[0]
    if (preset === 'today') {
      onDateChange(today, today)
    } else if (preset === '7days') {
      const past = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      onDateChange(past, today)
    } else if (preset === 'mtd') {
      const firstDay = `${today.substring(0, 7)}-01`
      onDateChange(firstDay, today)
    } else {
      onDateChange('', '')
    }
  }

  return (
    <div className="flex flex-col gap-4 bg-surface p-4 rounded-2xl border border-border">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-text">
              Operational Reports & Analytics
            </h1>
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-primary/10 text-primary border border-primary/20 uppercase tracking-wider">
              PRD A-13
            </span>
          </div>
          <p className="text-sm text-text-muted mt-1">
            Real-time fleet telemetry, SLA compliance, channel intake attribution, driver settlements, and billing discrepancies.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button
            variant="secondary"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="flex items-center gap-1.5 cursor-pointer text-xs"
            aria-label="Refresh reports data"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-text-muted ${isRefreshing ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            variant="secondary"
            onClick={onExport}
            disabled={isExportDisabled}
            className="flex items-center gap-1.5 cursor-pointer text-xs"
            aria-label="Export report to CSV"
          >
            <Download className="w-3.5 h-3.5 text-text-muted" />
            Export CSV
          </Button>
        </div>
      </div>

      {/* Date Filter Toolbar */}
      <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-border text-xs">
        <div className="flex items-center gap-1.5 text-text-muted">
          <Calendar className="w-3.5 h-3.5" />
          <span className="font-semibold text-text">Time Horizon:</span>
        </div>

        <div className="flex items-center gap-2">
          <label className="text-text-muted text-[11px]" htmlFor="start-date-filter">
            From:
          </label>
          <input
            id="start-date-filter"
            type="date"
            value={startDate}
            onChange={(e) => onDateChange(e.target.value, endDate)}
            className="py-1 px-2 bg-page border border-border rounded-lg text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
          />

          <label className="text-text-muted text-[11px]" htmlFor="end-date-filter">
            To:
          </label>
          <input
            id="end-date-filter"
            type="date"
            value={endDate}
            onChange={(e) => onDateChange(startDate, e.target.value)}
            className="py-1 px-2 bg-page border border-border rounded-lg text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        {/* Quick Presets */}
        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={() => handlePreset('today')}
            className="px-2 py-1 rounded-md text-[11px] font-medium bg-page hover:bg-border text-text-muted hover:text-text cursor-pointer transition-colors"
          >
            Today
          </button>
          <button
            type="button"
            onClick={() => handlePreset('7days')}
            className="px-2 py-1 rounded-md text-[11px] font-medium bg-page hover:bg-border text-text-muted hover:text-text cursor-pointer transition-colors"
          >
            Last 7 Days
          </button>
          <button
            type="button"
            onClick={() => handlePreset('mtd')}
            className="px-2 py-1 rounded-md text-[11px] font-medium bg-page hover:bg-border text-text-muted hover:text-text cursor-pointer transition-colors"
          >
            Month-to-Date
          </button>
          <button
            type="button"
            onClick={() => handlePreset('all')}
            className="px-2 py-1 rounded-md text-[11px] font-medium bg-page hover:bg-border text-text-muted hover:text-text cursor-pointer transition-colors"
          >
            All Time
          </button>
        </div>
      </div>
    </div>
  )
}
