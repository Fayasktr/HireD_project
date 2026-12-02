import { useSearchParams } from 'react-router-dom'
import { useState, useMemo, useEffect } from 'react'
import { ShieldCheck, RefreshCw, Search, Clock, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react'
import { SegmentedTabs, Select } from '@/Components/Ui'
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
      <div className="rounded-2xl border border-border bg-surface overflow-hidden shadow-2xs select-none">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border">
          <div className="bg-surface p-4 sm:p-5 flex flex-col justify-between hover:bg-page/60 transition-colors group">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted group-hover:text-text transition-colors">Pending Review</span>
              <Clock className="w-3.5 h-3.5 text-primary opacity-80" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-text mt-2.5 tabular-nums tracking-tight">{metrics.pending}</p>
          </div>

          <div className="bg-surface p-4 sm:p-5 flex flex-col justify-between hover:bg-page/60 transition-colors group">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted group-hover:text-text transition-colors">Approved</span>
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 opacity-80" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-text mt-2.5 tabular-nums tracking-tight">{metrics.approved}</p>
          </div>

          <div className="bg-surface p-4 sm:p-5 flex flex-col justify-between hover:bg-page/60 transition-colors group">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted group-hover:text-text transition-colors">Rejected</span>
              <XCircle className="w-3.5 h-3.5 text-rose-600 opacity-80" />
            </div>
            <p className="text-2xl sm:text-3xl font-bold text-text mt-2.5 tabular-nums tracking-tight">{metrics.rejected}</p>
          </div>

          <div className={`bg-surface p-4 sm:p-5 flex flex-col justify-between hover:bg-page/60 transition-colors group relative overflow-hidden ${metrics.slaBreached > 0 ? 'bg-rose-50/20' : ''}`}>
            {metrics.slaBreached > 0 && <div className="absolute top-0 left-0 right-0 h-0.5 bg-rose-600" />}
            <div className="flex items-center justify-between">
              <span className={`text-[11px] font-semibold uppercase tracking-wider ${metrics.slaBreached > 0 ? 'text-rose-600' : 'text-text-muted'}`}>SLA Breached</span>
              <AlertTriangle className={`w-3.5 h-3.5 ${metrics.slaBreached > 0 ? 'text-rose-600' : 'text-amber-500'}`} />
            </div>
            <p className={`text-2xl sm:text-3xl font-bold mt-2.5 tabular-nums tracking-tight ${metrics.slaBreached > 0 ? 'text-rose-600' : 'text-text'}`}>
              {metrics.slaBreached}
            </p>
          </div>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="bg-surface border border-border rounded-2xl p-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        <SegmentedTabs<StatusFilterTab>
          ariaLabel="Approval status filter"
          value={statusTab}
          onChange={(tab) => {
            setStatusTab(tab)
            setPage(1)
          }}
          items={[
            { id: 'PENDING', label: 'Pending' },
            { id: 'APPROVED', label: 'Approved' },
            { id: 'REJECTED', label: 'Rejected' },
            { id: 'ALL', label: 'All' },
          ]}
        />

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search title, ref, or maker..."
              aria-label="Search approvals"
              className="w-full sm:w-56 h-8 pl-8 pr-3 bg-surface border border-border rounded-xl text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-1 focus:ring-primary"
            />
          </div>

          <div className="w-full sm:w-48">
            <Select
              size="sm"
              value={requestTypeFilter}
              onChange={(val) => {
                setRequestTypeFilter(val as ApprovalRequestType | 'ALL')
                setPage(1)
              }}
              options={[
                { value: 'ALL', label: 'All Request Types' },
                { value: 'COMPANY_CREDIT_LIMIT', label: 'Credit Limits' },
                { value: 'CLIENT_PRICE_CHART', label: 'Price Charts' },
                { value: 'OUTSOURCED_PAYOUT', label: 'Outsourced Payouts' },
                { value: 'BACKDATED_TRIP', label: 'Back-Dated Trips' },
                { value: 'DRIVER_SALARY_CHANGE', label: 'Salary Changes' },
                { value: 'GENERAL', label: 'General' },
              ]}
            />
          </div>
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
