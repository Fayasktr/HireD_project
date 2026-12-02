import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  ShieldAlert,
  Truck,
} from 'lucide-react'
import {
  DISTANCE_VERIFICATION_STATUS,
  TRIP_ENTITY_TYPE,
  TRIP_STATUS,
  TRIPS,
} from '@/Lib/Constants'
import type {
  DashboardTripItem,
  DashboardTripsFilters,
  DashboardTripsResponse,
} from '../Types'

interface TodaysTripsTableProps {
  data?: DashboardTripsResponse
  filters: DashboardTripsFilters
  canViewPrices: boolean
  isLoading: boolean
  isError: boolean
  onFilterChange: (patch: Partial<DashboardTripsFilters>) => void
  onRetry: () => void
}

function formatScheduledIst(iso: string): string {
  const dt = new Date(iso)
  if (Number.isNaN(dt.getTime())) return iso
  return new Intl.DateTimeFormat('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  }).format(dt)
}

function formatStatusLabel(status: string): string {
  if (status === TRIP_STATUS.ONGOING) return 'Active'
  if (status === TRIP_STATUS.CLOSED) return 'Completed'
  return status
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

function statusBadgeClass(status: string): string {
  if (status === TRIP_STATUS.CLOSED) return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  if (
    status === TRIP_STATUS.ISSUE_IN_BETWEEN_TRIP ||
    status === TRIP_STATUS.FAILED ||
    status === TRIP_STATUS.MISSED
  ) {
    return 'bg-red-50 text-red-700 border-red-200'
  }
  if (
    status === TRIP_STATUS.ONGOING ||
    status === TRIP_STATUS.DRIVER_REACHED_PICKUP ||
    status === TRIP_STATUS.DRIVER_REACHED_DESTINATION
  ) {
    return 'bg-blue-50 text-blue-700 border-blue-200'
  }
  if (status === TRIP_STATUS.CANCELLED) return 'bg-slate-100 text-slate-600 border-slate-200'
  return 'bg-[#F5F3FF] text-[#6F2794] border-[#DDD6FE]'
}

function verificationBadge(trip: DashboardTripItem) {
  if (trip.distanceVerificationStatus === DISTANCE_VERIFICATION_STATUS.DISCREPANCY_HELD) {
    const pct = trip.discrepancyPercent !== null ? ` (${trip.discrepancyPercent}%)` : ''
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
        <AlertTriangle className="w-3 h-3" />
        Discrepancy{pct}
      </span>
    )
  }
  if (trip.distanceVerificationStatus === DISTANCE_VERIFICATION_STATUS.GPS_UNAVAILABLE) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
        GPS Unavailable
      </span>
    )
  }
  if (trip.distanceVerificationStatus === DISTANCE_VERIFICATION_STATUS.RESOLVED) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        Verified
      </span>
    )
  }
  if (trip.distanceVerificationStatus === DISTANCE_VERIFICATION_STATUS.CLEAN) {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        Clean
      </span>
    )
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
      No Reading Yet
    </span>
  )
}

function evidenceBadge(trip: DashboardTripItem) {
  if (trip.evidenceReviewStatus === 'HELD_FOR_REVIEW') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-red-50 text-red-700 border border-red-200">
        <ShieldAlert className="w-3 h-3" />
        Held for Review
      </span>
    )
  }
  if (trip.evidenceReviewStatus === 'MANUAL_EVIDENCE') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-50 text-purple-700 border border-purple-200">
        Manual Evidence
      </span>
    )
  }
  if (trip.evidenceReviewStatus === 'MISSING_EVIDENCE') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
        Missing Evidence
      </span>
    )
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
      Complete
    </span>
  )
}

