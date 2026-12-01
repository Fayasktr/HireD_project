import {
  Clock,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  Info,
} from 'lucide-react'
import { ApprovalBadge } from './ApprovalBadge'
import { extractErrorMessage } from '@/Store/UseToastStore'
import type { ApprovalItem } from '../Types'

export interface ApprovalsTableProps {
  items: ApprovalItem[]
  isLoading: boolean
  isError: boolean
  error: unknown
  currentAdminId?: string
  canDecide: boolean
  canDecideStatement?: boolean
  onRetry: () => void
  onInspect: (id: string) => void
  onReview: (item: ApprovalItem) => void
}

function renderSlaBadge(item: ApprovalItem) {
  if (!item.slaDeadline) return <span className="text-xs text-text-muted">—</span>
  const deadline = new Date(item.slaDeadline).getTime()
  const diff = deadline - Date.now()
  const isBreached = item.slaBreached === true || diff <= 0

  if (isBreached) {
    return (
      <div className="flex flex-col gap-1 items-start">
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
          <Clock className="w-3 h-3 text-rose-600 shrink-0" />
          <span>SLA Breached</span>
        </span>
        {item.slaEscalatedAt && (
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
            Escalated to Lead/Head
          </span>
        )}
      </div>
    )
  }

  const hours = Math.floor(diff / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
      <Clock className="w-3 h-3 text-indigo-600 shrink-0" />
      <span>{hours > 0 ? `${hours}h ${minutes}m left` : `${minutes}m left`}</span>
    </span>
  )
}

export function ApprovalsTable({
  items,
  isLoading,
  isError,
  error,
  currentAdminId,
  canDecide,
  canDecideStatement = false,
  onRetry,
  onInspect,
  onReview,
}: ApprovalsTableProps) {
  if (isLoading) {
    return (
      <div className="bg-surface border border-border rounded-2xl p-4 space-y-3" data-testid="approvals-skeleton">
        {[1, 2, 3, 4].map((n) => (
          <div
            key={n}
            className="p-4 rounded-xl border border-border bg-surface-muted/40 animate-pulse flex items-center justify-between gap-4"
          >
            <div className="space-y-2 flex-1">
              <div className="h-3.5 w-32 bg-surface-muted rounded" />
              <div className="h-4 w-56 bg-surface-muted rounded" />
            </div>
            <div className="h-6 w-24 bg-surface-muted rounded-full" />
          </div>
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <div className="p-8 bg-rose-50 border border-rose-200 rounded-2xl text-center space-y-3">
        <AlertCircle className="w-7 h-7 text-rose-500 mx-auto" />
        <p className="text-sm font-semibold text-rose-900">
          Failed to load approvals queue
        </p>
        {Boolean(error) && (
          <p className="text-xs text-rose-700">{extractErrorMessage(error)}</p>
        )}
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white border border-rose-300 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer shadow-2xs"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>Retry</span>
        </button>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-2xl py-14 text-center text-xs text-text-muted">
        <CheckCircle2 className="w-9 h-9 text-emerald-500 mx-auto mb-2.5 opacity-80" />
        <p className="text-sm font-semibold text-text">Queue is all clear!</p>
        <p className="mt-1">No items found for the current filter criteria.</p>
      </div>
    )
  }

  return (
    <div className="bg-surface border border-border rounded-2xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-surface-muted/40 text-[11px] font-bold uppercase tracking-wider text-text-muted">
              <th className="py-3 px-4">Request</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4">Maker &amp; Region</th>
              <th className="py-3 px-4">SLA</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border/70 text-xs">
            {items.map((item) => {
              const isPending = item.status === 'PENDING_CHECKER'
              const isMaker = Boolean(currentAdminId && currentAdminId === item.makerId)

              return (
                <tr key={item.id} className="hover:bg-surface-muted/30 transition-colors">
                  <td className="py-3.5 px-4 max-w-md">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-primary">
                        {item.entityReference}
                      </span>
                      {item.targetTypeLabel && item.entityReference !== item.targetTypeLabel && (
                        <span className="text-[10px] text-text-muted">
                          ({item.targetTypeLabel})
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-text mt-0.5">{item.title}</p>
                    {item.description && (
                      <p className="text-[11px] text-text-muted line-clamp-1 mt-0.5">
                        {item.description}
                      </p>
                    )}
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {item.rawRecord?.requestType ? (
                      <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary text-[10px] font-semibold uppercase tracking-wider">
                        {item.rawRecord.requestType.replace(/_/g, ' ')}
                      </span>
                    ) : (
                      <span className="text-text-muted">—</span>
                    )}
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex flex-col gap-1">
                      <span className="text-xs font-medium text-text">
                        By {item.makerName}
                      </span>
                      {item.region && (
                        <span className="inline-flex w-fit px-1.5 py-0.5 rounded bg-surface-muted text-[10px] font-semibold border border-border text-text-muted">
                          {item.region}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {isPending ? renderSlaBadge(item) : <span className="text-text-muted">—</span>}
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <div className="flex flex-col gap-1 items-start">
                      <ApprovalBadge status={item.status} />
                      {isPending && (isMaker || item.rawRecord?.reviewStage) && (
                        <span
                          data-testid="awaiting-reviewer-badge"
                          className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                        >
                          {item.rawRecord?.reviewStage === 'ADMIN_CONFIRMATION' ? 'Awaiting Admin confirmation'
                            : item.rawRecord?.reviewStage === 'LEAD_HEAD_SIGN_OFF' ? 'Awaiting Lead/Head sign-off'
                              : 'Awaiting 2nd Reviewer'}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-3.5 px-4 whitespace-nowrap text-right">
                    <div className="inline-flex items-center justify-end gap-3">
                      <button
                        type="button"
                        onClick={() => onInspect(item.id)}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-text-muted hover:text-text cursor-pointer"
                      >
                        <Info className="w-3.5 h-3.5" />
                        <span>Audit Info</span>
                      </button>

                      {isPending && (
                        isMaker ? (
                          <button
                            type="button"
                            disabled
                            title="Anti-self-approval rule enforced: A second reviewer must verify this item."
                            className="inline-flex items-center gap-1 text-xs font-semibold text-text-muted opacity-50 cursor-not-allowed"
                          >
                            <span>Review</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (item.rawRecord?.allowedActions?.includes('APPROVE') ?? (canDecide || (canDecideStatement && item.entityType === 'STATEMENT'))) ? (
                          <button
                            type="button"
                            onClick={() => onReview(item)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                          >
                            <span>Review</span>
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-text-muted italic">View only</span>
                        )
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
