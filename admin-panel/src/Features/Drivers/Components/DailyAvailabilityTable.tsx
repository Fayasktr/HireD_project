import React, { useState, useEffect } from 'react'
import {
  Calendar,
  Clock,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RefreshCw,
  Plus,
  Phone,
  FileText,
  FolderCheck,
  MoreHorizontal,
  User,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Modal } from '@/Components/Ui/Modal'
import { RegionFilterDropdown } from '@/Components/Ui/RegionFilterDropdown'
import {
  useLeaveRequests,
  useReviewLeaveRequest,
  useSetFirstWeekAvailability,
} from '../Hooks/UseDriverQueries'
import { toast } from '@/Store/UseToastStore'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import type { LeaveRequestRecord } from '../Types'

interface DailyAvailabilityTableProps {
  onSelectDriverId?: (driverId: string) => void
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000
const HOUR_MS = 60 * 60 * 1000
const DAY_MS = 24 * HOUR_MS

function getWorkingMinutesRemaining(nowMs: number, dueMs: number): number {
  if (dueMs <= nowMs) return Math.ceil((dueMs - nowMs) / 60000)

  const istNow = nowMs + IST_OFFSET_MS
  const istDue = dueMs + IST_OFFSET_MS
  let dayStart = Math.floor(istNow / DAY_MS) * DAY_MS
  let totalMs = 0

  while (dayStart < istDue) {
    const workStart = dayStart + 9 * HOUR_MS
    const workEnd = dayStart + 21 * HOUR_MS
    const overlapStart = Math.max(istNow, workStart)
    const overlapEnd = Math.min(istDue, workEnd)
    if (overlapEnd > overlapStart) {
      totalMs += overlapEnd - overlapStart
    }
    dayStart += DAY_MS
  }

  return totalMs > 0 ? Math.ceil(totalMs / 60000) : Math.ceil((dueMs - nowMs) / 60000)
}

/**
 * Calculates remaining working-hours time for the 3-hour resolution window (PRD FR-406).
 */
function getResponseTimerStatus(slaDueAt?: string | null, escalatedAt?: string | null) {
  if (escalatedAt) {
    return { isOverdue: true, label: 'ESCALATED TO HEAD', color: 'bg-rose-100 text-rose-800 border-rose-300' }
  }

  if (!slaDueAt) return { isOverdue: false, label: '—', color: 'border-border text-text-muted' }

  const nowMs = Date.now()
  const dueMs = new Date(slaDueAt).getTime()
  if (dueMs <= nowMs) {
    return {
      isOverdue: true,
      label: 'Overdue',
      color: 'bg-rose-100 text-rose-800 border-rose-300 animate-pulse',
    }
  }

  const remainingMinutes = getWorkingMinutesRemaining(nowMs, dueMs)
  const hours = Math.floor(remainingMinutes / 60)
  const mins = remainingMinutes % 60
  const timeText = hours > 0 ? `${hours}h ${mins}m` : `${mins}m`

  if (remainingMinutes <= 60) {
    return {
      isOverdue: false,
      label: `${timeText} left (Urgent)`,
      color: 'bg-amber-100 text-amber-800 border-amber-300 font-bold',
    }
  }

  return {
    isOverdue: false,
    label: `${timeText} remaining`,
    color: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  }
}

export const DailyAvailabilityTable: React.FC<DailyAvailabilityTableProps> = ({
  onSelectDriverId,
}) => {
  const [selectedRegionIds, setSelectedRegionIds] = useState<string[]>([])
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED'>('PENDING')
  const [rejectingRequest, setRejectingRequest] = useState<LeaveRequestRecord | null>(null)
  const [rejectReason, setRejectReason] = useState<string>('')
  const [isFirstWeekModalOpen, setIsFirstWeekModalOpen] = useState(false)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null)

  // First-week form state (FR-401)
  const [firstWeekDriverId, setFirstWeekDriverId] = useState('')
  const [firstWeekDays, setFirstWeekDays] = useState<Array<{ date: string; available: boolean }>>(() => {
    const days: Array<{ date: string; available: boolean }> = []
    const base = new Date()
    for (let i = 1; i <= 7; i++) {
      const d = new Date(base)
      d.setDate(base.getDate() + i)
      days.push({
        date: d.toISOString().slice(0, 10),
        available: true,
      })
    }
    return days
  })