export const TodaysTripsTable: React.FC<TodaysTripsTableProps> = ({
  data,
  filters,
  canViewPrices,
  isLoading,
  isError,
  onFilterChange,
  onRetry,
}) => {
  const navigate = useNavigate()
  const items = data?.items ?? []

  return (
    <section
      aria-labelledby="todays-trips-heading"
      className="bg-surface border border-border rounded-xl overflow-hidden shadow-(--shadow-card)"
    >
      {/* Header & Segmented Triage Bar */}
      <div className="px-3.5 py-3 sm:px-5 border-b border-border space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-primary shrink-0" />
            <h3 id="todays-trips-heading" className="text-sm font-bold text-text">
              Today&apos;s Trips
            </h3>
            {data && (
              <span className="px-2 py-0.5 rounded-md bg-page border border-border text-[11px] font-semibold text-text-muted tabular-nums">
                {data.total}
              </span>
            )}
          </div>
          <Link
            to={filters.regionId ? `${TRIPS}?regionId=${encodeURIComponent(filters.regionId)}` : TRIPS}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline shrink-0"
          >
            <span>Open Total Trips</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Segmented Quick-Triage Tabs + Compact 2x2 Filter Strip */}
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          <div className="inline-flex items-center self-start p-0.5 rounded-lg bg-page border border-border">
            <button
              type="button"
              onClick={() => onFilterChange({ delayedOnly: false, discrepancyOnly: false, page: 1 })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                !filters.delayedOnly && !filters.discrepancyOnly
                  ? 'bg-surface text-text shadow-xs'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Active
            </button>
            <button
              type="button"
              onClick={() => onFilterChange({ delayedOnly: !filters.delayedOnly, discrepancyOnly: false, page: 1 })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                filters.delayedOnly
                  ? 'bg-red-50 text-red-700'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Delayed
            </button>
            <button
              type="button"
              onClick={() => onFilterChange({ discrepancyOnly: !filters.discrepancyOnly, delayedOnly: false, page: 1 })}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                filters.discrepancyOnly
                  ? 'bg-amber-50 text-amber-800'
                  : 'text-text-muted hover:text-text'
              }`}
            >
              Distance Issues
            </button>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5">
            <div className="relative">
              <select
                aria-label="Filter by entity type"
                value={filters.entityType ?? ''}
                onChange={(e) =>
                  onFilterChange({
                    entityType: e.target.value as 'B2B' | 'B2C' | '',
                    category: '',
                    b2cType: '',
                    page: 1,
                  })
                }
                className="w-full sm:w-auto h-7 appearance-none pl-2.5 pr-6 rounded-lg border border-border/60 hover:border-border bg-page/80 text-[11px] font-medium text-text focus:outline-none focus:border-primary transition-colors cursor-pointer truncate"
              >
                <option value="">B2B &amp; B2C</option>
                <option value="B2B">B2B</option>
                <option value="B2C">B2C</option>
              </select>
              <ChevronDown className="w-3 h-3 text-text-muted pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" aria-hidden="true" />
            </div>

            {filters.entityType === TRIP_ENTITY_TYPE.B2C ? (
              <div className="relative">
                <select
                  aria-label="Filter by B2C trip type"
                  value={filters.b2cType ?? ''}
                  onChange={(e) =>
                    onFilterChange({ b2cType: e.target.value as DashboardTripsFilters['b2cType'], page: 1 })
                  }
                  className="w-full sm:w-auto h-7 appearance-none pl-2.5 pr-6 rounded-lg border border-border/60 hover:border-border bg-page/80 text-[11px] font-medium text-text focus:outline-none focus:border-primary transition-colors cursor-pointer truncate"
                >
                  <option value="">All B2C Types</option>
                  <option value="ONE_WAY">One Way</option>
                  <option value="ROUND_TRIP">Round Trip</option>
                </select>
                <ChevronDown className="w-3 h-3 text-text-muted pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" aria-hidden="true" />
              </div>
            ) : (
              <div className="relative">
                <select
                  aria-label="Filter by trip category"
                  value={filters.category ?? ''}
                  onChange={(e) => onFilterChange({ category: e.target.value, page: 1 })}
                  className="w-full sm:w-auto h-7 appearance-none pl-2.5 pr-6 rounded-lg border border-border/60 hover:border-border bg-page/80 text-[11px] font-medium text-text focus:outline-none focus:border-primary transition-colors cursor-pointer truncate"
                >
                  <option value="">All Categories</option>
                  <option value="DELIVERY">Delivery</option>
                  <option value="RETURN">Return</option>
                  <option value="VEHICLE_CHANGE">Vehicle Change</option>
                  <option value="OTHER_WORKS">Other Works</option>
                  <option value="B2C">B2C</option>
                </select>
                <ChevronDown className="w-3 h-3 text-text-muted pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" aria-hidden="true" />
              </div>
            )}

            <div className="relative">
              <select
                aria-label="Filter by trip status"
                value={filters.status ?? ''}
                onChange={(e) => onFilterChange({ status: e.target.value, page: 1 })}
                className="w-full sm:w-auto h-7 appearance-none pl-2.5 pr-6 rounded-lg border border-border/60 hover:border-border bg-page/80 text-[11px] font-medium text-text focus:outline-none focus:border-primary transition-colors cursor-pointer truncate"
              >
                <option value="">All Statuses</option>
                <option value="ASSIGNED">Assigned</option>
                <option value="DRIVER_REACHED_PICKUP">Reached Pickup</option>
                <option value="ONGOING">Ongoing</option>
                <option value="DRIVER_REACHED_DESTINATION">Reached Destination</option>
                <option value="ISSUE_IN_BETWEEN_TRIP">Issue in Trip</option>
                <option value="CLOSED">Closed (Completed)</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              <ChevronDown className="w-3 h-3 text-text-muted pointer-events-none absolute right-2 top-1/2 -translate-y-1/2" aria-hidden="true" />
            </div>

            <input
              type="date"
              aria-label="Filter by trip date"
              value={filters.date}
              onChange={(e) => onFilterChange({ date: e.target.value, page: 1 })}
              className="w-full sm:w-auto h-7 px-2 rounded-lg border border-border/60 hover:border-border bg-page/80 text-[11px] font-medium text-text focus:outline-none focus:border-primary transition-colors"
            />
          </div>
        </div>
      </div>

      {/* Body */}
      {isLoading ? (
        <div className="p-4 space-y-2.5 animate-pulse" aria-busy="true">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 rounded-xl bg-slate-100" />
          ))}
        </div>
      ) : isError ? (
        <div className="p-6 text-center space-y-2">
          <p className="text-sm font-semibold text-red-800">Unable to load today&apos;s trips</p>
          <p className="text-xs text-text-muted">Check your connection or retry loading trip records.</p>
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 px-3 py-1.5 rounded-xl border border-red-200 bg-red-50 text-xs font-semibold text-red-800 hover:bg-red-100 cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="p-8 text-center space-y-1">
          <p className="text-sm font-semibold text-text">No trips match the active filters</p>
          <p className="text-xs text-text-muted">
            {filters.includeCompleted
              ? 'Try clearing filters or selecting another date.'
              : 'Completed trips are hidden by default. Enable "Include completed" to view closed trips.'}
          </p>
        </div>
      ) : (
        <>
          <div className={`p-4 grid grid-cols-1 ${items.length > 1 ? 'md:grid-cols-2' : ''} gap-3`}>
            {items.map((trip) => {
              const borderAccent = trip.isDelayed
                ? 'border-l-3 border-l-red-500 bg-red-50/20 hover:border-red-300'
                : trip.distanceVerificationStatus === 'DISCREPANCY_HELD' ||
                    trip.evidenceReviewStatus === 'HELD_FOR_REVIEW'
                  ? 'border-l-3 border-l-amber-500 bg-amber-50/20 hover:border-amber-300'
                  : 'hover:border-primary/40'

              const auditSignal =
                trip.distanceVerificationStatus === 'DISCREPANCY_HELD' ||
                trip.distanceVerificationStatus === 'GPS_UNAVAILABLE'
                  ? verificationBadge(trip)
                  : trip.evidenceReviewStatus !== 'COMPLETE'
                    ? evidenceBadge(trip)
                    : verificationBadge(trip)

              return (
                <div
                  key={trip.id}
                  data-testid={`trip-row-${trip.code}`}
                  onClick={() => navigate(`${TRIPS}/${trip.id}`)}
                  className={`rounded-xl border border-border bg-page/40 hover:bg-surface p-3.5 transition-all cursor-pointer flex flex-col justify-between gap-3 ${borderAccent}`}
                >
                  {/* Card Top: Code, Entity/Category, Status & Amount */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          to={`${TRIPS}/${trip.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="text-xs font-bold text-primary hover:underline"
                        >
                          {trip.code}
                        </Link>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px]">
                          {trip.entityType}
                        </span>
                        <span className="text-[11px] font-medium text-text-muted">
                          {formatStatusLabel(trip.category)}
                        </span>
                      </div>
                      <p className="text-xs font-semibold text-text mt-1 truncate">
                        {trip.companyName}
                        {trip.pickupRegionName && (
                          <span className="text-[11px] font-normal text-text-muted">
                            {' '}({trip.pickupRegionName})
                          </span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-col items-end gap-1 shrink-0">
                      {canViewPrices && (
                        <span className="text-xs font-bold text-text tabular-nums">
                          {trip.tripAmount !== null && trip.tripAmount !== undefined
                            ? `₹${trip.tripAmount.toLocaleString('en-IN')}`
                            : '—'}
                        </span>
                      )}
                      <div className="flex items-center gap-1">
                        {trip.isDelayed && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[10px] font-bold">
                            <Clock className="w-2.5 h-2.5" />
                            Delayed
                          </span>
                        )}
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold ${statusBadgeClass(
                            trip.status
                          )}`}
                        >
                          {formatStatusLabel(trip.status)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Middle: Route */}
                  <div className="text-xs space-y-1 bg-surface rounded-lg border border-border/70 px-3 py-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full border-2 border-primary shrink-0" aria-hidden="true" />
                      <p className="truncate text-text" title={trip.pickupAddress ?? undefined}>
                        {trip.pickupAddress || '—'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2 h-2 rounded-full bg-primary shrink-0" aria-hidden="true" />
                      <p className="truncate text-text-muted text-[11px]" title={trip.dropAddress ?? undefined}>
                        {trip.dropAddress || '—'}
                      </p>
                    </div>
                  </div>

                  {/* Card Footer: Driver, Schedule & Unified Audit Signal */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-3 text-text-muted min-w-0">
                      <span className="font-medium text-text truncate">
                        {trip.driverName}
                        <span className="text-text-muted font-normal"> ({trip.driverCode})</span>
                      </span>
                      <span className="tabular-nums shrink-0">
                        {formatScheduledIst(trip.scheduledAt)}
                        {trip.etaMinutes !== null && ` (ETA ${trip.etaMinutes}m)`}
                      </span>
                    </div>
                    <div className="shrink-0">{auditSignal}</div>
                  </div>
                </div>
              )
            })}
          </div>

          {/* Pagination */}
          {data && data.totalPages > 1 && (
            <div className="px-4 py-3 border-t border-border flex items-center justify-between text-xs text-text-muted">
              <span>
                Page {data.page} of {data.totalPages} ({data.total} trips)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={data.page <= 1}
                  onClick={() => onFilterChange({ page: data.page - 1 })}
                  className="p-1.5 rounded-lg border border-border bg-surface hover:bg-page disabled:opacity-40 cursor-pointer"
                  aria-label="Previous page"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={data.page >= data.totalPages}
                  onClick={() => onFilterChange({ page: data.page + 1 })}
                  className="p-1.5 rounded-lg border border-border bg-surface hover:bg-page disabled:opacity-40 cursor-pointer"
                  aria-label="Next page"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  )
}
