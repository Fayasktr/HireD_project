import React from 'react';
import { Check, CheckCircle2 } from 'lucide-react';

export interface ScheduleEmptyStateProps {
  formattedDate: string;
  className?: string;
}

/**
 * Renders a clean empty state card when no orders exist on the selected date.
 * Single Responsibility: Presenting the vehicle available all day state.
 */
export const ScheduleEmptyState: React.FC<ScheduleEmptyStateProps> = ({
  formattedDate,
  className = '',
}) => {
  return (
    <div className={`v-sched-empty-container ${className}`}>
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
  );
};
