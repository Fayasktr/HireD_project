import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Car,
  RotateCw,
  FileText,
  CircleDot,
} from 'lucide-react';
import {
  getVehicleScheduledTripsApi,
  type TripRequestData,
} from '../../services/tripRequestService';
import type { CompanyVehicle } from '../dashboard/fleetTypes';

export interface VehicleScheduleSectionProps {
  vehicleId: string;
  selectedVehicle?: CompanyVehicle | null;
  date: string; // YYYY-MM-DD
  currentSelectedTime?: string; // HH:mm (optional, to flag direct conflicts)
  className?: string;
}

interface FormattedTimeResult {
  hours12: string;
  minutes: string;
  time12: string;
  meridiem: 'AM' | 'PM';
  time24: string;
  formatted: string;
}

/**
 * Converts a time source (ISO timestamp or "HH:mm" string) to local hours and minutes.
 *
 * For ISO strings (containing "T"), we use the Date constructor so the browser
 * automatically converts UTC → local timezone (e.g., IST +5:30).
 * For plain "HH:mm" strings (user input from <input type="time">), we parse directly
 * since they already represent local time.
 */
function parseTimeToLocal(timeOrIso?: string): { hours: number; minutes: number } {
  if (!timeOrIso) return { hours: 0, minutes: 0 };

  // ISO timestamp (e.g. "2026-10-23T10:50:00.000Z" or "2026-10-23T04:20")
  // MUST use Date object to convert UTC → local timezone
  if (timeOrIso.includes('T')) {
    try {
      const d = new Date(timeOrIso);
      if (!isNaN(d.getTime())) {
        return { hours: d.getHours(), minutes: d.getMinutes() };
      }
    } catch {
      // fallback below
    }
  }

  // Plain "HH:mm" string — already local time from the user's time input
  if (timeOrIso.includes(':')) {
    const parts = timeOrIso.trim().split(':');
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (!isNaN(h) && !isNaN(m)) {
      return { hours: h, minutes: m };
    }
  }

  // Last resort: try Date constructor
  try {
    const d = new Date(timeOrIso);
    if (!isNaN(d.getTime())) {
      return { hours: d.getHours(), minutes: d.getMinutes() };
    }
  } catch {
    // give up
  }

  return { hours: 0, minutes: 0 };
}

/**
 * Formats any time source into 12-hour format with explicit AM/PM.
 */
function format12HourTime(timeOrIso?: string): FormattedTimeResult {
  if (!timeOrIso) {
    return {
      hours12: '--',
      minutes: '--',
      time12: '--:--',
      meridiem: 'AM',
      time24: '--:--',
      formatted: '--:--',
    };
  }

  const { hours, minutes } = parseTimeToLocal(timeOrIso);
  const meridiem: 'AM' | 'PM' = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  const padH12 = String(h12).padStart(2, '0');
  const padM = String(minutes).padStart(2, '0');
  const padH24 = String(hours).padStart(2, '0');

  return {
    hours12: padH12,
    minutes: padM,
    time12: `${padH12}:${padM}`,
    meridiem,
    time24: `${padH24}:${padM}`,
    formatted: `${padH12}:${padM} ${meridiem}`,
  };
}

/**
 * Format YYYY-MM-DD to a human-readable date (e.g., "Wed, 21 Oct, 2026")
 */
function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = Number(parts[0]);
      const month = Number(parts[1]) - 1;
      const day = Number(parts[2]);
      const d = new Date(year, month, day);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
    }
  } catch {
    // fallback
  }
  return dateStr;
}

/**
 * Renders status badge with soft semantic styling per AGENTS.md
 */
