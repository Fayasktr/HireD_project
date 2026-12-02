import { Download, MapPin } from 'lucide-react'
import { Button } from '@/Components/Ui'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'

interface ReportsHeaderProps {
  startDate: string
  endDate: string
  regionId?: string
  onDateChange: (start: string, end: string) => void
  onRegionChange?: (regionId: string) => void
  onRefresh?: () => void
  onExport: () => void
  isExportDisabled?: boolean
  isRefreshing?: boolean
}

function getIstDateString(offsetDays = 0): string {
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000)
  istNow.setUTCDate(istNow.getUTCDate() + offsetDays)
  return istNow.toISOString().split('T')[0]
}

export function ReportsHeader({
  startDate,
  endDate,
  regionId = '',
  onDateChange,
  onRegionChange,
  onExport,
  isExportDisabled = false,
}: ReportsHeaderProps) {
  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const regions = regionsData?.items ?? []

  const today = getIstDateString(0)
  const sevenDaysAgo = getIstDateString(-7)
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
    <div className="flex flex-wrap xl:flex-nowrap items-center justify-between gap-2.5 bg-surface p-3 rounded-2xl border border-border shadow-2xs">
      {/* Left: Date Presets & Custom Range */}
      <div className="flex flex-col sm:flex-row sm:flex-wrap lg:flex-nowrap items-stretch sm:items-center gap-2 w-full xl:w-auto">
        <div className="grid grid-cols-2 sm:flex items-center gap-1 bg-page p-1 rounded-xl border border-border w-full sm:w-auto">
          <button
            type="button"
            onClick={() => handlePreset('today')}
            className={`px-2 h-7 rounded-lg text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap text-center ${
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
            className={`px-2 h-7 rounded-lg text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap text-center ${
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
            className={`px-2 h-7 rounded-lg text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap text-center ${
              isMtd
                ? 'bg-primary text-white shadow-2xs'
                : 'text-text-muted hover:text-text hover:bg-surface'
            }`}
          >
            This Month
          </button>
          <button
            type="button"
            onClick={() => handlePreset('all')}
            className={`px-2 h-7 rounded-lg text-[11px] font-semibold cursor-pointer transition-all whitespace-nowrap text-center ${
              isAll
                ? 'bg-primary text-white shadow-2xs'
                : 'text-text-muted hover:text-text hover:bg-surface'
            }`}
          >
            All Time
          </button>
        </div>

        <div className="grid grid-cols-[1fr_auto_1fr] sm:flex items-center gap-2 bg-page border border-border px-2.5 h-9 rounded-xl shadow-2xs w-full sm:w-auto">
          <input
            id="start-date-filter"
            aria-label="Start date"
            type="date"
            value={startDate}
            onChange={(e) => onDateChange(e.target.value, endDate)}
            className="min-w-0 w-full sm:w-[110px] bg-transparent border-0 text-[11px] text-text font-medium focus:outline-none cursor-pointer"
          />
          <span className="text-text-muted text-[11px] shrink-0">→</span>
          <input
            id="end-date-filter"
            aria-label="End date"
            type="date"
            value={endDate}
            onChange={(e) => onDateChange(startDate, e.target.value)}
            className="min-w-0 w-full sm:w-[110px] bg-transparent border-0 text-[11px] text-text font-medium focus:outline-none cursor-pointer"
          />
        </div>
      </div>

      {/* Right: Region Scope & Export */}
      <div className="flex items-center justify-between sm:justify-end gap-2 w-full sm:w-auto sm:ml-auto shrink-0">
        {onRegionChange && (
          <div className="flex items-center gap-1.5 bg-page border border-border px-2.5 h-9 rounded-xl shadow-2xs flex-1 sm:flex-none">
            <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
            <select
              aria-label="Filter by region"
              value={regionId}
              onChange={(e) => onRegionChange(e.target.value)}
              className="w-full sm:max-w-[125px] bg-transparent border-0 text-[11px] text-text font-semibold focus:outline-none cursor-pointer truncate"
            >
              <option value="">All Regions</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <Button
          variant="outline"
          onClick={onExport}
          disabled={isExportDisabled}
          className="flex items-center justify-center gap-1.5 cursor-pointer text-[11px] h-9 px-3 rounded-xl font-semibold shadow-2xs shrink-0 whitespace-nowrap"
          aria-label="Export report to CSV"
        >
          <Download className="w-3.5 h-3.5 text-text-muted shrink-0" />
          <span>Export CSV</span>
        </Button>
      </div>
    </div>
  )
}
