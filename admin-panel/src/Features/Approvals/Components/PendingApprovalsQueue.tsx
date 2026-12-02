import { useState, useMemo } from 'react'
import {
  ShieldCheck,
  Clock,
  CheckCircle2,
  ArrowRight,
  X,
  AlertCircle,
  RefreshCw,
  Plus,
  Info,
} from 'lucide-react'
import { ApprovalBadge } from './ApprovalBadge'
import { TwoPersonSignOffModal } from './TwoPersonSignOffModal'
import { ApprovalDetailModal } from './ApprovalDetailModal'
import { CreateApprovalModal } from './CreateApprovalModal'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { extractErrorMessage } from '@/Store/UseToastStore'
import { useApprovals, useDecideApprovalMutation } from '../Hooks/UseApprovalsQueries'
import {
  mapApprovalRecordToItem,
  type ApprovalItem,
  type BackendApprovalStatus,
  type ApprovalRequestType,
} from '../Types'

export interface PendingApprovalsQueueProps {
  isOpen: boolean
  onClose: () => void
}

type StatusFilterTab = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'

function renderSlaBadge(slaDeadline?: string) {
  if (!slaDeadline) return null
  const deadline = new Date(slaDeadline).getTime()
  const diff = deadline - Date.now()

  if (diff <= 0) {
    return (
      <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-rose-50 text-rose-700 border border-rose-200">
        <Clock className="w-3 h-3 text-rose-600 shrink-0" />
        <span>SLA Breached</span>
      </span>
    )
  }

  const hours = Math.floor(diff / (1000 * 60 * 60))
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60))

  return (
    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-indigo-50 text-indigo-700 border border-indigo-200">
      <Clock className="w-3 h-3 text-indigo-600 shrink-0" />
      <span>{hours > 0 ? `${hours}h ${minutes}m left` : `${minutes}m left`}</span>
    </span>
  )
}

