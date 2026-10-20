import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Check,
  CheckCircle2,
  Car,
  Clock,
  RotateCw,
  Calendar,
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
 */
function parseTimeToLocal(timeOrIso?: string): { hours: number; minutes: number } {
  if (!timeOrIso) return { hours: 0, minutes: 0 };

  // ISO timestamp (e.g. "2026-10-23T10:50:00.000Z")
  if (timeOrIso.includes('T')) {
    try {
      const d = new Date(timeOrIso);
      if (!isNaN(d.getTime())) {
        return { hours: d.getHours(), minutes: d.getMinutes() };
      }
    } catch {
      // fallback
    }
  }

  // Plain "HH:mm" string
  if (timeOrIso.includes(':')) {
    const parts = timeOrIso.trim().split(':');
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (!isNaN(h) && !isNaN(m)) {
      return { hours: h, minutes: m };
    }
  }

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
 * Format YYYY-MM-DD to a human-readable date (e.g., "Fri, 23 Oct 2026")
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
 * Semantic Status Badge
 */
function StatusBadge({ status }: { status: string }) {
  const norm = (status || '').toUpperCase();

  const getStyleClass = () => {
    switch (norm) {
      case 'RECEIVED':
        return 'v-sched-badge-received';
      case 'ACCEPTED':
      case 'ASSIGNED':
      case 'CONFIRMED':
        return 'v-sched-badge-accepted';
      case 'ON_TRIP':
      case 'IN_TRANSIT':
        return 'v-sched-badge-ontrip';
      case 'REJECTED':
      case 'CANCELLED':
        return 'v-sched-badge-rejected';
      case 'COMPLETED':
        return 'v-sched-badge-completed';
      default:
        return 'v-sched-badge-received';
    }
  };

  const getDotClass = () => {
    switch (norm) {
      case 'RECEIVED':
        return 'bg-blue-500';
      case 'ACCEPTED':
      case 'ASSIGNED':
      case 'CONFIRMED':
        return 'bg-emerald-500';
      case 'ON_TRIP':
      case 'IN_TRANSIT':
        return 'bg-purple-500';
      case 'REJECTED':
      case 'CANCELLED':
        return 'bg-rose-500';
      case 'COMPLETED':
        return 'bg-slate-400';
      default:
        return 'bg-blue-500';
    }
  };

  return (
    <span className={`v-sched-badge ${getStyleClass()}`}>
      <span className={`w-1 h-1 rounded-full ${getDotClass()}`} aria-hidden="true" />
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
    <div className={`v-sched-card ${className}`} aria-live="polite">
      {/* ── Header Bar ── */}
      <div className="v-sched-header">
        <div className="v-sched-header-left">
          <div className="v-sched-icon-box">
            <CalendarClock size={15} />
          </div>

          <div>
            <div className="v-sched-title-row">
              <h3 className="v-sched-title">Vehicle Daily Schedule</h3>
              {selectedVehicle && (
                <span className="v-sched-plate-pill">
                  <Car size={10} className="text-slate-500" />
                  {selectedVehicle.registrationNumber}
                </span>
              )}
            </div>
            <p className="v-sched-subtitle">
              <Calendar size={11} className="text-slate-400" />
              <span>{formattedDate}</span>
            </p>
          </div>
        </div>

        <div className="v-sched-header-right">
          {isLoading ? (
            <span className="v-sched-status-pill loading">
              <RotateCw size={10} className="animate-spin" />
              Checking...
            </span>
          ) : (
            <span className={`v-sched-status-pill ${total === 0 ? 'available' : 'busy'}`}>
              <span
                className={`w-1 h-1 rounded-full ${
                  total === 0 ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {total === 0 ? 'Available All Day' : `${total} ${total === 1 ? 'Trip Scheduled' : 'Trips Scheduled'}`}
            </span>
          )}

          <button
            type="button"
            onClick={() => refetch()}
            disabled={isFetching}
            title="Refresh vehicle schedule"
            aria-label="Refresh vehicle schedule"
            className="v-sched-refresh-btn"
          >
            <RotateCw size={11} className={isFetching ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="v-sched-body">
        {/* Direct Schedule Conflict Banner */}
        {conflictingTrip && conflictingTripTime && (
          <div className="v-sched-conflict-alert">
            <AlertTriangle size={14} className="v-sched-conflict-icon" />
            <div className="v-sched-conflict-text">
              <strong>Schedule Conflict:</strong> Order{' '}
              <span className="font-mono font-bold">{conflictingTrip.code}</span> is already
              booked on this vehicle at <strong>{conflictingTripTime.formatted}</strong> on {formattedDate}.
              Please choose a different pickup time or vehicle.
            </div>
          </div>
        )}

        {/* Loading State */}
        {isLoading ? (
          <div className="flex flex-col gap-2">
            {[1, 2].map((i) => (
              <div
                key={i}
                className="p-3 bg-slate-50 border border-slate-200 rounded-lg animate-pulse"
              >
                <div className="flex items-center justify-between mb-2">
                  <div className="w-20 h-4 bg-slate-200 rounded" />
                  <div className="w-14 h-4 bg-slate-200 rounded-full" />
                </div>
                <div className="flex flex-col gap-1.5">
                  <div className="w-3/4 h-3 bg-slate-200 rounded" />
                  <div className="w-1/2 h-3 bg-slate-200 rounded" />
                </div>
              </div>
            ))}
          </div>
        ) : isError ? (
          /* Error State */
          <div className="py-4 px-2 text-center flex flex-col items-center gap-1.5">
            <AlertTriangle size={18} className="text-rose-500" />
            <p className="m-0 text-xs text-rose-700 font-medium">
              {(error as Error)?.message || 'Unable to load vehicle schedule.'}
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
            >
              <RotateCw size={11} /> Try again
            </button>
          </div>
        ) : total === 0 ? (
          /* Empty State */
          <div className="v-sched-empty-container">
            <div className="v-sched-empty-icon-circle">
              <CheckCircle2 size={18} strokeWidth={2.5} />
            </div>
            <h4 className="v-sched-empty-title">Vehicle Available All Day</h4>
            <p className="v-sched-empty-desc">
              No previous driver requests or scheduled trips found for this vehicle on{' '}
              <span className="font-semibold text-slate-700">{formattedDate}</span>. You can safely book any reporting time.
            </p>
            <div className="v-sched-empty-badge">
              <Check size={11} strokeWidth={2.5} />
              <span>Fully Open Schedule — No Overlaps</span>
            </div>
          </div>
        ) : (
          /* Trip List */
          <div className="v-sched-trips-list">
            {tripRequests.map((trip) => {
              const tripTime = format12HourTime(trip.scheduledAt);
              const isConflict = Boolean(
                selectedTimeParsed && tripTime.time24 === selectedTimeParsed.time24
              );

              return (
                <div
                  key={trip.id}
                  className={`v-sched-trip-item ${isConflict ? 'has-conflict' : ''}`}
                >
                  {/* Top Bar: Time Chip + Order Code + Conflict Tag + Status */}
                  <div className="v-sched-trip-top">
                    <div className="v-sched-trip-top-left">
                      <div className="v-sched-time-badge">
                        <Clock size={11} className="text-slate-400" />
                        <span className="v-sched-time-digits">{tripTime.time12}</span>
                        <span className="v-sched-time-meridiem">{tripTime.meridiem}</span>
                      </div>

                      <span className="v-sched-order-code">
                        {trip.code || trip.id.slice(0, 8)}
                      </span>

                      {isConflict && (
                        <span className="v-sched-conflict-tag">
                          <AlertTriangle size={10} strokeWidth={2.5} />
                          Time Conflict
                        </span>
                      )}
                    </div>

                    <StatusBadge status={trip.status} />
                  </div>

                  {/* Route Timeline */}
                  <div className="v-sched-route-timeline">
                    <div className="v-sched-route-line" aria-hidden="true" />

                    {/* Pickup Point */}
                    <div className="v-sched-route-point">
                      <div className="v-sched-point-node">
                        <span className="v-sched-node-pickup" />
                      </div>
                      <div className="v-sched-point-content">
                        <span className="v-sched-point-label">Pickup Location</span>
                        <p className="v-sched-point-address">
                          {trip.pickupAddress || 'Address not specified'}
                        </p>
                      </div>
                    </div>

                    {/* Drop-off Point */}
                    <div className="v-sched-route-point">
                      <div className="v-sched-point-node">
                        <span className="v-sched-node-drop" />
                      </div>
                      <div className="v-sched-point-content">
                        <span className="v-sched-point-label">Drop-off Destination</span>
                        <p className="v-sched-point-address">
                          {trip.dropAddress || 'Address not specified'}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Pagination */}
        {total > 5 && (
          <div className="v-sched-pagination">
            <span>
              Showing <strong className="text-slate-800">{(page - 1) * 5 + 1}–{Math.min(page * 5, total)}</strong> of{' '}
              <strong className="text-slate-800">{total}</strong> requests
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1 || isFetching}
                aria-label="Previous page"
                className="v-sched-pagination-btn"
              >
                <ChevronLeft size={11} /> Prev
              </button>

              <span className="px-1 text-[11px] font-bold text-slate-700 font-mono">
                {page} / {totalPages}
              </span>

              <button
                type="button"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages || isFetching}
                aria-label="Next page"
                className="v-sched-pagination-btn"
              >
                Next <ChevronRight size={11} />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default VehicleScheduleSection;
