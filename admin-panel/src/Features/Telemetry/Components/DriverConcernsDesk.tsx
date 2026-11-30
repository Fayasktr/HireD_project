import { useMutation } from '@tanstack/react-query'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { telemetryApi } from '../Api/TelemetryApi'
import React, { useState, useEffect, useRef } from 'react'
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  XCircle,
  Phone,
  Search,
  Clock,
  MapPin,
  Check,
  X,
  ShieldAlert,
  RotateCw,
  Filter,
  UserCheck,
  CheckCheck,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { toast } from '@/Store/UseToastStore'
import { useDebounce } from '@/Hooks/UseDebounce'
import {
  useDriverConcerns,
  useApproveConcern,
  useRejectConcern,
} from '../Hooks/UseTelemetryQueries'
import { RejectConcernModal } from './RejectConcernModal'
import { AcceptIncidentModal } from './AcceptIncidentModal'
import { ApproveLeaveModal } from './ApproveLeaveModal'
import { ReassignDriverConcernModal } from './ReassignDriverConcernModal'
import { formatConcernRemark } from '../Utils/FormatRemark'
import {
  DriverConcernsFilterDrawer,
} from './DriverConcernsFilterDrawer'
import type {
  DriverConcernItem,
  ConcernType,
  ConcernStatus,
} from '../Types'

interface DriverConcernsDeskProps {
  onRefresh?: () => void
}

