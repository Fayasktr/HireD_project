import React from 'react';

export interface StatusBadgeProps {
  status: string;
  className?: string;
}

/**
 * Semantic Status Badge component for vehicle schedule items.
 * Single Responsibility: Presentation of trip order status.
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className = '' }) => {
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
    <span className={`v-sched-badge ${getStyleClass()} ${className}`}>
      <span className={`w-1 h-1 rounded-full ${getDotClass()}`} aria-hidden="true" />
      {norm}
    </span>
  );
};
