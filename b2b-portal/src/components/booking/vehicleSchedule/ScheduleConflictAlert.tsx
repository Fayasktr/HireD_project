import React from 'react';
import { AlertTriangle } from 'lucide-react';
import type { TripRequestData } from '../../../services/tripRequestService';
import type { FormattedTimeResult } from './timeUtils';

export interface ScheduleConflictAlertProps {
  conflictingTrip: TripRequestData;
  conflictingTripTime: FormattedTimeResult;
  formattedDate: string;
  className?: string;
}

/**
 * Renders a prominent conflict warning banner if the user's selected pickup time
 * matches an already scheduled trip for the vehicle.
 * Single Responsibility: Presenting schedule collision warnings.
 */
export const ScheduleConflictAlert: React.FC<ScheduleConflictAlertProps> = ({
  conflictingTrip,
  conflictingTripTime,
  formattedDate,
  className = '',
}) => {
  return (
    <div className={`v-sched-conflict-alert ${className}`} role="alert">
      <AlertTriangle size={14} className="v-sched-conflict-icon" />
      <div className="v-sched-conflict-text">
        <strong>Schedule Conflict:</strong> Order{' '}
        <span className="font-mono font-bold">{conflictingTrip.code}</span> is already
        booked on this vehicle at <strong>{conflictingTripTime.formatted}</strong> on {formattedDate}.
        Please choose a different pickup time or vehicle.
      </div>
    </div>
  );
};
