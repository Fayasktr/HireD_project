import React from 'react'
import { Calendar, MapPin, RefreshCw } from 'lucide-react'
import { normalizeRole } from '@/Features/Auth/Utils/Permissions'
import type { AuthAdmin } from '@/Features/Auth/Types'
import type { Region } from '@/Features/Regions/Types'

interface DashboardCommandHeaderProps {
  admin: AuthAdmin | null
  date: string
  regions: Region[]
  canSwitchRegion: boolean
  selectedRegionId: string
  onRegionChange: (regionId: string) => void
  onRefresh: () => void
  isRefreshing: boolean
}

function formatIstDateDisplay(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  if (!y || !m || !d) return dateStr
  const dt = new Date(Date.UTC(y, m - 1, d))
  return new Intl.DateTimeFormat('en-IN', {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(dt)
}

export const DashboardCommandHeader: React.FC<DashboardCommandHeaderProps> = ({
  admin,
  date,
  regions,
  canSwitchRegion,
  selectedRegionId,
  onRegionChange,
  onRefresh,
  isRefreshing,
}) => {
  const roleKey = admin?.isSuperAdmin ? 'SUPER_ADMIN' : normalizeRole(admin?.role)
  const headerTitle =
    roleKey === 'ACCOUNTS'
      ? 'Finance & Billing Command Center'
      : roleKey === 'HR'
        ? 'Recruitment & Fleet HR Command Center'
        : roleKey === 'ADMIN'
          ? 'Regional Administration'
          : 'Operations Command Center'
  const singleRegionLabel = regions.length === 1 ? regions[0].name : admin?.regions?.[0] || 'Assigned Region'

  return (
    <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 pt-0.5">
      <div className="space-y-0.5 min-w-0">
        <h2 className="text-[20px] font-semibold text-text tracking-[-0.02em]">
          {headerTitle}
        </h2>
        <div className="flex items-center gap-1.5 text-xs text-text-muted">
          <Calendar className="w-3.5 h-3.5 text-text-muted/70" />
          <span>{formatIstDateDisplay(date)}</span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {canSwitchRegion ? (
          <label className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-border bg-surface hover:border-text-muted/40 text-xs font-medium text-text shadow-(--shadow-card) transition-colors">
            <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="sr-only">Region</span>
            <select
              aria-label="Select region"
              value={selectedRegionId}
              onChange={(e) => onRegionChange(e.target.value)}
              className="bg-transparent text-xs font-medium text-text focus:outline-none cursor-pointer pr-1"
            >
              <option value="">All Regions ({regions.length})</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </label>
        ) : (
          <div
            data-testid="static-region-badge"
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-border bg-surface text-xs font-medium text-text-muted shadow-(--shadow-card)"
          >
            <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>{singleRegionLabel}</span>
          </div>
        )}

        <button
          type="button"
          onClick={onRefresh}
          disabled={isRefreshing}
          aria-label="Refresh dashboard"
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg border border-border bg-surface hover:bg-page/80 text-xs font-medium text-text shadow-(--shadow-card) transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-primary ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>{isRefreshing ? 'Syncing' : 'Refresh'}</span>
        </button>
      </div>
    </div>
  )
}
