import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarClock,
  Clock,
  MapPin,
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

/**
 * Format YYYY-MM-DD to a human-readable date (e.g., "Wednesday, 21 Oct 2026")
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
 * Extract time string (HH:mm) from scheduledAt ISO or direct field
 */
function extractScheduledTime(scheduledAt?: string): string {
  if (!scheduledAt) return '--:--';
  try {
    const d = new Date(scheduledAt);
    if (!isNaN(d.getTime())) {
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      return `${hours}:${minutes}`;
    }
  } catch {
    // fallback
  }
  return scheduledAt.length > 5 ? scheduledAt.slice(11, 16) : scheduledAt;
}

/**
 * Renders status badge with appropriate semantic styling
 */
function renderStatusPill(status: string) {
  const norm = (status || '').toUpperCase();
  let badgeClass = 'bg-slate-100 text-slate-700 border-slate-200';
  let dotClass = 'bg-slate-500';

  if (norm === 'RECEIVED') {
    badgeClass = 'bg-blue-50 text-blue-700 border-blue-200';
    dotClass = 'bg-blue-500';
  } else if (norm === 'ACCEPTED' || norm === 'CONFIRMED' || norm === 'ASSIGNED') {
    badgeClass = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    dotClass = 'bg-emerald-500';
  } else if (norm === 'ON_TRIP' || norm === 'IN_TRANSIT') {
    badgeClass = 'bg-indigo-50 text-indigo-700 border-indigo-200';
    dotClass = 'bg-indigo-500 animate-pulse';
  } else if (norm === 'REJECTED' || norm === 'CANCELLED') {
    badgeClass = 'bg-rose-50 text-rose-700 border-rose-200';
    dotClass = 'bg-rose-500';
  } else if (norm === 'COMPLETED') {
    badgeClass = 'bg-slate-100 text-slate-600 border-slate-200';
    dotClass = 'bg-slate-400';
  }

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold border uppercase tracking-wide ${badgeClass}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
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

  // Check if current user-entered time conflicts with an existing booking
  const conflictingTrip = currentSelectedTime
    ? tripRequests.find((t) => {
        const tripTime = extractScheduledTime(t.scheduledAt);
        return tripTime === currentSelectedTime;
      })
    : null;

  return (
    <div
      className={`vehicle-day-schedule-card border border-indigo-100/90 bg-gradient-to-b from-indigo-50/40 via-white to-slate-50/50 rounded-xl p-4 mt-3 transition-all ${className}`}
      aria-live="polite"
    >
      {/* 1. Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pb-3 border-b border-slate-200/80">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-indigo-600/10 text-indigo-700 flex items-center justify-center shrink-0">
            <CalendarClock size={17} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-[13.5px] font-bold text-slate-900 tracking-tight">
                Vehicle Schedule
              </h3>
              {selectedVehicle && (
                <span className="inline-flex items-center gap-1 text-[11.5px] font-mono font-bold bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded border border-slate-200">
                  <Car size={11} className="text-slate-500" />
                  <span>{selectedVehicle.registrationNumber}</span>
                </span>
              )}
            </div>
            <p className="text-[12px] text-slate-500 font-medium">
              Orders for <span className="font-semibold text-slate-700">{formattedDate}</span>
            </p>
          </div>
        </div>

        {/* Status Pill Badge */}
        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          {isLoading ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium bg-slate-100 text-slate-600 animate-pulse">
              <RotateCw size={12} className="animate-spin" />
              <span>Checking schedule…</span>
            </span>
          ) : total === 0 ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200/80">
              <CheckCircle2 size={13} className="text-emerald-600" />
              <span>0 Active Orders • Available</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-bold bg-amber-50 text-amber-800 border border-amber-200">
              <Clock size={12} className="text-amber-600" />
              <span>
                {total} {total === 1 ? 'Scheduled Order' : 'Scheduled Orders'}
              </span>
            </span>
          )}

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            title="Refresh day schedule"
            className="p-1.5 rounded-md hover:bg-slate-200/60 text-slate-500 hover:text-slate-800 transition disabled:opacity-50"
            aria-label="Refresh day schedule"
          >
            <RotateCw size={13} className={isFetching ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* 2. Direct Time Conflict Alert Warning */}
      {conflictingTrip && (
        <div className="mt-3 p-3 bg-rose-50 border border-rose-200 rounded-lg flex items-start gap-2.5 text-rose-900 animate-fadeIn">
          <AlertTriangle size={16} className="text-rose-600 shrink-0 mt-0.5" />
          <div className="text-[12.5px] leading-relaxed flex-1">
            <span className="font-bold">Schedule Overlap Alert:</span> A driver order (
            <span className="font-mono font-bold text-rose-700">{conflictingTrip.code}</span>) is
            already booked for this vehicle at{' '}
            <span className="font-bold">{currentSelectedTime}</span> on {formattedDate}. Please
            choose an alternate reporting time or select another vehicle to avoid conflicting dispatches.
          </div>
        </div>
      )}

      {/* 3. Schedule Content Area */}
      <div className="mt-3">
        {isLoading ? (
          // Loading Skeletons
          <div className="space-y-2.5 py-1">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="p-3 bg-white border border-slate-100 rounded-lg animate-pulse flex flex-col gap-2"
              >
                <div className="flex items-center justify-between">
                  <div className="h-4 w-24 bg-slate-200 rounded" />
                  <div className="h-4 w-16 bg-slate-200 rounded-full" />
                </div>
                <div className="h-3 w-3/4 bg-slate-100 rounded" />
              </div>
            ))}
          </div>
        ) : isError ? (
          // Error State
          <div className="py-4 text-center text-slate-600 text-sm flex flex-col items-center gap-2">
            <p className="text-rose-600 font-medium text-[13px]">
              {(error as Error)?.message || 'Unable to retrieve vehicle day schedule.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="text-xs font-bold text-indigo-600 hover:underline inline-flex items-center gap-1"
            >
              <RotateCw size={11} /> Try again
            </button>
          </div>
        ) : total === 0 ? (
          // Positive Empty State
          <div className="py-3 px-3.5 bg-emerald-50/50 border border-emerald-100 rounded-lg text-emerald-900 text-xs flex items-center gap-2.5">
            <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
            <div className="leading-relaxed">
              No previous driver requests found for this vehicle on{' '}
              <span className="font-bold">{formattedDate}</span>. You can safely allocate this
              vehicle for any reporting time.
            </div>
          </div>
        ) : (
          // List of Scheduled Orders (Paginated 5 per page)
          <div className="space-y-2">
            {tripRequests.map((trip) => {
              const tripTime = extractScheduledTime(trip.scheduledAt);
              const isDirectConflict = Boolean(
                currentSelectedTime && tripTime === currentSelectedTime
              );

              return (
                <div
                  key={trip.id}
                  className={`p-3 rounded-lg border transition-all ${
                    isDirectConflict
                      ? 'bg-rose-50/80 border-rose-300 ring-1 ring-rose-300'
                      : 'bg-white hover:bg-slate-50/80 border-slate-200/80 shadow-2xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap mb-1.5">
                    {/* Time & Code */}
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 text-[12.5px] font-bold text-slate-900 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                        <Clock size={12} className="text-indigo-600" />
                        <span>{tripTime}</span>
                      </span>

                      <span className="text-[12px] font-mono font-semibold text-slate-600">
                        {trip.code}
                      </span>

                      {isDirectConflict && (
                        <span className="text-[11px] font-bold text-rose-600 bg-rose-100/80 px-1.5 py-0.5 rounded">
                          Exact Conflict
                        </span>
                      )}
                    </div>

                    {/* Status Pill */}
                    {renderStatusPill(trip.status)}
                  </div>

                  {/* Route Information */}
                  <div className="text-[12px] text-slate-700 flex flex-col gap-1 pl-0.5">
                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin size={12} className="text-emerald-600 shrink-0" />
                      <span className="text-slate-500 text-[11px] font-medium shrink-0">From:</span>
                      <span className="truncate font-medium text-slate-800" title={trip.pickupAddress}>
                        {trip.pickupAddress}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 truncate">
                      <MapPin size={12} className="text-rose-600 shrink-0" />
                      <span className="text-slate-500 text-[11px] font-medium shrink-0">To:</span>
                      <span className="truncate font-medium text-slate-800" title={trip.dropAddress}>
                        {trip.dropAddress}
                      </span>
                    </div>
                  </div>

                  {/* Notes Preview if available */}
                  {trip.notes && (
                    <div className="mt-1.5 pt-1.5 border-t border-slate-100 flex items-center gap-1 text-[11px] text-slate-500 italic">
                      <FileText size={11} className="shrink-0 text-slate-400" />
                      <span className="truncate">{trip.notes}</span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* 4. Pagination Controls (5 items per page) */}
        {total > 5 && (
          <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-slate-200/80 text-[12px] text-slate-600">
            <span className="font-medium text-[11.5px]">
              Showing <span className="font-bold text-slate-800">{(page - 1) * 5 + 1}</span>–
              <span className="font-bold text-slate-800">
                {Math.min(page * 5, total)}
              </span>{' '}
              of <span className="font-bold text-slate-800">{total}</span> requests
            </span>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || isFetching}
                className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-0.5 text-xs font-semibold"
                aria-label="Previous page"
              >
                <ChevronLeft size={13} />
                <span>Prev</span>
              </button>

              <span className="px-2 text-xs font-bold text-slate-700">
                {page} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || isFetching}
                className="px-2.5 py-1 rounded border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed transition flex items-center gap-0.5 text-xs font-semibold"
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
