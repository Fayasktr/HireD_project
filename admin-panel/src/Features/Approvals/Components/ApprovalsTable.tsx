import {
  Clock,
  CheckCircle2,
  ArrowRight,
  AlertCircle,
  RefreshCw,
  Info,
  Building2,
  User,
  MapPin,
  ShieldCheck,
} from 'lucide-react'
import { ApprovalBadge } from './ApprovalBadge'
import { extractErrorMessage } from '@/Store/UseToastStore'
import type { ApprovalItem } from '../Types'

function formatRequestType(requestType: string): string {
  return requestType
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')
}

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
    <div className="space-y-3">
      {items.map((item) => {
        const isPending = item.status === 'PENDING_CHECKER'
        const isMaker = Boolean(currentAdminId && currentAdminId === item.makerId)
        const canApproveItem =
          item.rawRecord?.allowedActions?.includes('APPROVE') ??
          (canDecide || (canDecideStatement && item.entityType === 'STATEMENT'))

        return (
          <div
            key={item.id}
            className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-2xs hover:border-primary/30 transition-colors"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-start lg:items-center">
              {/* Entity & Request Summary */}
              <div className="sm:col-span-1 lg:col-span-4 flex items-start gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  {item.entityReference && (
                    <p className="text-sm font-bold text-primary truncate">
                      {item.entityReference}
                    </p>
                  )}
                  <p className="text-sm font-semibold text-text mt-0.5 leading-snug">
                    {item.title}
                  </p>
                  {item.description && (
                    <p className="text-[11px] text-text-muted line-clamp-1 mt-0.5">
                      {item.description}
                    </p>
                  )}
                  {item.targetTypeLabel && item.entityReference !== item.targetTypeLabel && (
                    <span className="inline-flex w-fit px-2 py-0.5 rounded-md bg-surface-muted border border-border text-[11px] font-medium text-text-muted mt-1.5">
                      {item.targetTypeLabel}
                    </span>
                  )}
                </div>
              </div>

              {/* Request Type, Maker & Region */}
              <div className="sm:col-span-1 lg:col-span-3 sm:border-l sm:border-border/70 sm:pl-5 space-y-2.5 pt-3 sm:pt-0 border-t sm:border-t-0 border-border/60">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    Request Type
                  </p>
                  {item.rawRecord?.requestType ? (
                    <span className="inline-flex mt-1 px-2.5 py-0.5 rounded-md bg-primary/10 text-primary text-[11px] font-semibold">
                      {formatRequestType(item.rawRecord.requestType)}
                    </span>
                  ) : (
                    <span className="text-xs text-text-muted">—</span>
                  )}
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center gap-2">
                    <User className="w-3.5 h-3.5 text-text-muted shrink-0" />
                    <span className="text-[11px] text-text-muted w-12 shrink-0">Maker</span>
                    <span className="font-semibold text-text truncate">By {item.makerName}</span>
                  </div>
                  {item.region && (
                    <div className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-text-muted shrink-0" />
                      <span className="text-[11px] text-text-muted w-12 shrink-0">Region</span>
                      <span className="font-semibold text-text truncate">{item.region}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* SLA & Status */}
              <div className="sm:col-span-1 lg:col-span-3 lg:border-l lg:border-border/70 lg:pl-5 pt-3 lg:pt-0 border-t lg:border-t-0 border-border/60 grid grid-cols-2 lg:grid-cols-1 gap-3 lg:gap-2.5">
                <div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span>SLA</span>
                  </div>
                  <div className="mt-1">
                    {isPending ? renderSlaBadge(item) : <span className="text-xs text-text-muted">—</span>}
                  </div>
                </div>

                <div>
                  <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-text-muted">
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    <span>Status</span>
                  </div>
                  <div className="mt-1 flex flex-col gap-1.5 items-start">
                    <ApprovalBadge status={item.status} />
                    {isPending && (isMaker || item.rawRecord?.reviewStage) && (
                      <span
                        data-testid="awaiting-reviewer-badge"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                      >
                        {item.rawRecord?.reviewStage === 'ADMIN_CONFIRMATION'
                          ? 'Awaiting Admin confirmation'
                          : item.rawRecord?.reviewStage === 'LEAD_HEAD_SIGN_OFF'
                            ? 'Awaiting Lead/Head sign-off'
                            : 'Awaiting 2nd Reviewer'}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="sm:col-span-1 lg:col-span-2 sm:border-l lg:border-l-0 sm:border-border/70 sm:pl-5 lg:pl-0 flex flex-row lg:flex-col items-center sm:items-end justify-between sm:justify-end gap-2.5 pt-3 lg:pt-0 border-t lg:border-t-0 border-border/60 self-stretch lg:self-center">
                {isPending && (
                  isMaker ? (
                    <button
                      type="button"
                      disabled
                      title="Anti-self-approval rule enforced: A second reviewer must verify this item."
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-border bg-surface-muted/40 text-xs font-semibold text-text-muted opacity-50 cursor-not-allowed"
                    >
                      <span>Review</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : canApproveItem ? (
                    <button
                      type="button"
                      onClick={() => onReview(item)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-primary/25 bg-surface text-xs font-semibold text-primary hover:bg-primary/5 transition-colors cursor-pointer"
                    >
                      <span>Review</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <span className="text-[11px] text-text-muted italic">View only</span>
                  )
                )}

                <button
                  type="button"
                  onClick={() => onInspect(item.id)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-text-muted hover:text-text transition-colors cursor-pointer"
                >
                  <Info className="w-3.5 h-3.5" />
                  <span>Audit Info</span>
                </button>
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