export function PendingApprovalsQueue({ isOpen, onClose }: PendingApprovalsQueueProps) {
  const [selectedItem, setSelectedItem] = useState<ApprovalItem | null>(null)
  const [inspectApprovalId, setInspectApprovalId] = useState<string | null>(null)
  const [isCreateOpen, setIsCreateOpen] = useState(false)
  const [statusTab, setStatusTab] = useState<StatusFilterTab>('PENDING')
  const [requestTypeFilter, setRequestTypeFilter] = useState<ApprovalRequestType | 'ALL'>('ALL')

  const currentAdmin = useAuthStore((state) => state.admin)
  const { activeRegions } = useActiveRegions()
  const { can, isSuperAdmin, hasRole } = usePermission()

  const queryParams = useMemo(() => {
    return {
      status: statusTab === 'ALL' ? undefined : (statusTab as BackendApprovalStatus),
      requestType: requestTypeFilter === 'ALL' ? undefined : requestTypeFilter,
      limit: 50,
    }
  }, [statusTab, requestTypeFilter])

  const { data, isLoading, isError, error, refetch } = useApprovals(queryParams)
  const decideMutation = useDecideApprovalMutation()

  const items = useMemo(() => {
    return (data?.items || []).map(mapApprovalRecordToItem)
  }, [data?.items])

  if (!isOpen) return null

  // Role permissions: Decision actions are restricted to SUPER_ADMIN, ADMIN, and LEAD_HEAD (PRD FR-103)
  const canDecide = isSuperAdmin || hasRole('SUPER_ADMIN', 'ADMIN', 'LEAD_HEAD')

  // Filter items by region and permissions (PRD FR-103 & FR-201)
  const visibleItems = items.filter((item) => {
    if (!isSuperAdmin && item.region && activeRegions.length > 0 && !activeRegions.includes(item.region)) {
      return false
    }
    return isSuperAdmin || can('approvals:act') || can('approvals:view')
  })

  const handleSignOff = async (action: 'APPROVE' | 'REJECT', notes?: string) => {
    if (!selectedItem) return

    await decideMutation.mutateAsync({
      id: selectedItem.id,
      payload: {
        decision: action,
        rejectionReason: notes,
      },
    })

    setSelectedItem(null)
  }

  const selectedInspectItem = visibleItems.find((it) => it.id === inspectApprovalId)
  const isInspectMaker = Boolean(currentAdmin?.id && currentAdmin.id === selectedInspectItem?.makerId)

  return (
    <>
      <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-2xs flex justify-end animate-in fade-in duration-150">
        <div className="w-full max-w-md bg-surface h-full shadow-2xl flex flex-col border-l border-border animate-in slide-in-from-right duration-200">
          {/* Header */}
          <div className="px-5 py-4 border-b border-border bg-surface-muted/30 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-primary" />
                <div>
                  <h2 className="text-sm font-bold text-text">Pending Approvals Queue</h2>
                  <p className="text-[11px] text-text-muted">Two-person dual-control review desk</p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsCreateOpen(true)}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:bg-primary-hover transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Request</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-1.5 rounded-lg text-text-muted hover:text-text hover:bg-surface transition-colors cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Status Tabs */}
            <div className="flex items-center gap-1 p-0.5 bg-surface-muted border border-border rounded-xl">
              {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((tab) => {
                const isActive = statusTab === tab
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setStatusTab(tab)}
                    className={`flex-1 py-1 text-[11px] font-semibold rounded-lg transition-all cursor-pointer text-center ${
                      isActive
                        ? 'bg-surface text-foreground shadow-2xs'
                        : 'text-text-muted hover:text-foreground'
                    }`}
                  >
                    {tab === 'PENDING'
                      ? 'Pending'
                      : tab === 'APPROVED'
                        ? 'Approved'
                        : tab === 'REJECTED'
                          ? 'Rejected'
                          : 'All'}
                  </button>
                )
              })}
            </div>

            {/* Request Type Filter */}
            <div className="flex items-center justify-between gap-2 pt-0.5">
              <span className="text-[11px] font-medium text-text-muted">Type Filter:</span>
              <select
                value={requestTypeFilter}
                onChange={(e) => setRequestTypeFilter(e.target.value as ApprovalRequestType | 'ALL')}
                className="bg-surface border border-border rounded-lg px-2 py-1 text-[11px] text-text focus:outline-none focus:ring-1 focus:ring-primary"
              >
                <option value="ALL">All Request Types</option>
                <option value="COMPANY_CREDIT_LIMIT">Credit Limits</option>
                <option value="CLIENT_PRICE_CHART">Price Charts</option>
                <option value="OUTSOURCED_PAYOUT">Outsourced Payouts</option>
                <option value="BACKDATED_TRIP">Back-Dated Trips</option>
                <option value="DRIVER_SALARY_CHANGE">Salary Changes</option>
                <option value="GENERAL">General</option>
              </select>
            </div>
          </div>

          {/* List */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {isLoading ? (
              <div className="space-y-3" data-testid="approvals-skeleton">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="p-3.5 rounded-xl border border-border bg-surface-muted/40 animate-pulse space-y-2.5"
                  >
                    <div className="flex justify-between items-center">
                      <div className="h-3 w-28 bg-surface-muted rounded" />
                      <div className="h-4 w-20 bg-surface-muted rounded-full" />
                    </div>
                    <div className="h-4 w-44 bg-surface-muted rounded" />
                    <div className="h-3 w-full bg-surface-muted rounded" />
                  </div>
                ))}
              </div>
            ) : isError ? (
              <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-center space-y-2.5">
                <AlertCircle className="w-6 h-6 text-rose-500 mx-auto" />
                <p className="text-xs font-semibold text-rose-900">
                  Failed to load approvals queue
                </p>
                {error && (
                  <p className="text-[11px] text-rose-700">
                    {extractErrorMessage(error)}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => refetch()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-rose-300 rounded-lg text-xs font-semibold text-rose-700 hover:bg-rose-50 transition-colors cursor-pointer shadow-2xs"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              </div>
            ) : visibleItems.length === 0 ? (
              <div className="py-12 text-center text-xs text-text-muted">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                <p className="font-semibold text-text">Queue is all clear!</p>
                <p className="mt-1">No items found for the current filter criteria.</p>
              </div>
            ) : (
              visibleItems.map((item) => {
                const isPending = item.status === 'PENDING_CHECKER'
                // Anti-self-approval rule (PRD FR-103, FR-1202, INV-P2-01)
                const isMaker = Boolean(currentAdmin?.id && currentAdmin.id === item.makerId)

                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-xl border border-border bg-surface hover:border-primary/40 hover:shadow-xs transition-all space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-mono font-bold text-primary block">
                            {item.entityReference}
                          </span>
                          {item.rawRecord?.requestType && (
                            <span className="px-1.5 py-0.2 rounded bg-primary/10 text-primary text-[9px] font-semibold uppercase tracking-wider">
                              {item.rawRecord.requestType.replace(/_/g, ' ')}
                            </span>
                          )}
                          {item.rawRecord?.targetType && (
                            <span className="text-[10px] text-text-muted">
                              ({item.rawRecord.targetType})
                            </span>
                          )}
                        </div>
                        <h3 className="text-xs font-bold text-text mt-0.5 truncate">{item.title}</h3>
                      </div>
                      <ApprovalBadge status={item.status} />
                    </div>

                    <p className="text-[11px] text-text-muted line-clamp-2">{item.description}</p>

                    {/* Operational SLA Countdown Indicator */}
                    <div className="flex items-center justify-between text-[11px] pt-1">
                      <div className="flex items-center gap-1.5 text-text-muted">
                        <Clock className="w-3.5 h-3.5" />
                        <span>By {item.makerName}</span>
                        {item.region && (
                          <span className="px-1.5 py-0.2 rounded bg-surface-muted text-[10px] font-semibold border border-border">
                            {item.region}
                          </span>
                        )}
                      </div>
                      {renderSlaBadge(item.slaDeadline)}
                    </div>

                    <div className="pt-2 border-t border-border/60 flex items-center justify-between text-[11px]">
                      <div className="flex items-center gap-2">
                        {isPending && isMaker && (
                          <span
                            data-testid="awaiting-reviewer-badge"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200"
                          >
                            Awaiting 2nd Reviewer
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setInspectApprovalId(item.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-semibold text-text-muted hover:text-text cursor-pointer"
                        >
                          <Info className="w-3.5 h-3.5" />
                          <span>Audit Info</span>
                        </button>
                      </div>

                      {isPending && (
                        <div>
                          {isMaker ? (
                            <button
                              type="button"
                              disabled
                              title="Anti-self-approval rule enforced: A second reviewer must verify this item."
                              className="flex items-center gap-1 text-xs font-semibold text-text-muted opacity-50 cursor-not-allowed"
                            >
                              <span>Review</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          ) : canDecide ? (
                            <button
                              type="button"
                              onClick={() => setSelectedItem(item)}
                              className="flex items-center gap-1 text-xs font-semibold text-primary hover:underline cursor-pointer"
                            >
                              <span>Review</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          ) : (
                            <span className="text-[10px] text-text-muted italic">View only</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )
              })
            )}
          </div>
        </div>
      </div>

      {/* Sign-off Modal */}
      <TwoPersonSignOffModal
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        item={selectedItem}
        onSignOff={handleSignOff}
        isSubmitting={decideMutation.isPending}
      />

      {/* Approval Audit Detail Modal (fetches GET /api/v1/staff/approvals/:id) */}
      <ApprovalDetailModal
        isOpen={Boolean(inspectApprovalId)}
        onClose={() => setInspectApprovalId(null)}
        approvalId={inspectApprovalId}
        onOpenReview={(item) => setSelectedItem(item)}
        canReview={canDecide}
        isMaker={isInspectMaker}
      />

      {/* Create Dual-Control Approval Modal (calls POST /api/v1/staff/approvals) */}
      <CreateApprovalModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
      />
    </>
  )
}
