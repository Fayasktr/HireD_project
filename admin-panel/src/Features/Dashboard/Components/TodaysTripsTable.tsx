import React from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  ShieldAlert,
  Truck,
} from 'lucide-react'
import { TRIPS } from '@/Lib/Constants'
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
  if (status === 'ONGOING') return 'Active'
  if (status === 'CLOSED') return 'Completed'
  return status
    .toLowerCase()
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
}

function statusBadgeClass(status: string): string {
  if (status === 'CLOSED') return 'bg-emerald-50 text-emerald-700 border-emerald-200'
  if (status === 'ISSUE_IN_BETWEEN_TRIP' || status === 'FAILED' || status === 'MISSED') {
    return 'bg-red-50 text-red-700 border-red-200'
  }
  if (status === 'ONGOING' || status === 'DRIVER_REACHED_PICKUP' || status === 'DRIVER_REACHED_DESTINATION') {
    return 'bg-blue-50 text-blue-700 border-blue-200'
  }
  if (status === 'CANCELLED') return 'bg-slate-100 text-slate-600 border-slate-200'
  return 'bg-[#F5F3FF] text-[#6F2794] border-[#DDD6FE]'
}

function verificationBadge(trip: DashboardTripItem) {
  if (trip.distanceVerificationStatus === 'DISCREPANCY_HELD') {
    const pct = trip.discrepancyPercent !== null ? ` (${trip.discrepancyPercent}%)` : ''
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
        <AlertTriangle className="w-3 h-3" />
        Discrepancy{pct}
      </span>
    )
  }
  if (trip.distanceVerificationStatus === 'GPS_UNAVAILABLE') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
        GPS Unavailable
      </span>
    )
  }
  if (trip.distanceVerificationStatus === 'RESOLVED') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        Verified
      </span>
    )
  }
  if (trip.distanceVerificationStatus === 'CLEAN') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
        Clean
      </span>
    )
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
      Awaiting Reading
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
      className="bg-surface border border-border rounded-2xl overflow-hidden"
    >
      {/* Header & Filter Bar */}
      <div className="p-4 sm:p-5 border-b border-border space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-primary" />
            <h3 id="todays-trips-heading" className="text-sm font-bold text-text">
              Today&apos;s Trips
            </h3>
            {data && (
              <span className="px-2 py-0.5 rounded-full bg-page border border-border text-[11px] font-semibold text-text-muted">
                {data.total}
              </span>
            )}
          </div>
          <Link
            to={filters.regionId ? `${TRIPS}?regionId=${encodeURIComponent(filters.regionId)}` : TRIPS}
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
          >
            <span>Open Total Trips</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-2">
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
            className="px-2.5 py-1.5 rounded-xl border border-border bg-page text-xs font-medium text-text focus:outline-none focus:border-primary"
          >
            <option value="">All Entities (B2B &amp; B2C)</option>
            <option value="B2B">B2B</option>
            <option value="B2C">B2C</option>
          </select>

          {filters.entityType === 'B2C' ? (
            <select
              aria-label="Filter by B2C trip type"
              value={filters.b2cType ?? ''}
              onChange={(e) =>
                onFilterChange({ b2cType: e.target.value as DashboardTripsFilters['b2cType'], page: 1 })
              }
              className="px-2.5 py-1.5 rounded-xl border border-border bg-page text-xs font-medium text-text focus:outline-none focus:border-primary"
            >
              <option value="">All B2C Trip Types</option>
              <option value="ONE_WAY">One Way</option>
              <option value="ROUND_TRIP">Round Trip</option>
            </select>
          ) : (
            <select
              aria-label="Filter by trip category"
              value={filters.category ?? ''}
              onChange={(e) => onFilterChange({ category: e.target.value, page: 1 })}
              className="px-2.5 py-1.5 rounded-xl border border-border bg-page text-xs font-medium text-text focus:outline-none focus:border-primary"
            >
              <option value="">All Categories</option>
              <option value="DELIVERY">Delivery</option>
              <option value="RETURN">Return</option>
              <option value="VEHICLE_CHANGE">Vehicle Change</option>
              <option value="OTHER_WORKS">Other Works</option>
              <option value="B2C">B2C</option>
            </select>
          )}

          <select
            aria-label="Filter by trip status"
            value={filters.status ?? ''}
            onChange={(e) => onFilterChange({ status: e.target.value, page: 1 })}
            className="px-2.5 py-1.5 rounded-xl border border-border bg-page text-xs font-medium text-text focus:outline-none focus:border-primary"
          >
            <option value="">All Active Statuses</option>
            <option value="ASSIGNED">Assigned</option>
            <option value="DRIVER_REACHED_PICKUP">Reached Pickup</option>
            <option value="ONGOING">Active</option>
            <option value="DRIVER_REACHED_DESTINATION">Reached Destination</option>
            <option value="ISSUE_IN_BETWEEN_TRIP">Issue in Trip</option>
            <option value="CLOSED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>

          <input
            type="date"
            aria-label="Filter by trip date"
            value={filters.date}
            onChange={(e) => onFilterChange({ date: e.target.value, page: 1 })}
            className="px-2.5 py-1.5 rounded-xl border border-border bg-page text-xs font-medium text-text focus:outline-none focus:border-primary"
          />

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border bg-page text-xs font-medium text-text cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filters.includeCompleted}
              onChange={(e) => onFilterChange({ includeCompleted: e.target.checked, page: 1 })}
              className="rounded accent-primary cursor-pointer"
            />
            <span>Include completed</span>
          </label>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border bg-page text-xs font-medium text-text cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filters.delayedOnly}
              onChange={(e) => onFilterChange({ delayedOnly: e.target.checked, page: 1 })}
              className="rounded accent-red-600 cursor-pointer"
            />
            <span>Delayed only</span>
          </label>

          <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-border bg-page text-xs font-medium text-text cursor-pointer select-none">
            <input
              type="checkbox"
              checked={filters.discrepancyOnly}
              onChange={(e) => onFilterChange({ discrepancyOnly: e.target.checked, page: 1 })}
              className="rounded accent-amber-600 cursor-pointer"
            />
            <span>Discrepancies</span>
          </label>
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
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-page/70 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                  <th className="py-2.5 px-4">Trip</th>
                  <th className="py-2.5 px-3">Entity / Category</th>
                  <th className="py-2.5 px-3">Company / Customer</th>
                  <th className="py-2.5 px-3">Driver</th>
                  <th className="py-2.5 px-3">Route</th>
                  <th className="py-2.5 px-3">Schedule / ETA</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Verification &amp; Review</th>
                  {canViewPrices && <th className="py-2.5 px-4 text-right">Amount</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {items.map((trip) => {
                  const rowHighlight = trip.isDelayed
                    ? 'bg-red-50/40 hover:bg-red-50/70'
                    : trip.distanceVerificationStatus === 'DISCREPANCY_HELD' ||
                        trip.evidenceReviewStatus === 'HELD_FOR_REVIEW'
                      ? 'bg-amber-50/40 hover:bg-amber-50/70'
                      : 'hover:bg-page/60'

                  return (
                    <tr
                      key={trip.id}
                      data-testid={`trip-row-${trip.code}`}
                      onClick={() => navigate(`${TRIPS}/${trip.id}`)}
                      className={`transition-colors cursor-pointer ${rowHighlight}`}
                    >
                      <td className="py-3 px-4 whitespace-nowrap">
                        <Link
                          to={`${TRIPS}/${trip.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-bold text-primary hover:underline block"
                        >
                          {trip.code}
                        </Link>
                        {trip.pickupRegionName && (
                          <span className="text-[10px] text-text-muted">{trip.pickupRegionName}</span>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 font-semibold text-[10px] mr-1.5">
                          {trip.entityType}
                        </span>
                        <span className="text-text font-medium">{formatStatusLabel(trip.category)}</span>
                      </td>
                      <td className="py-3 px-3 max-w-[180px] truncate font-medium text-text">
                        {trip.companyName}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="font-medium text-text">{trip.driverName}</p>
                        <p className="text-[10px] text-text-muted">{trip.driverCode}</p>
                      </td>
                      <td className="py-3 px-3 max-w-[220px]">
                        <p className="truncate text-text" title={trip.pickupAddress ?? undefined}>
                          {trip.pickupAddress || '—'}
                        </p>
                        <p className="truncate text-[10px] text-text-muted" title={trip.dropAddress ?? undefined}>
                          → {trip.dropAddress || '—'}
                        </p>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <p className="font-medium text-text">{formatScheduledIst(trip.scheduledAt)}</p>
                        {trip.etaMinutes !== null && (
                          <p className="text-[10px] text-text-muted">ETA {trip.etaMinutes} min</p>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap space-y-1">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[10px] font-semibold ${statusBadgeClass(
                            trip.status
                          )}`}
                        >
                          {formatStatusLabel(trip.status)}
                        </span>
                        {trip.isDelayed && (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-red-100 text-red-800 text-[10px] font-bold">
                              <Clock className="w-2.5 h-2.5" />
                              Delayed
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex flex-col items-start gap-1">
                          {verificationBadge(trip)}
                          {evidenceBadge(trip)}
                        </div>
                      </td>
                      {canViewPrices && (
                        <td className="py-3 px-4 whitespace-nowrap text-right font-semibold text-text">
                          {trip.tripAmount !== null && trip.tripAmount !== undefined
                            ? `₹${trip.tripAmount.toLocaleString('en-IN')}`
                            : '—'}
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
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
