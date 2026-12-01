import { useSearchParams } from 'react-router-dom'
import { useState, useMemo, useEffect } from 'react'
import { ShieldCheck, RefreshCw, Search, Clock, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react'
import { ApprovalsTable } from '../Components/ApprovalsTable'
import { TwoPersonSignOffModal } from '../Components/TwoPersonSignOffModal'
import { ApprovalDetailModal } from '../Components/ApprovalDetailModal'
import { useActiveRegions } from '@/Hooks/UseActiveRegions'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { useApprovals, useDecideApprovalMutation } from '../Hooks/UseApprovalsQueries'
import {
  mapApprovalRecordToItem,
  type ApprovalItem,
  type BackendApprovalStatus,
  type ApprovalRequestType,
} from '../Types'

type StatusFilterTab = 'PENDING' | 'APPROVED' | 'REJECTED' | 'ALL'

const PAGE_LIMIT = 20

export function ApprovalsPage() {
  const [selectedItem, setSelectedItem] = useState<ApprovalItem | null>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const inspectApprovalId = searchParams.get('approval')
  const setInspectApprovalId = (id: string | null) => {
    setSearchParams(previous => {
      const next = new URLSearchParams(previous)
      if (id) next.set('approval', id)
      else next.delete('approval')
      return next
    }, { replace: true })
  }
  const [statusTab, setStatusTab] = useState<StatusFilterTab>('PENDING')
  const [requestTypeFilter, setRequestTypeFilter] = useState<ApprovalRequestType | 'ALL'>('ALL')
  const [searchQuery, setSearchQuery] = useState('')
  const [page, setPage] = useState(1)
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const currentAdmin = useAuthStore((state) => state.admin)
  const { activeRegions, isAllSelected } = useActiveRegions()
  const { can, isSuperAdmin, hasRole } = usePermission()

  const queryParams = useMemo(() => {
    return {
      status: statusTab === 'ALL' ? undefined : (statusTab as BackendApprovalStatus),
      requestType: requestTypeFilter === 'ALL' ? undefined : requestTypeFilter,
      page,
      limit: PAGE_LIMIT,
    }
  }, [statusTab, requestTypeFilter, page])

  const { data, isLoading, isFetching, isError, error, refetch } = useApprovals(queryParams)
  const decideMutation = useDecideApprovalMutation()

  const items = useMemo(() => {
    return (data?.items || []).map(mapApprovalRecordToItem)
  }, [data?.items])

  const canDecide = isSuperAdmin || hasRole('SUPER_ADMIN', 'ADMIN', 'LEAD_HEAD')
  const isAccounts = hasRole('ACCOUNTS')

  const visibleItems = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()
    return items.filter((item) => {
      if (!isAllSelected && item.region && item.region !== 'Global' && activeRegions.length > 0 && !activeRegions.includes(item.region)) {
        return false
      }
      if (!(isSuperAdmin || can('approvals:act') || can('approvals:view'))) {
        return false
      }
      if (!query) return true
      return (
        item.title.toLowerCase().includes(query) ||
        item.entityReference.toLowerCase().includes(query) ||
        item.makerName.toLowerCase().includes(query) ||
        (item.description?.toLowerCase().includes(query) ?? false)
      )
    })
  }, [items, isAllSelected, isSuperAdmin, activeRegions, can, searchQuery])

  const metrics = useMemo(() => {
    let pending = 0
    let approved = 0
    let rejected = 0
    let slaBreached = 0

    for (const item of visibleItems) {
      if (item.status === 'PENDING_CHECKER' || item.status === 'PENDING_MAKER') {
        pending += 1
        const isBreached =
          item.slaBreached === true ||
          Boolean(item.slaDeadline && new Date(item.slaDeadline).getTime() <= now)
        if (isBreached) {
          slaBreached += 1
        }
      } else if (item.status === 'APPROVED') {
        approved += 1
      } else if (item.status === 'REJECTED') {
        rejected += 1
      }
    }
    return { pending, approved, rejected, slaBreached }
  }, [visibleItems, now])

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

  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_LIMIT))

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-text">Approvals Queue</h2>
            <p className="text-xs text-text-muted">
              Changes to price charts, credit limits, payouts, and backdated trips appear here for dual-control review
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-border bg-surface text-xs font-semibold text-text hover:bg-surface-muted transition-colors cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-surface border border-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">Pending</p>
            <p className="text-2xl font-bold text-text mt-1">{metrics.pending}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <Clock className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">Approved</p>
            <p className="text-2xl font-bold text-text mt-1">{metrics.approved}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">Rejected</p>
            <p className="text-2xl font-bold text-text mt-1">{metrics.rejected}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
            <XCircle className="w-4 h-4" />
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-4 flex items-center justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">SLA Breached</p>
            <p className="text-2xl font-bold text-text mt-1">{metrics.slaBreached}</p>
          </div>
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-surface-muted border border-border rounded-xl w-full lg:w-auto">
          {(['PENDING', 'APPROVED', 'REJECTED', 'ALL'] as const).map((tab) => {
            const isActive = statusTab === tab
            return (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setStatusTab(tab)
                  setPage(1)
                }}
                className={`flex-1 lg:flex-initial px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-all cursor-pointer text-center ${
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

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, ref, or maker..."
              aria-label="Search approvals"
              className="w-full sm:w-56 pl-8 pr-3 py-1.5 bg-surface border border-border rounded-xl text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <select
            value={requestTypeFilter}
            onChange={(e) => {
              setRequestTypeFilter(e.target.value as ApprovalRequestType | 'ALL')
              setPage(1)
            }}
            aria-label="Filter by request type"
            className="bg-surface border border-border rounded-xl px-3 py-1.5 text-xs text-text focus:outline-none focus:ring-1 focus:ring-primary"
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

      {/* Approvals Table */}
      <ApprovalsTable
        items={visibleItems}
        isLoading={isLoading}
        isError={isError}
        error={error}
        currentAdminId={currentAdmin?.id}
        canDecide={canDecide}
        canDecideStatement={canDecide || isAccounts}
        onRetry={() => void refetch()}
        onInspect={(id) => setInspectApprovalId(id)}
        onReview={(item) => setSelectedItem(item)}
      />

      {/* Pagination */}
      {total > PAGE_LIMIT && (
        <div className="flex items-center justify-between text-xs text-text-muted px-1">
          <span>
            Showing page {page} of {totalPages} ({total} total)
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-3 py-1.5 rounded-lg border border-border bg-surface text-text font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Previous
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-3 py-1.5 rounded-lg border border-border bg-surface text-text font-semibold disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <TwoPersonSignOffModal
        key={selectedItem?.id || 'sign-off-modal'}
        isOpen={Boolean(selectedItem)}
        onClose={() => setSelectedItem(null)}
        item={selectedItem}
        onSignOff={handleSignOff}
        isSubmitting={decideMutation.isPending}
      />

      <ApprovalDetailModal
        isOpen={Boolean(inspectApprovalId)}
        onClose={() => setInspectApprovalId(null)}
        approvalId={inspectApprovalId}
        onOpenReview={(item) => setSelectedItem(item)}
        canReview={canDecide || (isAccounts && selectedInspectItem?.entityType === 'STATEMENT')}
        isMaker={isInspectMaker}
      />
    </div>
  )
}

export default ApprovalsPage