  // Live timer tick every 30 seconds for SLA countdown
  const [, setTick] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 30000)
    return () => clearInterval(timer)
  }, [])

  const admin = useAuthStore((s) => s.admin)
  const isSuperAdmin = Boolean(
    admin?.isSuperAdmin ||
    admin?.role === 'SUPER_ADMIN' ||
    admin?.role === 'super_admin'
  )

  const canReviewLeave = isSuperAdmin || admin?.role === 'ADMIN'
  const canSetSchedule = canReviewLeave || admin?.role === 'HR'

  const { data, isLoading, refetch } = useLeaveRequests({
    regionId: isSuperAdmin && selectedRegionIds.length === 1 ? selectedRegionIds[0] : undefined,
  })

  const reviewMutation = useReviewLeaveRequest()
  const firstWeekMutation = useSetFirstWeekAvailability()

  const requests: LeaveRequestRecord[] = data?.items || []

  const handleApprove = async (req: LeaveRequestRecord) => {
    try {
      await reviewMutation.mutateAsync({
        id: req.id,
        input: { action: 'APPROVE', reviewReason: 'Approved by Operations Admin' },
      })
      toast.success(`Leave approved for driver ${req.driver?.fullName || req.driver?.driverCode || ''} on ${req.forDate}.`)
      refetch()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to approve leave request.'))
    }
  }

  const handleConfirmReject = async () => {
    if (!rejectingRequest) return
    try {
      await reviewMutation.mutateAsync({
        id: rejectingRequest.id,
        input: {
          action: 'REJECT',
          reviewReason: rejectReason.trim() || 'Leave request declined due to high operational demand.',
        },
      })
      toast.success(`Leave request rejected for ${rejectingRequest.driver?.fullName || ''}.`)
      setRejectingRequest(null)
      setRejectReason('')
      refetch()
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Failed to reject leave request.'))
    }
  }

  const handleSaveFirstWeek = async () => {
    if (!firstWeekDriverId.trim()) {
      toast.error('Please enter a valid driver UUID or Code.')
      return
    }
    try {
      await firstWeekMutation.mutateAsync({
        driverId: firstWeekDriverId.trim(),
        entries: firstWeekDays.map((d) => ({
          forDate: d.date,
          available: d.available,
        })),
      })
      toast.success('First-week driver availability schedule successfully initialized.')
      setIsFirstWeekModalOpen(false)
      setFirstWeekDriverId('')
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'Could not set first-week availability.'))
    }
  }

  // Filter requests by tab & region
  const filteredRequests = requests.filter((r) => {
    if (activeFilter !== 'ALL' && r.requestStatus !== activeFilter) return false
    if (isSuperAdmin && selectedRegionIds.length > 0) {
      const driverObj = r.driver as { regionId?: string | null; assignedRegions?: string[] } | undefined
      if (driverObj) {
        const matches =
          (driverObj.regionId && selectedRegionIds.includes(driverObj.regionId)) ||
          (driverObj.assignedRegions && driverObj.assignedRegions.some((id) => selectedRegionIds.includes(id)))
        if (driverObj.regionId || (driverObj.assignedRegions && driverObj.assignedRegions.length > 0)) {
          if (!matches) return false
        }
      }
    }
    return true
  })

  const pendingCount = requests.filter((r) => r.requestStatus === 'PENDING').length
  const urgentCount = requests.filter((r) => {
    if (r.requestStatus !== 'PENDING') return false
    const timer = getResponseTimerStatus(r.slaDueAt, r.escalatedAt)
    return timer.isOverdue || timer.label.includes('Urgent')
  }).length

  return (
    <div className="space-y-4">
      {/* Overview Stat Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3.5">
        <div className="p-3 sm:p-4 bg-surface rounded-2xl border border-border shadow-2xs flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-bold text-text-muted uppercase tracking-wider truncate">Pending Approvals</p>
            <p className="text-xl sm:text-2xl font-extrabold text-primary mt-0.5 tabular-nums">{pendingCount}</p>
          </div>
          <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-purple-50 text-primary flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        <div className="p-3 sm:p-4 bg-surface rounded-2xl border border-border shadow-2xs flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-bold text-text-muted uppercase tracking-wider truncate">Overdue / Urgent</p>
            <p className={`text-xl sm:text-2xl font-extrabold mt-0.5 tabular-nums ${urgentCount > 0 ? 'text-rose-600' : 'text-text'}`}>
              {urgentCount}
            </p>
          </div>
          <div className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 ${urgentCount > 0 ? 'bg-rose-50 text-rose-600' : 'bg-slate-50 text-slate-500'}`}>
            <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
        </div>

        {canSetSchedule && (
          <div className="col-span-2 sm:col-span-1 p-3 sm:p-4 bg-surface rounded-2xl border border-border shadow-2xs flex items-center justify-between gap-2">
            <div>
              <p className="text-[10px] sm:text-[11px] font-bold text-text-muted uppercase tracking-wider">First-Week Setup</p>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsFirstWeekModalOpen(true)}
                className="mt-2 text-xs font-semibold flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Configure Schedule</span>
              </Button>
            </div>
            <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <Calendar className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
        )}
      </div>

      {/* Toolbar: Status Filter Tabs, Region Filter & Refresh */}
      <div className="flex items-center justify-between gap-2 bg-surface p-2 sm:p-3 rounded-2xl border border-border shadow-2xs">
        {/* Status Filter Tabs */}
        <div className="flex items-center gap-1 p-1 bg-page rounded-xl border border-border overflow-x-auto min-w-0">
          {(['PENDING', 'ALL', 'APPROVED', 'REJECTED'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveFilter(tab)}
              className={`px-2 sm:px-3 py-1.5 rounded-lg text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-all cursor-pointer capitalize flex items-center gap-1.5 shrink-0 ${
                activeFilter === tab
                  ? 'bg-primary text-white shadow-xs font-bold'
                  : 'text-text-muted hover:text-text hover:bg-surface'
              }`}
            >
              <span>{tab === 'PENDING' ? 'Action Required' : tab.toLowerCase()}</span>
              {tab === 'PENDING' && pendingCount > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${activeFilter === 'PENDING' ? 'bg-white text-primary' : 'bg-primary text-white'}`}>
                  {pendingCount}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Region Filter & Refresh */}
        <div className="flex items-center gap-1.5 shrink-0">
          <RegionFilterDropdown
            selectedRegionIds={selectedRegionIds}
            onChange={setSelectedRegionIds}
            label="Filter by region"
            ariaLabel="Filter leave requests by region"
          />
          <button
            type="button"
            onClick={() => refetch()}
            title="Refresh requests"
            className="p-2 border border-border rounded-xl text-text-muted hover:text-text hover:bg-surface-muted transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* Table Content */}
      {isLoading ? (
        <div className="bg-surface rounded-2xl border border-border p-12 flex flex-col items-center justify-center space-y-3">
          <div className="w-8 h-8 border-3 border-primary border-t-transparent rounded-full animate-spin" />
          <p className="text-xs text-text-muted font-medium">Loading leave requests & response timers...</p>
        </div>
      ) : filteredRequests.length === 0 ? (
        <div className="bg-surface rounded-2xl border border-border p-12 text-center flex flex-col items-center justify-center">
          <div className="w-12 h-12 rounded-2xl bg-purple-50 flex items-center justify-center text-primary mb-3">
            <Calendar className="w-6 h-6" />
          </div>
          <h3 className="text-sm font-bold text-text">No leave requests found</h3>
          <p className="text-xs text-text-muted mt-1 max-w-sm">
            There are currently no driver unavailability requests in this filter state.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredRequests.map((req) => {
            const responseTimer = getResponseTimerStatus(req.slaDueAt, req.escalatedAt)
            const isPending = req.requestStatus === 'PENDING'
            const driverName = req.driver?.fullName || 'Driver'
            const initials = driverName
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase() || '')
              .join('') || 'DR'

            return (
              <div
                key={req.id}
                role="article"
                aria-label={`${driverName} ${req.reason || ''}`}
                className="bg-surface rounded-2xl border border-border shadow-2xs p-4 sm:px-5 sm:py-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5 xl:gap-3 hover:shadow-xs transition-shadow relative min-w-0"
              >
                {/* Top Row on Mobile/Tablet: Driver Info */}
                <div className="flex items-center gap-3 min-w-0 pr-12 xl:pr-0 xl:w-[205px] xl:shrink-0">
                  <div
                    className="flex items-center gap-3 min-w-0 cursor-pointer group"
                    onClick={() => onSelectDriverId?.(req.driverId)}
                  >
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl bg-purple-50 text-primary font-bold text-xs sm:text-sm flex items-center justify-center shrink-0">
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-text group-hover:text-primary transition-colors truncate">
                        {driverName}
                      </p>
                      <span className="inline-block mt-0.5 text-[10px] font-bold px-2 py-0.5 rounded-md bg-purple-50 text-primary tracking-wide">
                        {req.driver?.driverCode || 'DRV'}
                      </span>
                      <p className="text-xs text-text-muted flex items-center gap-1 mt-1 font-medium truncate">
                        <Phone className="w-3 h-3 text-primary shrink-0" />
                        <span className="truncate">{req.driver?.phone || 'No phone'}</span>
                      </p>
                    </div>
                  </div>
                </div>

                {/* Details Columns: 2-col Grid on Narrow/Mobile, 4-col on Tablet, Divided Row on XL Desktop */}
                <div className="grid grid-cols-2 md:grid-cols-4 xl:flex xl:flex-1 xl:items-center gap-3.5 sm:gap-3 pt-3 border-t border-border/60 xl:pt-0 xl:border-t-0 min-w-0">
                  <div className="hidden xl:block h-10 w-px bg-border/70 shrink-0" />

                  {/* Requested Date */}
                  <div className="min-w-0 xl:flex-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
                      <Calendar className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span>Requested Date</span>
                    </div>
                    <p className="text-xs sm:text-sm font-bold text-text mt-1 truncate">
                      {new Date(req.forDate).toLocaleDateString('en-IN', {
                        weekday: 'short',
                        day: 'numeric',
                        month: 'short',
                        year: 'numeric',
                      })}
                    </p>
                  </div>

                  <div className="hidden xl:block h-10 w-px bg-border/70 shrink-0" />

                  {/* Reason */}
                  <div className="min-w-0 xl:flex-[1.3]">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
                      <FileText className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span>Reason</span>
                    </div>
                    <p
                      className="text-xs text-text-muted mt-1 leading-relaxed line-clamp-2"
                      title={req.reason || 'No reason provided'}
                    >
                      {req.reason || <span className="italic text-slate-400">No reason given</span>}
                    </p>
                  </div>

                  <div className="hidden xl:block h-10 w-px bg-border/70 shrink-0" />

                  {/* Response Time (Working Hours) */}
                  <div className="min-w-0 xl:flex-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
                      <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span>Response Time</span>
                    </div>
                    <div className="mt-1.5">
                      {isPending ? (
                        <span
                          className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border inline-flex items-center gap-1.5 max-w-full ${responseTimer.color}`}
                        >
                          <Clock className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{responseTimer.label}</span>
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium px-2.5 py-1 rounded-full border border-border bg-page text-text-muted inline-flex items-center gap-1.5">
                          Resolved
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="hidden xl:block h-10 w-px bg-border/70 shrink-0" />

                  {/* Decision Status */}
                  <div className="min-w-0 xl:flex-1">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-text-muted">
                      <FolderCheck className="w-3.5 h-3.5 text-primary shrink-0" />
                      <span>Decision Status</span>
                    </div>
                    <div className="mt-1.5">
                      {req.requestStatus === 'APPROVED' ? (
                        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1.5 whitespace-nowrap">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          Approved
                        </span>
                      ) : req.requestStatus === 'REJECTED' ? (
                        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-danger-bg text-danger-text border border-danger-border inline-flex items-center gap-1.5 whitespace-nowrap">
                          <XCircle className="w-3.5 h-3.5 text-danger shrink-0" />
                          Rejected
                        </span>
                      ) : (
                        <span className="text-[11px] font-semibold px-2.5 py-1 rounded-full bg-amber-50 text-amber-700 border border-amber-200 inline-flex items-center gap-1.5 whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                          Awaiting Admin
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Actions Menu Button */}
                <div className="absolute top-4 right-4 xl:relative xl:top-auto xl:right-auto flex items-center justify-end shrink-0">
                  <button
                    type="button"
                    aria-label={`Actions for ${driverName}`}
                    aria-expanded={openMenuId === req.id}
                    onClick={() => setOpenMenuId(openMenuId === req.id ? null : req.id)}
                    className="w-9 h-9 rounded-xl border border-border bg-surface hover:bg-page flex items-center justify-center text-text-muted hover:text-text transition-colors cursor-pointer"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>

                  {openMenuId === req.id && (
                    <div className="absolute right-0 top-11 z-20 w-44 bg-surface border border-border rounded-xl shadow-lg py-1.5 text-xs">
                      {isPending && canReviewLeave && (
                        <>
                          <button
                            type="button"
                            disabled={reviewMutation.isPending}
                            onClick={() => {
                              setOpenMenuId(null)
                              handleApprove(req)
                            }}
                            className="w-full px-3 py-2 text-left font-semibold text-emerald-700 hover:bg-emerald-50 flex items-center gap-2 cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            disabled={reviewMutation.isPending}
                            onClick={() => {
                              setOpenMenuId(null)
                              setRejectingRequest(req)
                            }}
                            className="w-full px-3 py-2 text-left font-semibold text-danger-text hover:bg-danger-bg flex items-center gap-2 cursor-pointer"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            Reject
                          </button>
                          <div className="my-1 border-t border-border/60" />
                        </>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuId(null)
                          onSelectDriverId?.(req.driverId)
                        }}
                        className="w-full px-3 py-2 text-left font-medium text-text hover:bg-page flex items-center gap-2 cursor-pointer"
                      >
                        <User className="w-3.5 h-3.5 text-primary" />
                        View Driver Profile
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {/* Reject Modal */}
      {rejectingRequest && (
        <Modal
          isOpen={Boolean(rejectingRequest)}
          onClose={() => setRejectingRequest(null)}
          title="Reject Driver Leave Request"
          description={`Provide a reason for rejecting leave for ${rejectingRequest.driver?.fullName || 'the driver'} on ${rejectingRequest.forDate}.`}
          className="max-w-md p-5"
        >
          <div className="space-y-4">
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Critical order volume scheduled for this date in your assigned hub..."
              rows={3}
              className="w-full text-xs p-3 border border-border rounded-xl text-text focus:outline-none focus:ring-1 focus:ring-primary"
            />
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button variant="ghost" size="sm" onClick={() => setRejectingRequest(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={reviewMutation.isPending}
                onClick={handleConfirmReject}
                className="bg-rose-600 hover:bg-rose-700 text-white text-xs"
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </Modal>
      )}

      {/* First-Week Scheduling Modal (FR-401) */}
      {isFirstWeekModalOpen && (
        <Modal
          isOpen={isFirstWeekModalOpen}
          onClose={() => setIsFirstWeekModalOpen(false)}
          title="Configure First-Week Availability (FR-401)"
          description="Initialize the 7-day operational schedule for a newly activated driver."
          className="max-w-lg p-5"
        >
          <div className="space-y-4 text-xs">
            <div>
              <label className="text-text-muted block font-medium mb-1">Driver ID or Code:</label>
              <input
                type="text"
                value={firstWeekDriverId}
                onChange={(e) => setFirstWeekDriverId(e.target.value)}
                placeholder="Enter Driver UUID (e.g. 11111111-1111-4111-8111-111111111111)"
                className="w-full text-xs p-2.5 border border-border rounded-xl font-mono"
              />
            </div>

            <div className="space-y-2">
              <label className="text-text-muted block font-medium">Next 7 Days Schedule:</label>
              <div className="space-y-1.5 max-h-56 overflow-y-auto p-1 divide-y divide-border/50">
                {firstWeekDays.map((item, idx) => (
                  <div key={item.date} className="pt-1.5 flex items-center justify-between">
                    <span className="font-mono text-text font-medium">{item.date}</span>
                    <button
                      type="button"
                      onClick={() => {
                        const updated = [...firstWeekDays]
                        updated[idx].available = !updated[idx].available
                        setFirstWeekDays(updated)
                      }}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        item.available
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-rose-50 text-rose-700 border border-rose-200'
                      }`}
                    >
                      {item.available ? 'Available (Yes)' : 'Off-Duty (No)'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <Button variant="ghost" size="sm" onClick={() => setIsFirstWeekModalOpen(false)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                disabled={firstWeekMutation.isPending || !firstWeekDriverId}
                onClick={handleSaveFirstWeek}
                className="text-xs"
              >
                Save Schedule
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  )
}