export const DriverConcernsDesk: React.FC<DriverConcernsDeskProps> = ({ onRefresh }) => {
  const [selectedType, setSelectedType] = useState<'ALL' | ConcernType>('ALL')
  const [selectedStatus, setSelectedStatus] = useState<'ALL' | ConcernStatus>('ALL')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const limit = 10
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState(false)

  const debouncedSearch = useDebounce(search.trim(), 300)

  // Reset to first page only when search query or category/status filters actually change
  const prevFilterRef = useRef({ debouncedSearch, selectedType, selectedStatus })
  useEffect(() => {
    const prev = prevFilterRef.current
    if (
      prev.debouncedSearch !== debouncedSearch ||
      prev.selectedType !== selectedType ||
      prev.selectedStatus !== selectedStatus
    ) {
      prevFilterRef.current = { debouncedSearch, selectedType, selectedStatus }
      setPage(1)
    }
  }, [debouncedSearch, selectedType, selectedStatus])

  const activeFiltersCount =
    (selectedType !== 'ALL' ? 1 : 0) +
    (selectedStatus !== 'ALL' ? 1 : 0)

  const [activeConcernToReject, setActiveConcernToReject] = useState<DriverConcernItem | null>(null)
  const [activeConcernToAccept, setActiveConcernToAccept] = useState<DriverConcernItem | null>(null)
  const [activeConcernToApproveLeave, setActiveConcernToApproveLeave] = useState<DriverConcernItem | null>(null)
  const [activeConcernToReassign, setActiveConcernToReassign] = useState<DriverConcernItem | null>(null)

  const { data, isLoading, isFetching, refetch } = useDriverConcerns({
    type: selectedType,
    status: selectedStatus,
    search: debouncedSearch || undefined,
    page,
    limit,
  })

  const { hasRole } = usePermission()
  const canDecideConcern = hasRole('SUPER_ADMIN', 'ADMIN')
  const canAcknowledge = canDecideConcern || hasRole('OPERATIONS_EXECUTIVE')
  const acknowledge = useMutation({
    mutationFn: telemetryApi.acknowledgeConcern,
    onSuccess: () => { void refetch() },
    onError: () => toast.error('Could not acknowledge the incident.'),
  })
  const approveMutation = useApproveConcern()
  const rejectMutation = useRejectConcern()

  const summary = data?.summary
  const concerns = data?.concerns || []
  const pagination = data?.pagination || {
    page: 1,
    limit: 10,
    total: concerns.length,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false,
  }

  const handleConfirmAcceptIncident = async (concern: DriverConcernItem) => {
    try {
      await approveMutation.mutateAsync({
        id: concern.id,
        remark:
          'Emergency incident accepted and logged by operational dispatch. Trip closed and order marked completed.',
      })
      toast.success(
        `Emergency incident for trip ${concern.tripCode} accepted. Trip closed and order completed.`
      )
      setActiveConcernToAccept(null)
      refetch()
    } catch {
      toast.error('Could not accept emergency incident. Please try again.')
    }
  }

  const handleConfirmApproveLeave = async (concern: DriverConcernItem) => {
    try {
      await approveMutation.mutateAsync({
        id: concern.id,
        remark:
          'Pre-trip leave request approved. Relief driver reassignment initiated.',
      })
      toast.success(
        `Pre-trip leave for trip ${concern.tripCode} approved.`
      )
      setActiveConcernToApproveLeave(null)
      // Automatically transition to driver reassignment modal
      setActiveConcernToReassign(concern)
      refetch()
    } catch {
      toast.error('Could not approve leave request. Please try again.')
    }
  }

  const handleRejectConfirm = async (id: string, reason: string) => {
    await rejectMutation.mutateAsync({ id, reason })
    toast.success('Concern rejection reason recorded successfully.')
    setActiveConcernToReject(null)
    refetch()
  }

  return (
    <div className="space-y-6">
      {/* 1. Header & Summary Overview Cards */}
      <div className="grid grid-cols-2 min-[527px]:grid-cols-4 gap-2 sm:gap-2.5">
        {/* Pending Review Card */}
        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-xs font-medium text-text-muted truncate">
              Pending Review
            </span>
            <div className="p-1 sm:p-1.5 rounded-lg bg-amber-500/10 text-amber-600 shrink-0">
              <Clock className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-base sm:text-xl font-bold text-amber-600 tracking-tight">
              {isLoading ? '...' : summary?.pendingCount ?? 0}
            </span>
          </div>
        </div>

        {/* Emergencies Card */}
        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-xs font-medium text-text-muted truncate">
              Emergencies
            </span>
            <div className="p-1 sm:p-1.5 rounded-lg bg-rose-500/10 text-rose-600 shrink-0">
              <ShieldAlert className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-base sm:text-xl font-bold text-rose-600 tracking-tight">
              {isLoading ? '...' : summary?.emergencyCount ?? 0}
            </span>
          </div>
        </div>

        {/* Leave Requests Card */}
        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-xs font-medium text-text-muted truncate">
              Leave Requests
            </span>
            <div className="p-1 sm:p-1.5 rounded-lg bg-indigo-500/10 text-indigo-600 shrink-0">
              <Calendar className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-base sm:text-xl font-bold text-indigo-600 tracking-tight">
              {isLoading ? '...' : summary?.preTripCount ?? 0}
            </span>
          </div>
        </div>

        {/* Resolved Card */}
        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs hover:shadow-xs transition-all flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] sm:text-xs font-medium text-text-muted truncate">
              Resolved
            </span>
            <div className="p-1 sm:p-1.5 rounded-lg bg-emerald-500/10 text-emerald-600 shrink-0">
              <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </div>
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-base sm:text-xl font-bold text-emerald-600 tracking-tight">
              {isLoading
                ? '...'
                : (summary?.approvedCount ?? 0) + (summary?.rejectedCount ?? 0)}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Filter Navigation Bar - Aligned Single Row: Search Bar + Filter Trigger + Refresh */}
      <div className="p-4 rounded-2xl bg-surface border border-border space-y-3 shadow-xs">
        <div className="flex items-center gap-3">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
            <input
              type="text"
              placeholder="Search trip, driver, vehicle..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-9 pr-8 py-2 rounded-xl border border-border bg-page text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text cursor-pointer p-0.5"
                aria-label="Clear input"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Filter Drawer Trigger Button */}
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsFilterDrawerOpen(true)}
            className="relative flex items-center gap-2 text-xs font-semibold cursor-pointer h-9 px-3.5 rounded-xl border-border hover:bg-page shrink-0"
            aria-label="Filters"
          >
            <Filter className="w-3.5 h-3.5 text-text-muted" />
            <span>Filters</span>
            {activeFiltersCount > 0 && (
              <span className="flex items-center justify-center min-w-[20px] h-5 px-1 bg-primary text-white text-[10px] rounded-full font-bold">
                {activeFiltersCount}
              </span>
            )}
          </Button>

          {/* Refresh Button */}
          <button
            type="button"
            onClick={() => {
              refetch()
              onRefresh?.()
            }}
            disabled={isFetching || isLoading}
            className="flex items-center justify-center h-9 w-9 rounded-xl border border-border bg-surface hover:bg-page active:bg-surface-muted transition-colors cursor-pointer shrink-0 shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
            aria-label="Refresh concerns data"
            title="Refresh"
          >
            <RotateCw className={`w-4 h-4 text-text-muted hover:text-text transition-colors ${isFetching ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Active Filter Badges */}
        {activeFiltersCount > 0 && (
          <div className="flex items-center gap-2 flex-wrap pt-2 border-t border-border text-xs">
            <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              Active Filters:
            </span>

            {selectedType !== 'ALL' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-medium text-xs border border-primary/20">
                <span>
                  Category:{' '}
                  {selectedType === 'EMERGENCY'
                    ? 'Emergency Incidents'
                    : 'Scheduled Trip / Leave'}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedType('ALL')}
                  className="hover:text-primary-dark cursor-pointer"
                  aria-label="Remove category filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {selectedStatus !== 'ALL' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-medium text-xs border border-primary/20">
                <span>
                  Status:{' '}
                  {selectedStatus === 'PENDING_REVIEW'
                    ? 'Pending Review'
                    : selectedStatus === 'APPROVED'
                    ? 'Approved'
                    : selectedStatus === 'REJECTED'
                    ? 'Rejected'
                    : selectedStatus === 'CLOSED_BY_ADMIN'
                    ? 'Closed / Reassigned'
                    : selectedStatus}
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedStatus('ALL')}
                  className="hover:text-primary-dark cursor-pointer"
                  aria-label="Remove status filter"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            <button
              type="button"
              onClick={() => {
                setSelectedType('ALL')
                setSelectedStatus('ALL')
              }}
              className="text-xs text-text-muted hover:text-text underline cursor-pointer ml-auto"
            >
              Clear all
            </button>
          </div>
        )}
      </div>

      {/* Filter Drawer */}
      <DriverConcernsFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={{
          concernType: selectedType,
          decisionStatus: selectedStatus,
        }}
        summary={summary}
        onApply={(newFilters) => {
          setSelectedType(newFilters.concernType)
          setSelectedStatus(newFilters.decisionStatus)
          setPage(1)
        }}
        onReset={() => {
          setSelectedType('ALL')
          setSelectedStatus('ALL')
          setPage(1)
        }}
      />

      {/* 3. Concerns Stream / List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="p-12 text-center rounded-2xl bg-surface border border-border">
            <RotateCw className="w-6 h-6 animate-spin text-primary mx-auto mb-2" />
            <p className="text-xs text-text-muted">Loading driver concerns queue...</p>
          </div>
        ) : concerns.length === 0 ? (
          <div className="p-12 text-center rounded-2xl bg-surface border border-border">
            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2 opacity-80" />
            <h3 className="text-sm font-bold text-text">No Driver Concerns Found</h3>
            <p className="text-xs text-text-muted mt-1 max-w-md mx-auto">
              {search.trim()
                ? `No concerns matched your search "${search}". Try refining your keywords or clearing the search filter.`
                : 'There are currently no concerns matching your selected filter criteria. All driver concerns are resolved.'}
            </p>
            {search.trim() && (
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSearch('')
                  setPage(1)
                }}
                className="mt-4 text-xs font-semibold cursor-pointer"
              >
                Clear Search
              </Button>
            )}
          </div>
        ) : (
          concerns.map((item) => {
            const isEmergency = item.type === 'EMERGENCY'
            const isPreTrip = item.type === 'PRE_TRIP'
            const isPending = item.status === 'PENDING_REVIEW'
            const isApproved = item.status === 'APPROVED'
            const isRejected = item.status === 'REJECTED'
            const isClosed = item.status === 'CLOSED_BY_ADMIN'

            return (
              <div
                key={item.id}
                data-testid={`concern-card-${item.id}`}
                className={`p-5 rounded-2xl bg-surface border transition-all shadow-2xs space-y-4 ${
                  isEmergency
                    ? 'border-rose-500/30 hover:border-rose-500/50'
                    : 'border-border hover:border-border/80'
                }`}
              >
                {/* Header row: Category Badge, Trip Code, Status Badge */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {/* Category indicator badge */}
                    {isEmergency ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-rose-500/10 text-rose-600 border border-rose-500/20 uppercase tracking-wide">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        <span>Emergency Incident (Active Trip)</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-indigo-500/10 text-indigo-600 border border-indigo-500/20 uppercase tracking-wide">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>Scheduled Trip Concern (Pre-Trip / Leave)</span>
                      </span>
                    )}

                    {/* Trip Code */}
                    <span className="font-mono font-bold text-xs text-text px-2 py-0.5 bg-page border border-border rounded-lg">
                      {item.tripCode}
                    </span>

                    {/* Company */}
                    <span className="text-xs text-text-muted font-medium">
                      • {item.companyName}
                    </span>
                  </div>

                  {/* Status Badge */}
                  <div>
                    {isPending && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-700 border border-amber-500/30">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Pending Review</span>
                      </span>
                    )}
                    {isApproved && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-700 border border-emerald-500/30">
                        <Check className="w-3.5 h-3.5" />
                        <span>Approved / Accepted</span>
                      </span>
                    )}
                    {isRejected && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-rose-500/10 text-rose-700 border border-rose-500/30">
                        <X className="w-3.5 h-3.5" />
                        <span>Rejected</span>
                      </span>
                    )}
                    {isClosed && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-500/30">
                        <CheckCheck className="w-3.5 h-3.5" />
                        <span>{isPreTrip ? 'Driver Reassigned' : 'Closed • Resolved'}</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Driver Contact & Vehicle Card (Mandatory Requirement) */}
                <div className="p-3.5 rounded-xl bg-page border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-start sm:items-center gap-3">
                    <div className="w-9 h-9 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary font-bold text-xs shrink-0">
                      {item.driver.fullName.charAt(0)}
                    </div>
                    <div>
                      <p className="text-xs font-bold text-text">
                        {item.driver.fullName}
                        <span className="text-text-muted font-normal text-[11px] ml-1.5">
                          ({item.driver.driverCode})
                        </span>
                      </p>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        Vehicle: <span className="font-mono font-semibold text-text">{item.driver.vehicleNumber}</span> • {item.driver.vehicleModel || item.driver.vehicleType} • {item.driver.district}
                      </p>
                    </div>
                  </div>

                  {/* One-Click Call Driver Button */}
                  <div className="self-start sm:self-auto">
                    <a
                      href={`tel:${item.driver.phone}`}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 text-xs font-bold rounded-xl border border-emerald-500/30 transition-all shadow-2xs"
                      title="Direct telephone assistance to driver"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>Call Driver ({item.driver.phone})</span>
                    </a>
                  </div>
                </div>

                {/* Concern Narrative & Route Details */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  {/* Left: Driver Concern Description */}
                  <div className="p-3 rounded-xl bg-surface border border-border space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-text-muted text-[11px] uppercase tracking-wider">
                        Reported Reason:
                      </span>
                      <span className="px-2 py-0.5 font-bold text-[11px] rounded bg-primary/10 text-primary">
                        {item.reason.replace(/_/g, ' ')}
                      </span>
                    </div>

                    <p className="text-text font-medium leading-relaxed">
                      "{item.description}"
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border text-[11px] text-text-muted">
                      <span>Reported: {new Date(item.raisedAt).toLocaleString('en-IN', { hour12: true })}</span>
                      {item.latitude && item.longitude && (
                        <span className="font-mono text-primary flex items-center gap-1">
                          <MapPin className="w-3 h-3" />
                          GPS: {item.latitude.toFixed(4)}, {item.longitude.toFixed(4)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right: Route & Scheduled Details */}
                  <div className="p-3 rounded-xl bg-surface border border-border space-y-2">
                    <span className="font-semibold text-text-muted text-[11px] uppercase tracking-wider">
                      Trip Route & Window:
                    </span>
                    <div className="space-y-1.5 text-[11px]">
                      <p className="text-text truncate">
                        <span className="font-semibold text-text-muted">From: </span>
                        {item.route.pickupAddress}
                      </p>
                      <p className="text-text truncate">
                        <span className="font-semibold text-text-muted">To: </span>
                        {item.route.dropAddress}
                      </p>
                      <p className="text-text-muted pt-1">
                        <span className="font-semibold text-text">Scheduled: </span>
                        {new Date(item.route.scheduledAt).toLocaleString('en-IN', { hour12: true })}
                      </p>
                    </div>
                  </div>
                </div>

                {/* 4. Rejection Reason Banner (if rejected) */}
                {isRejected && item.remark && (
                  <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-900 dark:text-rose-200 space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <XCircle className="w-3.5 h-3.5 text-rose-600" />
                      <span>Rejection Reason / Operational Justification:</span>
                    </p>
                    <p className="pl-5 text-text-muted">{formatConcernRemark(item.remark)}</p>
                  </div>
                )}

                {/* 5. Approval Note (if approved and remark exists) */}
                {isApproved && item.remark && (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-900 dark:text-emerald-200 space-y-1">
                    <p className="font-bold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Approval Note:</span>
                    </p>
                    <p className="pl-5 text-text-muted">{formatConcernRemark(item.remark)}</p>
                  </div>
                )}

                {/* 5b. Reassignment & Resolution Note (if closed/reassigned and remark exists) */}
                {isClosed && item.remark && (
                  <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/30 text-xs text-purple-900 dark:text-purple-200 space-y-1">
                    <p className="font-bold flex items-center gap-1.5 text-purple-700 dark:text-purple-300">
                      <UserCheck className="w-3.5 h-3.5 text-purple-600" />
                      <span>{isPreTrip ? 'Relief Driver Reassigned:' : 'Resolution & Closure Summary:'}</span>
                    </p>
                    <p className="pl-5 text-text-muted">{formatConcernRemark(item.remark)}</p>
                  </div>
                )}

                {/* 6. Action Buttons Bar */}
                {isPending && isEmergency && canAcknowledge && (
                  item.acknowledgedAt
                    ? <p className="text-sm text-text-muted">Acknowledged</p>
                    : <Button type="button" variant="outline" disabled={acknowledge.isPending} onClick={() => acknowledge.mutate(item.id)}>
                        Acknowledge incident
                      </Button>
                )}
                {isPending && canDecideConcern && (
                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setActiveConcernToReject(item)}
                      disabled={rejectMutation.isPending || approveMutation.isPending}
                      className="h-8 px-3.5 text-xs font-semibold text-rose-600 border-rose-500/30 hover:bg-rose-500/10 gap-1.5 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Reject</span>
                    </Button>

                    <Button
                      type="button"
                      onClick={() =>
                        isEmergency
                          ? setActiveConcernToAccept(item)
                          : setActiveConcernToApproveLeave(item)
                      }
                      disabled={approveMutation.isPending || rejectMutation.isPending}
                      className="h-8 px-4 text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white gap-1.5 shadow-xs cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {isEmergency ? 'Close Trip' : 'Approve Leave'}
                      </span>
                    </Button>
                  </div>
                )}

                {isApproved && isPreTrip && !isClosed && (
                  <div className="flex items-center justify-end gap-3 pt-3 border-t border-border">
                    <Button
                      type="button"
                      onClick={() => setActiveConcernToReassign(item)}
                      className="h-8 px-4 text-xs font-semibold bg-primary hover:bg-primary/90 text-white gap-1.5 shadow-xs cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>Reassign a Driver</span>
                    </Button>
                  </div>
                )}
              </div>
            )
          })
        )}
      </div>

      {/* 4. Pagination Controls Footer */}
      {!isLoading && concerns.length > 0 && pagination && (pagination.totalPages > 1 || pagination.total > limit) && (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-border bg-surface text-xs shadow-2xs">
          <p className="text-text-muted">
            Showing Page <span className="font-semibold text-text">{pagination.page}</span> of{' '}
            <span className="font-semibold text-text">{pagination.totalPages}</span>{' '}
            ({pagination.total} total {pagination.total === 1 ? 'concern' : 'concerns'})
          </p>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="outline"
              disabled={pagination.page <= 1 || isLoading || isFetching}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="py-1 px-3 text-xs h-8 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Previous Page"
            >
              Previous
            </Button>
            <div className="flex items-center gap-1">
              {Array.from({ length: pagination.totalPages }, (_, i) => i + 1)
                .filter((p) => {
                  if (pagination.totalPages <= 5) return true
                  return p === 1 || p === pagination.totalPages || Math.abs(p - pagination.page) <= 1
                })
                .map((p, idx, arr) => {
                  const prev = arr[idx - 1]
                  const showEllipsis = prev && p - prev > 1
                  return (
                    <React.Fragment key={p}>
                      {showEllipsis && <span className="px-1 text-text-muted">...</span>}
                      <button
                        type="button"
                        onClick={() => setPage(p)}
                        disabled={isLoading || isFetching}
                        aria-current={p === pagination.page ? 'page' : undefined}
                        className={`min-w-[32px] h-8 px-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                          p === pagination.page
                            ? 'bg-primary text-white shadow-2xs'
                            : 'bg-page hover:bg-surface text-text border border-border'
                        }`}
                      >
                        {p}
                      </button>
                    </React.Fragment>
                  )
                })}
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={pagination.page >= pagination.totalPages || isLoading || isFetching}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="py-1 px-3 text-xs h-8 cursor-pointer disabled:cursor-not-allowed"
              aria-label="Next Page"
            >
              Next
            </Button>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      <RejectConcernModal
        concern={activeConcernToReject}
        isOpen={Boolean(activeConcernToReject)}
        onClose={() => setActiveConcernToReject(null)}
        onConfirm={handleRejectConfirm}
        isSubmitting={rejectMutation.isPending}
      />

      {/* Accept Emergency Incident Modal */}
      <AcceptIncidentModal
        concern={activeConcernToAccept}
        isOpen={Boolean(activeConcernToAccept)}
        onClose={() => setActiveConcernToAccept(null)}
        onConfirm={handleConfirmAcceptIncident}
        isSubmitting={approveMutation.isPending}
      />

      {/* Approve Leave Modal */}
      <ApproveLeaveModal
        concern={activeConcernToApproveLeave}
        isOpen={Boolean(activeConcernToApproveLeave)}
        onClose={() => setActiveConcernToApproveLeave(null)}
        onConfirm={handleConfirmApproveLeave}
        isSubmitting={approveMutation.isPending}
      />

      {/* Reassign Driver Modal */}
      <ReassignDriverConcernModal
        concern={activeConcernToReassign}
        isOpen={Boolean(activeConcernToReassign)}
        onClose={() => setActiveConcernToReassign(null)}
        onSuccess={() => refetch()}
      />
    </div>
  )
}
