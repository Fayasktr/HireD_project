import React from 'react';
import { AlertTriangle, RotateCw } from 'lucide-react';
import type { CompanyVehicle } from '../dashboard/fleetTypes';
import {
  useVehicleSchedule,
  ScheduleHeader,
  ScheduleConflictAlert,
  TripScheduleItem,
  ScheduleEmptyState,
  SchedulePagination,
  format12HourTime,
} from './vehicleSchedule';

export interface VehicleScheduleSectionProps {
  vehicleId: string;
  selectedVehicle?: CompanyVehicle | null;
  date: string; // YYYY-MM-DD
  currentSelectedTime?: string; // HH:mm (optional, to flag direct conflicts)
  limit?: number; // pagination items per page (default: 5)
  className?: string;
}

/**
 * Vehicle Schedule Section orchestrator component.
 *
 * Adheres to SOLID Principles:
 * - Single Responsibility (SRP): Orchestrates cohesive child components without internalizing data querying or low-level DOM rendering.
 * - Open/Closed (OCP): Accepts pluggable configurations (limit, className, currentSelectedTime) and allows extension without modifying child internals.
 * - Liskov Substitution (LSP): Subcomponents conform strictly to their individual contract interfaces.
 * - Interface Segregation (ISP): Decomposed into minimal, focused child interfaces (Header, ConflictAlert, TripItem, Pagination, EmptyState).
 * - Dependency Inversion (DIP): Depends on the `useVehicleSchedule` hook abstraction rather than directly coupling to fetch clients or TanStack query keys.
 */
export const VehicleScheduleSection: React.FC<VehicleScheduleSectionProps> = ({
  vehicleId,
  selectedVehicle,
  date,
  currentSelectedTime,
  limit = 5,
  className = '',
}) => {
  const {
    page,
    setPage,
    tripRequests,
    total,
    totalPages,
    formattedDate,
    conflictingTrip,
    conflictingTripTime,
    selectedTimeParsed,
    isLoading,
    isError,
    error,
    isFetching,
    refetch,
  } = useVehicleSchedule({
    vehicleId,
    date,
    currentSelectedTime,
    limit,
  });

  return (
    <div className={`v-sched-card ${className}`} aria-live="polite">
      {/* ── 1. Header (SRP: ScheduleHeader) ── */}
      <ScheduleHeader
        selectedVehicle={selectedVehicle}
        formattedDate={formattedDate}
        total={total}
        isLoading={isLoading}
        isFetching={isFetching}
        onRefresh={refetch}
      />

      {/* ── 2. Card Content Body ── */}
      <div className="v-sched-body">
        {/* Schedule Collision Alert Banner (SRP: ScheduleConflictAlert) */}
        {conflictingTrip && conflictingTripTime && (
          <ScheduleConflictAlert
            conflictingTrip={conflictingTrip}
            conflictingTripTime={conflictingTripTime}
            formattedDate={formattedDate}
          />
        )}

        {/* Loading State Skeleton */}
        {isLoading ? (
          <div className="flex flex-col gap-2" role="status" aria-label="Loading schedule">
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
              onClick={refetch}
              className="mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-700"
            >
              <RotateCw size={11} /> Try again
            </button>
          </div>
        ) : total === 0 ? (
          /* Empty State (SRP: ScheduleEmptyState) */
          <ScheduleEmptyState formattedDate={formattedDate} />
        ) : (
          /* Trip List */
          <div className="v-sched-trips-list" role="list">
            {tripRequests.map((trip) => {
              const tripTime = format12HourTime(trip.scheduledAt);
              const isConflict = Boolean(
                selectedTimeParsed && tripTime.time24 === selectedTimeParsed.time24
              );

              return (
                <TripScheduleItem
                  key={trip.id}
                  trip={trip}
                  isConflict={isConflict}
                  tripTime={tripTime}
                />
              );
            })}
          </div>
        )}

        {/* ── 3. Pagination with limit = 5 (SRP: SchedulePagination) ── */}
        {!isLoading && !isError && total > 0 && (
          <SchedulePagination
            page={page}
            totalPages={totalPages}
            total={total}
            limit={limit}
            onPageChange={setPage}
            isLoading={isFetching}
          />
        )}
      </div>
    </div>
  );
};

export default VehicleScheduleSection;
