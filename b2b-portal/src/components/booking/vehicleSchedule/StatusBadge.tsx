import React from 'react';
import { ACTIVE_TRIP_STAGE, ORDER_STATUS } from '@/constants/orderStatuses';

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
      case ORDER_STATUS.RECEIVED:
        return 'v-sched-badge-received';
      case ORDER_STATUS.ACCEPTED:
      case 'ASSIGNED':
      case 'CONFIRMED':
        return 'v-sched-badge-accepted';
      case 'ON_TRIP':
      case ACTIVE_TRIP_STAGE.IN_TRANSIT:
        return 'v-sched-badge-ontrip';
      case ORDER_STATUS.REJECTED:
      case ORDER_STATUS.CANCELLED:
        return 'v-sched-badge-rejected';
      case ORDER_STATUS.COMPLETED:
        return 'v-sched-badge-completed';
      default:
        return 'v-sched-badge-received';
    }
  };

  const getDotClass = () => {
    switch (norm) {
      case ORDER_STATUS.RECEIVED:
        return 'bg-blue-500';
      case ORDER_STATUS.ACCEPTED:
      case 'ASSIGNED':
      case 'CONFIRMED':
        return 'bg-emerald-500';
      case 'ON_TRIP':
      case ACTIVE_TRIP_STAGE.IN_TRANSIT:
        return 'bg-purple-500';
      case ORDER_STATUS.REJECTED:
      case ORDER_STATUS.CANCELLED:
        return 'bg-rose-500';
      case ORDER_STATUS.COMPLETED:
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
