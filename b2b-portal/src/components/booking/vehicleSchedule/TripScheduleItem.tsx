import React from 'react';
import { Clock, AlertTriangle } from 'lucide-react';
import type { TripRequestData } from '../../../services/tripRequestService';
import { format12HourTime, type FormattedTimeResult } from './timeUtils';
import { StatusBadge } from './StatusBadge';

export interface TripScheduleItemProps {
  trip: TripRequestData;
  isConflict: boolean;
  tripTime?: FormattedTimeResult;
  className?: string;
}

/**
 * Renders an individual scheduled trip item with route timeline.
 * Single Responsibility: Presenting an individual order card within the day's vehicle schedule.
 */
export const TripScheduleItem: React.FC<TripScheduleItemProps> = ({
  trip,
  isConflict,
  tripTime: providedTripTime,
  className = '',
}) => {
  const tripTime = providedTripTime || format12HourTime(trip.scheduledAt);

  return (
    <div
      className={`v-sched-trip-item ${isConflict ? 'has-conflict' : ''} ${className}`}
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
};
