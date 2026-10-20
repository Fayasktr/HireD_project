import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarClock,
  Clock,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  CheckCircle2,
  Car,
  RotateCw,
  FileText,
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
 * Parses time from an ISO timestamp or a "HH:mm" string
 */
function parseTimeString(timeOrIso?: string): { hours: number; minutes: number } {
  if (!timeOrIso) return { hours: 0, minutes: 0 };

  // If ISO string like 2026-10-21T04:20:00.000Z or 2026-10-21T04:20
  if (timeOrIso.includes('T')) {
    const afterT = timeOrIso.split('T')[1];
    if (afterT) {
      const parts = afterT.split(':');
      const h = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      if (!isNaN(h) && !isNaN(m)) {
        return { hours: h, minutes: m };
      }
    }
  }

  // If direct "HH:mm" string like "04:20" or "16:45"
  if (timeOrIso.includes(':')) {
    const parts = timeOrIso.trim().split(':');
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (!isNaN(h) && !isNaN(m)) {
      return { hours: h, minutes: m };
    }
  }

  // Fallback to Date object parsing
  try {
    const d = new Date(timeOrIso);
    if (!isNaN(d.getTime())) {
      return { hours: d.getHours(), minutes: d.getMinutes() };
    }
  } catch {
    // fallback
  }

  return { hours: 0, minutes: 0 };
}

/**
 * Formats time into 12-hour format with explicit AM/PM designation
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

  const { hours, minutes } = parseTimeString(timeOrIso);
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
 * Renders status badge with soft semantic styling adhering to AGENTS.md
 */
