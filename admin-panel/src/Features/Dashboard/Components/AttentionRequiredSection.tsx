import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, AlertTriangle, CheckCircle2, ChevronRight, Info } from 'lucide-react'
import { APPROVALS } from '@/Lib/Constants'
import type { DashboardAlertItem, DashboardAlertsResponse } from '../Types'

interface AttentionRequiredSectionProps {
  alerts?: DashboardAlertsResponse
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}

const SEVERITY_STYLE: Record<
  DashboardAlertItem['severity'],
  { badge: string; border: string; icon: React.ComponentType<{ className?: string }> }
> = {
  critical: {
    badge: 'bg-red-50 text-red-700 border-red-200',
    border: 'border-l-red-500',
    icon: AlertCircle,
  },
  warning: {
    badge: 'bg-amber-50 text-amber-800 border-amber-200',
    border: 'border-l-amber-500',
    icon: AlertTriangle,
  },
  info: {
    badge: 'bg-[#F5F3FF] text-[#6F2794] border-[#DDD6FE]',
    border: 'border-l-[#6F2794]',
    icon: Info,
  },
}

const SHORT_ALERT_TITLES: Record<string, string> = {
  'Pending Leave / Unavailability Requests': 'Pending Leave Requests',
  'Orders Held for Credit Approval': 'Orders on Credit Hold',
  'Overdue Driver SLA Escalations': 'Driver SLA Overdue',
  'Overdue Approval SLA Escalations': 'Approval SLA Overdue',
  'Payouts Held for Verification': 'Payouts Held',
  'Backdated Trips Pending Review': 'Old Trips to Review',
  'Driver Leads Awaiting Verification': 'Driver KYC Pending',
}

export const AttentionRequiredSection: React.FC<AttentionRequiredSectionProps> = ({
  alerts,
  isLoading,
  isError,
  onRetry,
}) => {
  const navigate = useNavigate()
  const [showAll, setShowAll] = useState(false)

  const handleAlertClick = (item: DashboardAlertItem) => {
    if (item.route === 'approvals:drawer') {
      navigate(APPROVALS)
      return
    }
    navigate(item.route)
  }

  const allItems = alerts?.items ?? []
  const visibleItems = showAll ? allItems : allItems.slice(0, 3)
  const hasMore = allItems.length > 3

  const isAllClear = !isLoading && !isError && allItems.length === 0

  return (
    <section
      aria-labelledby="attention-required-heading"
      className={`bg-[#FAF9FC] border border-border/90 rounded-xl px-3.5 sm:px-4 ${
        isAllClear ? 'py-2.5 flex items-center justify-between gap-2' : 'py-3 space-y-2.5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3
            id="attention-required-heading"
            className="text-xs font-semibold text-text-muted"
          >
            Needs Attention
          </h3>
          {alerts && alerts.totalAlerts > 0 && (
            <span className="px-1.5 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold tabular-nums">
              {alerts.totalAlerts}
            </span>
          )}
        </div>
        {hasMore && (
          <button
            type="button"
            onClick={() => setShowAll((prev) => !prev)}
            className="text-xs font-semibold text-primary hover:underline cursor-pointer"
          >
            {showAll ? 'Show top 3' : `Show all (${allItems.length})`}
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-11 rounded-lg bg-slate-100 border border-border" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 flex items-center justify-between gap-3">
          <span className="text-xs text-red-800 font-medium">Could not load alerts.</span>
          <button
            type="button"
            onClick={onRetry}
            className="px-2.5 py-1 rounded-md bg-white border border-red-200 text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : allItems.length === 0 ? (
        <div className="flex items-center gap-1.5 text-xs text-emerald-700 shrink-0">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          <span className="font-medium">All clear</span>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {visibleItems.map((item) => {
            const style = SEVERITY_STYLE[item.severity]
            const Icon = style.icon
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`alert-item-${item.id}`}
                title={item.description}
                onClick={() => handleAlertClick(item)}
                className={`group w-full text-left flex items-center justify-between gap-2.5 rounded-lg border border-border border-l-3 ${style.border} bg-surface hover:bg-page/60 px-3 py-2.5 transition-colors cursor-pointer`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Icon className="w-3.5 h-3.5 shrink-0 text-text-muted" />
                  <span className="text-xs font-semibold text-text leading-snug">
                    {SHORT_ALERT_TITLES[item.title] ?? item.title}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-1.5 py-0.2 rounded-md border text-[10px] font-bold tabular-nums ${style.badge}`}
                  >
                    {item.count}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-text transition-colors" />
                </div>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
