import React from 'react'
import { Link } from 'react-router-dom'
import { Users, CheckCircle2, XCircle, HelpCircle, CalendarClock, ArrowUpRight } from 'lucide-react'
import { DRIVERS } from '@/Lib/Constants'
import type { DashboardDriverAvailabilityResponse } from '../Types'

interface DriverAvailabilityCardProps {
  data?: DashboardDriverAvailabilityResponse
  isLoading: boolean
  isError: boolean
  onRetry: () => void
}

export const DriverAvailabilityCard: React.FC<DriverAvailabilityCardProps> = ({
  data,
  isLoading,
  isError,
  onRetry,
}) => {
  return (
    <section
      aria-labelledby="driver-availability-heading"
      className="bg-surface border border-border rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-primary" />
          <h3 id="driver-availability-heading" className="text-sm font-bold text-text">
            Driver Availability Overview
          </h3>
        </div>
        <Link
          to={DRIVERS}
          className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
        >
          <span>Full Availability</span>
          <ArrowUpRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 animate-pulse">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-16 rounded-xl bg-slate-100 border border-border" />
          ))}
        </div>
      ) : isError || !data ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 flex items-center justify-between gap-3">
          <span className="text-xs text-red-800 font-medium">Failed to load driver availability.</span>
          <button
            type="button"
            onClick={onRetry}
            className="px-2.5 py-1 rounded-lg bg-white border border-red-200 text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3">
            <div className="flex items-center justify-between text-emerald-700">
              <span className="text-[11px] font-semibold">Available</span>
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
            <p className="text-xl font-bold text-emerald-900 mt-1" data-testid="avail-count-available">
              {data.available}
            </p>
            <p className="text-[10px] text-emerald-700 mt-0.5">of {data.totalActiveDrivers} active</p>
          </div>

          <div className="rounded-xl border border-border bg-page p-3">
            <div className="flex items-center justify-between text-text-muted">
              <span className="text-[11px] font-semibold">Unavailable</span>
              <XCircle className="w-3.5 h-3.5" />
            </div>
            <p className="text-xl font-bold text-text mt-1" data-testid="avail-count-unavailable">
              {data.unavailable}
            </p>
            <p className="text-[10px] text-text-muted mt-0.5">Approved leave</p>
          </div>

          <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3">
            <div className="flex items-center justify-between text-amber-800">
              <span className="text-[11px] font-semibold">Not Marked</span>
              <HelpCircle className="w-3.5 h-3.5" />
            </div>
            <p className="text-xl font-bold text-amber-900 mt-1" data-testid="avail-count-not-marked">
              {data.notMarked}
            </p>
            <p className="text-[10px] text-amber-800 mt-0.5">Requires Ops override</p>
          </div>

          <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/60 p-3">
            <div className="flex items-center justify-between text-[#6F2794]">
              <span className="text-[11px] font-semibold">Pending Leave</span>
              <CalendarClock className="w-3.5 h-3.5" />
            </div>
            <p className="text-xl font-bold text-[#4A1566] mt-1" data-testid="avail-count-pending-leave">
              {data.pendingLeaveRequests}
            </p>
            <p className="text-[10px] text-[#6F2794] mt-0.5">
              {data.escalatedLeaveRequests > 0
                ? `${data.escalatedLeaveRequests} overdue (>3h)`
                : 'Within 3h SLA'}
            </p>
          </div>
        </div>
      )}
    </section>
  )
}