function renderStatusPill(status: string) {
  const norm = (status || '').toUpperCase();
  let badgeClass = 'bg-slate-100 text-slate-700 border-slate-200';
  let dotClass = 'bg-slate-400';

  if (norm === 'RECEIVED') {
    badgeClass = 'bg-blue-50 text-blue-700 border-blue-200/80';
    dotClass = 'bg-blue-500';
  } else if (norm === 'ACCEPTED' || norm === 'CONFIRMED' || norm === 'ASSIGNED') {
    badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
    dotClass = 'bg-emerald-500';
  } else if (norm === 'ON_TRIP' || norm === 'IN_TRANSIT') {
    badgeClass = 'bg-indigo-50 text-indigo-700 border-indigo-200/80';
    dotClass = 'bg-indigo-500 animate-pulse';
  } else if (norm === 'REJECTED' || norm === 'CANCELLED') {
    badgeClass = 'bg-rose-50 text-rose-700 border-rose-200/80';
    dotClass = 'bg-rose-500';
  } else if (norm === 'COMPLETED') {
    badgeClass = 'bg-slate-100 text-slate-700 border-slate-200';
    dotClass = 'bg-slate-400';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold border uppercase tracking-wider ${badgeClass}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
      <span>{norm}</span>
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

  // Time format for current selected time
  const selectedTimeParsed = currentSelectedTime ? format12HourTime(currentSelectedTime) : null;

  // Check if current user-entered time directly conflicts with an existing trip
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
      className={`vehicle-schedule-card bg-white border border-slate-200 rounded-[14px] p-4.5 mt-3 shadow-xs transition-all ${className}`}
      aria-live="polite"
    >
      {/* 1. Calm Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3.5 border-b border-slate-100">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-8.5 h-8.5 rounded-lg bg-slate-100 border border-slate-200/70 text-slate-700 flex items-center justify-center shrink-0">
            <CalendarClock size={16} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[13.5px] font-semibold text-slate-900 tracking-tight">
                Vehicle Schedule
              </h3>
              {selectedVehicle && (
                <span className="inline-flex items-center gap-1 text-[11px] font-mono font-medium bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-slate-200">
                  <Car size={11} className="text-slate-500" />
                  <span>{selectedVehicle.registrationNumber}</span>
                </span>
              )}
            </div>
            <p className="text-[12px] text-slate-500 mt-0.5">
              Orders for <span className="font-medium text-slate-700">{formattedDate}</span>
            </p>
          </div>
        </div>

        {/* Schedule Summary Badge & Refresh */}
        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          {isLoading ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-slate-100 text-slate-600 animate-pulse">
              <RotateCw size={11} className="animate-spin" />
              <span>Checking schedule…</span>
            </span>
          ) : total === 0 ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200/70">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              <span>0 Orders • Available</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-slate-100 text-slate-800 border border-slate-200">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-600" />
              <span>
                {total} {total === 1 ? 'Order' : 'Orders'} Scheduled
              </span>
            </span>
          )}

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            title="Refresh vehicle schedule"
            className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
            aria-label="Refresh vehicle schedule"
          >
            <RotateCw size={13} className={isFetching ? 'animate-spin text-slate-700' : ''} />
          </button>
        </div>
      </div>

      {/* 2. Direct Time Conflict Alert Warning */}
      {conflictingTrip && conflictingTripTime && (
        <div className="mt-3.5 p-3.5 bg-rose-50/70 border border-rose-200/90 rounded-xl flex items-start gap-3 text-rose-950 animate-fadeIn">
          <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
          <div className="text-[12px] leading-relaxed flex-1">
            <span className="font-semibold text-rose-900">Schedule Overlap Alert:</span> Driver order{' '}
            <span className="font-mono font-bold text-rose-700">{conflictingTrip.code}</span> is
            already booked for this vehicle at{' '}
            <span className="font-bold text-rose-900">{conflictingTripTime.formatted}</span> on{' '}
            <span className="font-medium text-rose-800">{formattedDate}</span>. Please choose an
            alternate reporting time or select another vehicle to avoid conflicting dispatches.
          </div>
        </div>
      )}

      {/* 3. Schedule Content Area */}
      <div className="mt-3.5">
        {isLoading ? (
          // Loading Skeletons matching card layout
          <div className="space-y-3 py-1">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="p-3.5 bg-slate-50/60 border border-slate-100 rounded-xl animate-pulse flex flex-col gap-2.5"
              >
                <div className="flex items-center justify-between">
                  <div className="h-4 w-28 bg-slate-200 rounded" />
                  <div className="h-4 w-20 bg-slate-200 rounded-full" />
                </div>
                <div className="space-y-1.5 pt-1">
                  <div className="h-3 w-4/5 bg-slate-100 rounded" />
                  <div className="h-3 w-3/5 bg-slate-100 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          // Error State with Retry
          <div className="py-6 px-4 text-center text-slate-600 flex flex-col items-center justify-center gap-2 bg-slate-50/50 rounded-xl border border-slate-200/60">
            <p className="text-rose-600 font-medium text-[12.5px]">
              {(error as Error)?.message || 'Unable to retrieve vehicle day schedule.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 hover:underline inline-flex items-center gap-1.5 mt-0.5"
            >
              <RotateCw size={12} /> Try again
            </button>
          </div>
        ) : total === 0 ? (
          // Quiet, Calm Reassuring Empty State
          <div className="py-6 px-4 bg-slate-50/50 border border-slate-200/60 rounded-xl flex flex-col items-center justify-center text-center">
            <div className="w-9 h-9 rounded-full bg-emerald-50 border border-emerald-200/60 flex items-center justify-center text-emerald-600 mb-2">
              <CheckCircle2 size={18} />
            </div>
            <h4 className="text-[13px] font-semibold text-slate-900">
              Vehicle Available All Day
            </h4>
            <p className="text-[12px] text-slate-500 max-w-sm mt-0.5 leading-relaxed">
              No previous driver requests found for this vehicle on{' '}
              <span className="font-medium text-slate-700">{formattedDate}</span>. You can safely
              allocate this vehicle for any reporting time.
            </p>
          </div>
        ) : (
          // List of Scheduled Orders with Journey Timeline
          <div className="space-y-2.5">
            {tripRequests.map((trip) => {
              const tripTime = format12HourTime(trip.scheduledAt);
              const isDirectConflict = Boolean(
                selectedTimeParsed && tripTime.time24 === selectedTimeParsed.time24
              );

              return (
                <div
                  key={trip.id}
                  className={`p-3.5 rounded-xl border transition-all ${
                    isDirectConflict
                      ? 'bg-rose-50/60 border-rose-200 ring-1 ring-rose-200/80 shadow-2xs'
                      : 'bg-slate-50/40 hover:bg-slate-50/80 border-slate-200/80'
                  }`}
                >
                  {/* Top Bar: Time with AM/PM, Code, Conflict Tag, Status Pill */}
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-2.5 pb-2 border-b border-slate-100">
                    <div className="flex items-center gap-2 flex-wrap">
                      {/* Explicit 12-Hour Time with AM/PM */}
                      <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-slate-900 shadow-2xs">
                        <Clock size={12} className="text-slate-400 shrink-0" />
                        <span className="font-bold text-[13px] tabular-nums tracking-tight text-slate-900">
                          {tripTime.time12}
                        </span>
                        <span className="text-[10px] font-bold text-slate-600 bg-slate-100 border border-slate-200 px-1 py-0.2 rounded uppercase tracking-wider ml-0.5">
                          {tripTime.meridiem}
                        </span>
                      </div>

                      {/* Order Code */}
                      <span className="text-[11.5px] font-mono font-medium text-slate-600">
                        {trip.code}
                      </span>

                      {/* Direct Conflict Badge */}
                      {isDirectConflict && (
                        <span className="text-[10.5px] font-bold text-rose-700 bg-rose-100/90 border border-rose-200 px-1.5 py-0.5 rounded">
                          Exact Conflict
                        </span>
                      )}
                    </div>

                    {/* Status Pill */}
                    {renderStatusPill(trip.status)}
                  </div>

                  {/* Route Journey Timeline */}
                  <div className="relative pl-5 py-0.5">
                    {/* Vertical Connecting Line */}
                    <div
                      className="absolute left-[5.5px] top-[14px] bottom-[14px] w-px border-l border-dashed border-slate-300"
                      aria-hidden="true"
                    />

                    {/* Pickup Location */}
                    <div className="relative flex items-start gap-2 mb-2">
                      <div
                        className="absolute -left-5 top-1 w-3 h-3 rounded-full border-2 border-emerald-600 bg-emerald-50 shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none mb-0.5">
                          Pickup
                        </span>
                        <p
                          className="text-[12.5px] font-medium text-slate-800 leading-snug break-words"
                          title={trip.pickupAddress}
                        >
                          {trip.pickupAddress || 'Address not specified'}
                        </p>
                      </div>
                    </div>

                    {/* Drop-off Location */}
                    <div className="relative flex items-start gap-2">
                      <div
                        className="absolute -left-5 top-1 w-3 h-3 rounded-full border-2 border-slate-700 bg-slate-100 shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 flex-1">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block leading-none mb-0.5">
                          Drop-off
                        </span>
                        <p
                          className="text-[12.5px] font-medium text-slate-800 leading-snug break-words"
                          title={trip.dropAddress}
                        >
                          {trip.dropAddress || 'Address not specified'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Notes / Special Instructions if available */}
                  {trip.notes && (
                    <div className="mt-2.5 pt-2 border-t border-slate-100 flex items-start gap-1.5 text-[11.5px] text-slate-600">
                      <FileText size={12} className="shrink-0 text-slate-400 mt-0.5" />
                      <span className="leading-snug italic text-slate-600">
                        <span className="font-medium not-italic text-slate-500">Note: </span>
                        {trip.notes}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 4. Clean Pagination Controls (5 items per page) */}
        {total > 5 && (
          <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-slate-100 text-[12px] text-slate-500">
            <span className="font-medium text-[11.5px]">
              Showing <span className="font-semibold text-slate-800">{(page - 1) * 5 + 1}</span>–
              <span className="font-semibold text-slate-800">
                {Math.min(page * 5, total)}
              </span>{' '}
              of <span className="font-semibold text-slate-800">{total}</span> requests
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || isFetching}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-0.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
                aria-label="Previous page"
              >
                <ChevronLeft size={13} />
                <span>Prev</span>
              </button>

              <span className="px-2 text-xs font-semibold text-slate-700 tabular-nums">
                {page} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || isFetching}
                className="px-2.5 py-1 rounded-md border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-0.5 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/30"
                aria-label="Next page"
              >
                <span>Next</span>
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VehicleScheduleSection;
