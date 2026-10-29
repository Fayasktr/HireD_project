import React from 'react';

/* ─── Status Badge ─── */

export type StatusVariant =
  | 'received'
  | 'accepted'
  | 'pending'
  | 'cancelled'
  | 'assigned'
  | 'scheduled'
  | 'in-transit'
  | 'completed';

export interface StatusBadgeProps {
  status: StatusVariant;
  label: string;
  pulse?: boolean;
}

/**
 * StatusBadge — Reusable status indicator with dot + label.
 * Follows OCP: New statuses added via the variant lookup, no JSX changes needed.
 */
export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, label, pulse }) => {
  return (
    <span className={`status-badge status-badge--${status}`}>
      <span className={`status-badge__dot ${pulse ? 'animate-pulse' : ''}`} />
      <span>{label}</span>
    </span>
  );
};

/* ─── Route Display ─── */

export interface RouteDisplayProps {
  pickupLocation: string;
  pickupSub?: string;
  dropLocation: string;
  dropSub?: string;
  compact?: boolean;
}

/**
 * RouteDisplay — Shows pickup → destination with vertical connector.
 * Follows SRP: pure visual, no data logic.
 */
export const RouteDisplay: React.FC<RouteDisplayProps> = ({
  pickupLocation,
  pickupSub,
  dropLocation,
  dropSub,
  compact,
}) => {
  return (
    <div className={`route-display ${compact ? 'route-display--compact' : ''}`}>
      <div className="route-display__point">
        <div className="route-display__dot route-display__dot--pickup" />
        <div className="route-display__text">
          <span className="route-display__label">PICKUP</span>
          <span className="route-display__location">{pickupLocation || 'Pickup location not specified'}</span>
          {pickupSub && <span className="route-display__sub">{pickupSub}</span>}
        </div>
      </div>
      <div className="route-display__connector">
        <div className="route-display__line" />
      </div>
      <div className="route-display__point">
        <div className="route-display__dot route-display__dot--drop" />
        <div className="route-display__text">
          <span className="route-display__label">DESTINATION</span>
          <span className="route-display__location">{dropLocation || 'Destination not specified'}</span>
          {dropSub && <span className="route-display__sub">{dropSub}</span>}
        </div>
      </div>
    </div>
  );
};

/* ─── Metric Item ─── */

export interface MetricItemProps {
  value: string;
  label: string;
}

export const MetricItem: React.FC<MetricItemProps> = ({ value, label }) => {
  return (
    <div className="metric-item">
      <span className="metric-item__value">{value}</span>
      <span className="metric-item__label">{label}</span>
    </div>
  );
};
