import React from 'react'
import { Calendar, MapPin, RefreshCw, Clock } from 'lucide-react'
import { ROLE_PROFILES_METADATA, normalizeRole } from '@/Features/Auth/Utils/Permissions'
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
  lastUpdatedAt?: string
  isStale?: boolean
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

function formatIstTime(iso?: string): string | null {
  if (!iso) return null
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return null
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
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
  lastUpdatedAt,
  isStale,
}) => {
  const roleKey = admin?.isSuperAdmin ? 'SUPER_ADMIN' : normalizeRole(admin?.role)
  const roleMeta = ROLE_PROFILES_METADATA[roleKey] || ROLE_PROFILES_METADATA.ADMIN
  const headerTitle =
    roleKey === 'ACCOUNTS'
      ? 'Finance & Billing Command Center'
      : roleKey === 'HR'
        ? 'Recruitment & Fleet HR Command Center'
        : roleKey === 'ADMIN'
          ? 'Regional Administration'
          : 'Operations Command Center'
  const updatedTime = formatIstTime(lastUpdatedAt)
  const singleRegionLabel = regions.length === 1 ? regions[0].name : admin?.regions?.[0] || 'Assigned Region'

  return (
    <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-lg sm:text-xl font-bold text-text tracking-tight">
            {headerTitle}
          </h2>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border ${roleMeta.badgeColor}`}
          >
            {roleMeta.label}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-muted">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 text-primary" />
            <span>{formatIstDateDisplay(date)} (IST)</span>
          </span>
          {updatedTime && (
            <span className="inline-flex items-center gap-1.5">
              <Clock className="w-3.5 h-3.5" />
              <span>Updated {updatedTime}</span>
              {isStale && (
                <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                  Stale
                </span>
              )}
            </span>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        {canSwitchRegion ? (
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-border bg-page text-xs font-medium text-text">
            <MapPin className="w-3.5 h-3.5 text-primary shrink-0" />
            <span className="sr-only">Region</span>
            <select
              aria-label="Select region"
              value={selectedRegionId}
              onChange={(e) => onRegionChange(e.target.value)}
              className="bg-transparent text-xs font-semibold text-text focus:outline-none cursor-pointer pr-1"
            >
              <option value="">All Permitted Regions ({regions.length})</option>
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
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-page text-xs font-semibold text-text-muted"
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
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border bg-surface hover:bg-page text-xs font-semibold text-text transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-primary ${isRefreshing ? 'animate-spin' : ''}`} />
          <span>{isRefreshing ? 'Refreshing' : 'Refresh'}</span>
        </button>
      </div>
    </div>
  )
}
