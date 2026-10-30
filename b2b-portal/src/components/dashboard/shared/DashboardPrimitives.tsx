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
 * Formats full address to a clean, minimal character length for scannable cards.
 */
export const formatMinimalAddress = (address: string, maxLen = 38): string => {
  if (!address) return '';
  const cleaned = address.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;

  const parts = cleaned.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length > 1 && parts[0].length >= 10 && parts[0].length <= maxLen) {
    return parts[0];
  }

  const commaIdx = cleaned.lastIndexOf(',', maxLen);
  if (commaIdx >= 14) {
    return `${cleaned.slice(0, commaIdx).trim()}...`;
  }

  return `${cleaned.slice(0, maxLen).trim()}...`;
};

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
          <span className="route-display__location" title={pickupLocation}>
            {formatMinimalAddress(pickupLocation || 'Pickup location not specified')}
          </span>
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
          <span className="route-display__location" title={dropLocation}>
            {formatMinimalAddress(dropLocation || 'Destination not specified')}
          </span>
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
