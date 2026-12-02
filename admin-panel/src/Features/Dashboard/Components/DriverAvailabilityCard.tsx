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
  const totalPool = data
    ? Math.max(data.available + data.unavailable + data.notMarked, 1)
    : 1

  const pct = (count: number) => `${Math.round((count / totalPool) * 100)}%`

  return (
    <section
      aria-labelledby="driver-availability-heading"
      className="bg-surface border border-border rounded-xl p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-(--shadow-card)"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="w-4 h-4 text-primary" />
          <h3 id="driver-availability-heading" className="text-sm font-bold text-text">
            Driver Availability
          </h3>
          {data && (
            <span className="text-xs text-text-muted tabular-nums">
              {data.totalActiveDrivers} total drivers
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {data && data.escalatedLeaveRequests > 0 && (
            <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200 text-[10px] font-bold tabular-nums">
              {data.escalatedLeaveRequests} waiting &gt;3h
            </span>
          )}
          <Link
            to={DRIVERS}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>Directory</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {isLoading ? (
        <div className="space-y-3 animate-pulse">
          <div className="h-2.5 w-full rounded-full bg-slate-100" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-10 rounded-lg bg-slate-100" />
            ))}
          </div>
        </div>
      ) : isError || !data ? (
        <div className="rounded-lg border border-red-200 bg-red-50 p-3 flex items-center justify-between gap-3">
          <span className="text-xs text-red-800 font-medium">Failed to load driver availability.</span>
          <button
            type="button"
            onClick={onRetry}
            className="px-2.5 py-1 rounded-md bg-white border border-red-200 text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : (
        <div className="space-y-3.5">
          {/* Proportional stacked readiness bar (mutually exclusive states) */}
          <div className="h-2 w-full rounded-full bg-page overflow-hidden flex" aria-hidden="true">
            {data.available > 0 && (
              <div className="bg-emerald-500 h-full transition-all" style={{ width: pct(data.available) }} />
            )}
            {data.notMarked > 0 && (
              <div className="bg-amber-400 h-full transition-all" style={{ width: pct(data.notMarked) }} />
            )}
            {data.unavailable > 0 && (
              <div className="bg-slate-300 h-full transition-all" style={{ width: pct(data.unavailable) }} />
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-0.5">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] font-medium text-text-muted">Available</p>
                <p className="text-lg font-semibold text-text tabular-nums leading-tight" data-testid="avail-count-available">
                  {data.available}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <XCircle className="w-3.5 h-3.5 text-slate-400 mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] font-medium text-text-muted">Unavailable</p>
                <p className="text-lg font-semibold text-text tabular-nums leading-tight" data-testid="avail-count-unavailable">
                  {data.unavailable}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <HelpCircle className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] font-medium text-text-muted">Not Marked</p>
                <p className="text-lg font-semibold text-text tabular-nums leading-tight" data-testid="avail-count-not-marked">
                  {data.notMarked}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <CalendarClock className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
              <div>
                <p className="text-[11px] font-medium text-text-muted">Pending Leave</p>
                <p className="text-lg font-semibold text-text tabular-nums leading-tight" data-testid="avail-count-pending-leave">
                  {data.pendingLeaveRequests}
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
