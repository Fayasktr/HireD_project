import React from 'react';
import { CalendarClock, Car, Calendar, RotateCw } from 'lucide-react';
import type { CompanyVehicle } from '../../dashboard/fleetTypes';

export interface ScheduleHeaderProps {
  selectedVehicle?: CompanyVehicle | null;
  formattedDate: string;
  total: number;
  isLoading: boolean;
  isFetching: boolean;
  onRefresh: () => void;
  className?: string;
}

/**
 * Header component for the vehicle daily schedule card.
 * Single Responsibility: Presenting vehicle metadata, current date, overall availability status, and refresh trigger.
 */
export const ScheduleHeader: React.FC<ScheduleHeaderProps> = ({
  selectedVehicle,
  formattedDate,
  total,
  isLoading,
  isFetching,
  onRefresh,
  className = '',
}) => {
  return (
    <div className={`v-sched-header ${className}`}>
      {/* Left: Icon + Vehicle plate + Date */}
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

      {/* Right: Availability Status Pill + Refresh Action */}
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
          onClick={onRefresh}
          disabled={isFetching}
          title="Refresh vehicle schedule"
          aria-label="Refresh vehicle schedule"
          className="v-sched-refresh-btn"
        >
          <RotateCw size={11} className={isFetching ? 'animate-spin' : ''} />
        </button>
      </div>
    </div>
  );
};
