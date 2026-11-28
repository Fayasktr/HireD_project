import React from 'react'
import { useNavigate } from 'react-router-dom'
import { AlertCircle, AlertTriangle, CheckCircle2, ChevronRight, Info } from 'lucide-react'
import type { DashboardAlertItem, DashboardAlertsResponse } from '../Types'

interface AttentionRequiredSectionProps {
  alerts?: DashboardAlertsResponse
  isLoading: boolean
  isError: boolean
  onRetry: () => void
  onOpenApprovals: () => void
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

export const AttentionRequiredSection: React.FC<AttentionRequiredSectionProps> = ({
  alerts,
  isLoading,
  isError,
  onRetry,
  onOpenApprovals,
}) => {
  const navigate = useNavigate()

  const handleAlertClick = (item: DashboardAlertItem) => {
    if (item.route === 'approvals:drawer') {
      onOpenApprovals()
      return
    }
    navigate(item.route)
  }

  return (
    <section
      aria-labelledby="attention-required-heading"
      className="bg-surface border border-border rounded-2xl p-4 sm:p-5 space-y-3"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h3 id="attention-required-heading" className="text-sm font-bold text-text">
            Attention Required
          </h3>
          {alerts && alerts.totalAlerts > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold">
              {alerts.totalAlerts}
            </span>
          )}
        </div>
        <span className="text-[11px] text-text-muted">Prioritized by severity</span>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5 animate-pulse">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-slate-100 border border-border" />
          ))}
        </div>
      ) : isError ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-center justify-between gap-3">
          <span className="text-xs text-red-800 font-medium">Failed to load operational alerts.</span>
          <button
            type="button"
            onClick={onRetry}
            className="px-2.5 py-1 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : !alerts || alerts.items.length === 0 ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 flex items-center gap-3">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
          <div>
            <p className="text-xs font-semibold text-emerald-900">All clear</p>
            <p className="text-[11px] text-emerald-700">
              No operational exceptions, overdue escalations, or alerts require action right now.
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2.5">
          {alerts.items.map((item) => {
            const style = SEVERITY_STYLE[item.severity]
            const Icon = style.icon
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`alert-item-${item.id}`}
                onClick={() => handleAlertClick(item)}
                className={`text-left w-full rounded-xl border border-border border-l-4 ${style.border} bg-page/60 hover:bg-page p-3 transition-colors flex items-start justify-between gap-3 cursor-pointer`}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center gap-2">
                    <Icon className="w-3.5 h-3.5 shrink-0 text-text" />
                    <span className="text-xs font-bold text-text truncate">{item.title}</span>
                  </div>
                  <p className="text-[11px] text-text-muted leading-snug">{item.description}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-2 py-0.5 rounded-full border text-[11px] font-bold ${style.badge}`}
                  >
                    {item.count}
                  </span>
                  <ChevronRight className="w-3.5 h-3.5 text-text-muted" />
                </div>
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}