function renderStatusBadge(status: string) {
  const norm = (status || '').toUpperCase();
  let bg = 'bg-slate-100';
  let text = 'text-slate-600';
  let dot = 'bg-slate-400';

  if (norm === 'RECEIVED') {
    bg = 'bg-blue-50'; text = 'text-blue-700'; dot = 'bg-blue-500';
  } else if (norm === 'ACCEPTED' || norm === 'CONFIRMED' || norm === 'ASSIGNED') {
    bg = 'bg-emerald-50'; text = 'text-emerald-700'; dot = 'bg-emerald-500';
  } else if (norm === 'ON_TRIP' || norm === 'IN_TRANSIT') {
    bg = 'bg-indigo-50'; text = 'text-indigo-700'; dot = 'bg-indigo-500 animate-pulse';
  } else if (norm === 'REJECTED' || norm === 'CANCELLED') {
    bg = 'bg-rose-50'; text = 'text-rose-700'; dot = 'bg-rose-500';
  } else if (norm === 'COMPLETED') {
    bg = 'bg-slate-50'; text = 'text-slate-600'; dot = 'bg-slate-400';
  }

  return (
    <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-semibold uppercase tracking-wider ${bg} ${text}`}>
      <span className={`w-1.5 h-1.5 rounded-full ${dot}`} aria-hidden="true" />
      {norm}
    </span>
  );
}

export const VehicleScheduleSection: React.FC<VehicleScheduleSectionProps> = ({
  vehicleId,
  selectedVehicle,
  date,
  currentSelectedTime,
  className = '',
}) => {
  const [page, setPage] = useState(1);

  const { data, isLoading, isError, error, refetch, isFetching } = useQuery({
    queryKey: ['vehicleScheduledTrips', vehicleId, date, page],
    queryFn: () => getVehicleScheduledTripsApi({ vehicleId, date, page, limit: 5 }),
    enabled: Boolean(vehicleId && date),
    staleTime: 15 * 1000,
  });

  const tripRequests: TripRequestData[] = data?.data?.tripRequests || [];
  const pagination = data?.data?.pagination || {
    total: 0,
    page: 1,
    limit: 5,
    totalPages: 1,
  };

  const total = pagination.total;
  const totalPages = Math.max(pagination.totalPages, 1);
  const formattedDate = formatDisplayDate(date);

  // Parse the user's currently selected time for conflict detection
  const selectedTimeParsed = currentSelectedTime ? format12HourTime(currentSelectedTime) : null;

  // Find if any existing trip conflicts with the user's selected time
  const conflictingTrip = selectedTimeParsed
    ? tripRequests.find((t) => {
        const tripTime = format12HourTime(t.scheduledAt);
        return tripTime.time24 === selectedTimeParsed.time24;
      })
    : null;

  const conflictingTripTime = conflictingTrip
    ? format12HourTime(conflictingTrip.scheduledAt)
    : null;

  return (
    <div
      className={`bg-white border border-slate-200 rounded-[14px] mt-3 overflow-hidden transition-all ${className}`}
      style={{ boxShadow: '0 1px 2px rgba(15,23,42,0.04)' }}
      aria-live="polite"
    >
      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-100">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-slate-50 border border-slate-200/80 text-slate-500 flex items-center justify-center shrink-0">
            <CalendarClock size={14} />
          </div>
          <div className="min-w-0">
            <h3 className="text-[13px] font-semibold text-slate-900 leading-tight">
              Day Schedule
              {selectedVehicle && (
                <span className="ml-2 text-[11px] font-mono font-medium text-slate-500 bg-slate-50 border border-slate-200/80 px-1.5 py-px rounded inline-flex items-center gap-1">
                  <Car size={10} className="text-slate-400" />
                  {selectedVehicle.registrationNumber}
                </span>
              )}
            </h3>
            <p className="text-[11.5px] text-slate-500 leading-snug mt-px">
              {formattedDate}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Summary pill */}
          {!isLoading && (
            <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10.5px] font-medium ${
              total === 0
                ? 'bg-emerald-50 text-emerald-700'
                : 'bg-amber-50 text-amber-800'
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${total === 0 ? 'bg-emerald-500' : 'bg-amber-500'}`} />
              {total === 0 ? 'Available' : `${total} ${total === 1 ? 'order' : 'orders'}`}
            </span>
          )}

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            title="Refresh schedule"
            className="p-1 rounded text-slate-400 hover:text-slate-600 hover:bg-slate-50 transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
            aria-label="Refresh vehicle schedule"
          >
            <RotateCw size={12} className={isFetching ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* ── Conflict Alert ── */}
      {conflictingTrip && conflictingTripTime && (
        <div className="mx-4 mt-3 p-3 bg-rose-50/60 border border-rose-200/80 rounded-lg flex items-start gap-2.5">
          <AlertTriangle size={14} className="text-rose-600 shrink-0 mt-0.5" />
          <p className="text-[11.5px] leading-relaxed text-rose-900 flex-1">
            <span className="font-semibold">Time Conflict:</span>{' '}
            Order <span className="font-mono font-semibold text-rose-700">{conflictingTrip.code}</span> is
            already scheduled at <span className="font-semibold">{conflictingTripTime.formatted}</span>.
            Choose a different time or vehicle.
          </p>
        </div>
      )}

      {/* ── Content ── */}
      <div className="px-4 py-3">
        {isLoading ? (
          /* Loading skeleton */
          <div className="space-y-2.5">
            {[1, 2].map((i) => (
              <div key={i} className="animate-pulse flex items-center gap-3 py-2.5">
                <div className="w-16 h-8 bg-slate-100 rounded-md" />
                <div className="flex-1 space-y-1.5">
                  <div className="h-3 w-3/4 bg-slate-100 rounded" />
                  <div className="h-3 w-1/2 bg-slate-50 rounded" />
                </div>
                <div className="w-16 h-5 bg-slate-100 rounded-full" />
              </div>
            ))}
          </div>
        ) : isError ? (
          /* Error state */
          <div className="py-6 flex flex-col items-center justify-center text-center">
            <p className="text-[12px] text-rose-600 font-medium">
              {(error as Error)?.message || 'Unable to load schedule.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-1.5 text-[11.5px] font-medium text-indigo-600 hover:text-indigo-800 hover:underline inline-flex items-center gap-1"
            >
              <RotateCw size={11} /> Retry
            </button>
          </div>
        ) : total === 0 ? (
          /* ── Empty State ── */
          <div className="py-5 flex flex-col items-center justify-center text-center">
            <div className="w-8 h-8 rounded-full bg-emerald-50 flex items-center justify-center mb-2">
              <CheckCircle2 size={16} className="text-emerald-600" />
            </div>
            <p className="text-[13px] font-semibold text-slate-900">
              No Scheduled Orders
            </p>
            <p className="text-[11.5px] text-slate-500 mt-0.5 max-w-xs leading-relaxed">
              This vehicle is free on <span className="font-medium text-slate-700">{formattedDate}</span>.
              You can book any reporting time.
            </p>
          </div>
        ) : (
          /* ── Trip List ── */
          <div className="space-y-px">
            {tripRequests.map((trip, idx) => {
              const tripTime = format12HourTime(trip.scheduledAt);
              const isConflict = Boolean(
                selectedTimeParsed && tripTime.time24 === selectedTimeParsed.time24
              );
              const isLast = idx === tripRequests.length - 1;

              return (
                <div
                  key={trip.id}
                  className={`group relative py-3 ${!isLast ? 'border-b border-slate-100' : ''} ${
                    isConflict ? 'bg-rose-50/40 -mx-4 px-4 rounded-lg border border-rose-200/70' : ''
                  }`}
                >
                  {/* Row: Time | Route | Status */}
                  <div className="flex items-start gap-3">
                    {/* Time block */}
                    <div className="shrink-0 w-[72px] text-center pt-0.5">
                      <span className="text-[15px] font-bold tabular-nums text-slate-900 leading-none">
                        {tripTime.time12}
                      </span>
                      <span className={`block text-[10px] font-bold uppercase tracking-wider mt-0.5 ${
                        isConflict ? 'text-rose-600' : 'text-slate-400'
                      }`}>
                        {tripTime.meridiem}
                      </span>
                    </div>

                    {/* Route column */}
                    <div className="flex-1 min-w-0">
                      {/* Order code + conflict tag */}
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[11px] font-mono font-medium text-slate-500">
                          {trip.code}
                        </span>
                        {isConflict && (
                          <span className="text-[9.5px] font-bold text-rose-700 bg-rose-100/80 px-1.5 py-px rounded uppercase tracking-wider">
                            Conflict
                          </span>
                        )}
                      </div>

                      {/* Route with dots */}
                      <div className="relative pl-3.5">
                        {/* Vertical line */}
                        <div className="absolute left-[4.5px] top-[7px] bottom-[7px] w-px bg-slate-200" aria-hidden="true" />

                        {/* Pickup */}
                        <div className="relative flex items-start gap-1.5 mb-1.5">
                          <CircleDot size={10} className="absolute -left-3.5 top-[3px] text-emerald-500 shrink-0" />
                          <p className="text-[12px] text-slate-700 leading-snug break-words" title={trip.pickupAddress}>
                            {trip.pickupAddress || 'Pickup not specified'}
                          </p>
                        </div>

                        {/* Drop */}
                        <div className="relative flex items-start gap-1.5">
                          <CircleDot size={10} className="absolute -left-3.5 top-[3px] text-slate-400 shrink-0" />
                          <p className="text-[12px] text-slate-600 leading-snug break-words" title={trip.dropAddress}>
                            {trip.dropAddress || 'Drop-off not specified'}
                          </p>
                        </div>
                      </div>

                      {/* Notes */}
                      {trip.notes && (
                        <div className="mt-1.5 flex items-start gap-1 text-[11px] text-slate-500">
                          <FileText size={10} className="shrink-0 text-slate-400 mt-0.5" />
                          <span className="italic leading-snug">{trip.notes}</span>
                        </div>
                      )}
                    </div>

                    {/* Status badge */}
                    <div className="shrink-0 pt-0.5">
                      {renderStatusBadge(trip.status)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* ── Pagination ── */}
        {total > 5 && (
          <div className="flex items-center justify-between gap-2 pt-3 mt-1 border-t border-slate-100 text-[11.5px] text-slate-500">
            <span>
              <span className="font-medium text-slate-700">{(page - 1) * 5 + 1}–{Math.min(page * 5, total)}</span>
              {' '}of{' '}
              <span className="font-medium text-slate-700">{total}</span>
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || isFetching}
                className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
                aria-label="Previous page"
              >
                <ChevronLeft size={12} className="inline -mt-px" /> Prev
              </button>
              <span className="px-1.5 text-[11px] font-semibold text-slate-600 tabular-nums">
                {page}/{totalPages}
              </span>
              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || isFetching}
                className="px-2 py-0.5 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
                aria-label="Next page"
              >
                Next <ChevronRight size={12} className="inline -mt-px" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VehicleScheduleSection;
