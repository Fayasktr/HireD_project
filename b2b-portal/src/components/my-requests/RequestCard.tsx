import React from 'react';
import {
  Phone,
  Car,
  AlertTriangle,
  ArrowRight,
  Plane,
  Pencil,
} from 'lucide-react';
import type { TransportationRequestItem } from './myRequestsTypes';
import { STATUS_DOT_CLASS } from './myRequestsData';
import {
  canShowDetails,
  canEditRequest,
  canCancelRequest,
  canTrackTrip,
} from './requestPolicies';

/**
 * Formats full address to a clean, minimal character length for scannable cards.
 * Retains key landmark/neighborhood while truncating overflow with ellipsis.
 */
const formatMinimalAddress = (address: string, maxLen = 38): string => {
  if (!address) return '';
  const cleaned = address.replace(/\s+/g, ' ').trim();
  if (cleaned.length <= maxLen) return cleaned;

  // If address has multiple parts (e.g. "Landmark, Street, City, State")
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

const formatINR = (val?: number | string | null): string => {
  if (val === undefined || val === null) return '—';
  const num = typeof val === 'number' ? val : parseFloat(String(val));
  if (isNaN(num)) return '—';
  return `₹${num.toLocaleString('en-IN')}`;
};

export interface RequestCardProps {
  request: TransportationRequestItem;
  onSelect: (request: TransportationRequestItem) => void;
  onTrackInActiveTrips?: (request: TransportationRequestItem) => void;
  onCancelRequest?: (request: TransportationRequestItem) => void;
  onRebookSlot?: (request: TransportationRequestItem) => void;
  onEditRequest?: (request: TransportationRequestItem) => void;
}

export const RequestCard: React.FC<RequestCardProps> = ({
  request,
  onSelect,
  onTrackInActiveTrips,
  onCancelRequest,
  onRebookSlot: _onRebookSlot,
  onEditRequest,
}) => {
  const {
    refCode,
    tripTypeDisplay,
    timingLabel,
    scheduledDateLabel,
    origin,
    destination,
    vehicle,
    status,
    statusDisplay,
    statusColor,
    billingCode,
    metaText,
    assignedDriver,
    rejectionNotice,
    tripAmount,
    totalExpenses,
    totalAmount,
  } = request;

  const showDetailsAction = canShowDetails(status, request.rawApiData?.status);
  const showEditAction = canEditRequest(request);
  const showCancelAction = canCancelRequest(request);
  const showTrackAction = canTrackTrip(status, request.rawApiData?.status);
  const hasActions = showDetailsAction || showEditAction || showCancelAction || showTrackAction;

  return (
    <article className="request-card">
      {/* 1. Top Header Row: Order number & Scheduled Pickup in single row */}
      <header className="card-top-header">
        <div className="card-top-row">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="card-ref-code">{refCode}</span>
            {tripTypeDisplay && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#F3E8FA] text-[#6F2794] border border-[#E9D5F5]">
                {tripTypeDisplay}
              </span>
            )}
          </div>
          <div className="card-timing-block">
            <span className="card-timing-label">{timingLabel}</span>
            <span className="card-timing-val">{scheduledDateLabel}</span>
          </div>
        </div>

        <div className="card-meta-row">
          {metaText ? (
            <span className="card-submitted-text">{metaText}</span>
          ) : (
            <span />
          )}

          <div className="card-status-badge-wrap">
            {/* Top scanning amount pill */}
            {status === 'COMPLETED' && (totalAmount !== undefined || tripAmount !== undefined) ? (
              <span className="card-amount-pill completed" title="Total Trip Amount">
                Total: {formatINR(totalAmount ?? tripAmount)}
              </span>
            ) : tripAmount !== undefined && (status === 'ACCEPTED' || status === 'DRIVER_ASSIGNED' || status === 'ONGOING') ? (
              <span className="card-amount-pill" title="Accepted Amount">
                {formatINR(tripAmount)}
              </span>
            ) : tripAmount !== undefined ? (
              <span className="card-amount-pill" title="Estimated Fare">
                {formatINR(tripAmount)}
              </span>
            ) : null}

            <span className={`status-badge-pill ${statusColor}`}>
              <span
                className={`w-1.5 h-1.5 rounded-full shrink-0 ${STATUS_DOT_CLASS[statusColor] || 'bg-slate-400'}`}
              />
              {statusDisplay}
            </span>
            {billingCode && !billingCode.toLowerCase().startsWith('company:') && (
              <p className="card-billing-code">{billingCode}</p>
            )}
          </div>
        </div>
      </header>

      <div className="card-divider" />

      {/* 2. Main Body: Journey details on left, Vehicle/Driver & Actions on right */}
      <div className="card-body-content">
        {/* Left Journey & Route Details Column */}
        <div className="card-journey-col">
          {/* Origin Step */}
          <div className="route-step-row">
            <div className="route-dot-connector">
              <span className="route-dot primary" />
              <span className="route-connector-line" />
            </div>
            <div className="route-text-block">
              <span className="route-point-label">
                {origin.label}
                {origin.time && <span className="text-slate-400 font-normal">({origin.time})</span>}
              </span>
              <span className="route-address" title={origin.address}>
                {formatMinimalAddress(origin.address)}
              </span>
              <div className="route-meta-tags">
                {origin.tag && (
                  <span className="text-[11px] text-slate-500 font-medium">{origin.tag}</span>
                )}
                {origin.subBadge && (
                  <span className="tag-flight-sync flex items-center gap-1">
                    <Plane size={10} />
                    <span>{origin.subBadge}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Destination Step */}
          <div className="route-step-row">
            <div className="route-dot-connector">
              <span className="route-dot green" />
            </div>
            <div className="route-text-block">
              <span className="route-point-label">
                {destination.label}
                {destination.time && (
                  <span className="text-slate-400 font-normal">({destination.time})</span>
                )}
              </span>
              <span className="route-address" title={destination.address}>
                {formatMinimalAddress(destination.address)}
              </span>
            </div>
          </div>
        </div>

        {/* Right Allocation & Actions Column */}
        <div className="card-side-col">
          {/* 1. Fare / Amount Breakdown Box */}
          {status === 'COMPLETED' ? (
            <div className="card-fare-badge completed">
              <div className="card-fare-header">
                <span className="card-fare-label">Total Trip Amount</span>
                <span className="card-fare-amount font-mono">
                  {formatINR(totalAmount ?? tripAmount)}
                </span>
              </div>
              {totalExpenses !== undefined && totalExpenses > 0 && (
                <div className="card-fare-breakdown font-mono">
                  <span>Fare: {formatINR(tripAmount)}</span>
                  <span className="card-fare-plus">+</span>
                  <span className="card-fare-exp">Expenses: {formatINR(totalExpenses)}</span>
                </div>
              )}
            </div>
          ) : (status === 'ACCEPTED' || status === 'DRIVER_ASSIGNED' || status === 'ONGOING') && tripAmount !== undefined ? (
            <div className={`card-fare-badge ${status === 'DRIVER_ASSIGNED' ? 'purple' : 'blue'}`}>
              <div className="card-fare-header">
                <span className="card-fare-label">Accepted Amount</span>
                <span className="card-fare-amount font-mono">
                  {formatINR(tripAmount)}
                </span>
              </div>
            </div>
          ) : tripAmount !== undefined ? (
            <div className="card-fare-badge default">
              <div className="card-fare-header">
                <span className="card-fare-label">Estimated Fare</span>
                <span className="card-fare-amount font-mono">{formatINR(tripAmount)}</span>
              </div>
            </div>
          ) : null}

          {/* 2. Middle Chauffeur or Vehicle Box */}
          {assignedDriver ? (
            <div className="card-driver-box">
              {assignedDriver.avatarUrl ? (
                <img
                  src={assignedDriver.avatarUrl}
                  alt={assignedDriver.name}
                  className="driver-avatar-img shrink-0"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#F3E8FA] text-[#6F2794] border border-[#6F2794]/20 font-bold flex items-center justify-center text-xs shrink-0">
                  {assignedDriver.name.charAt(0)}
                </div>
              )}
              <div className="driver-info-texts min-w-0 flex-1">
                <div className="driver-name-rating flex items-center gap-1.5 flex-wrap">
                  <span className="font-semibold text-slate-900 truncate">{assignedDriver.name}</span>
                  <span className="driver-role-tag">Chauffeur</span>
                </div>
                <p className="driver-vehicle-line truncate">
                  {assignedDriver.phone ? (
                    <span className="font-mono text-slate-600 font-medium">{assignedDriver.phone}</span>
                  ) : null}
                  {assignedDriver.phone && (assignedDriver.vehicleText || vehicle.name) ? ' • ' : ''}
                  <span>{assignedDriver.vehicleText || vehicle.name}</span>
                </p>
              </div>
              {assignedDriver.phone && (
                <button
                  type="button"
                  className="driver-call-btn"
                  title={`Call ${assignedDriver.name} (${assignedDriver.phone})`}
                  onClick={() => window.open(`tel:${assignedDriver.phone}`)}
                >
                  <Phone size={13} />
                </button>
              )}
            </div>
          ) : status === 'REJECTED' && rejectionNotice ? (
            <div className="card-notice-box rose">
              <div className="card-notice-title">
                <AlertTriangle size={13} className="text-rose-600" />
                <span>{rejectionNotice.title}</span>
              </div>
              <p className="card-notice-desc">{rejectionNotice.desc}</p>
            </div>
          ) : (
            <div className="card-driver-box card-vehicle-box">
              <div className="w-8 h-8 rounded-full bg-[#F3E8FA] border border-[#6F2794]/20 text-[#6F2794] flex items-center justify-center shrink-0">
                <Car size={15} />
              </div>
              <div className="driver-info-texts min-w-0 flex-1">
                <div className="driver-name-rating">
                  <span className="font-semibold text-slate-900 truncate">{vehicle.name}</span>
                </div>
                <p className="driver-vehicle-line truncate">
                  {vehicle.plateNumber ? (
                    <span className="font-mono text-slate-700 font-medium">{vehicle.plateNumber}</span>
                  ) : (
                    'Fleet Vehicle'
                  )}
                  {vehicle.tier ? ` • ${vehicle.tier}` : ''}
                </p>
              </div>
            </div>
          )}

          {/* Action Buttons Row */}
          {hasActions && (
            <div className="card-actions-row">
              {showTrackAction && (
                <button
                  type="button"
                  className="btn-card-primary flex items-center justify-center gap-1.5"
                  onClick={() => onTrackInActiveTrips?.(request)}
                >
                  <span>Track Trip</span>
                  <ArrowRight size={13} />
                </button>
              )}

              {showDetailsAction && (
                <button
                  type="button"
                  className="btn-card-outline"
                  onClick={() => onSelect(request)}
                >
                  Show Details
                </button>
              )}

              {showEditAction && (
                <button
                  type="button"
                  className="btn-card-edit"
                  onClick={() => onEditRequest?.(request)}
                  title="Edit request details"
                >
                  <Pencil size={12} />
                  <span>Edit</span>
                </button>
              )}

              {showCancelAction && (
                <button
                  type="button"
                  className="btn-card-danger-ghost"
                  onClick={() => onCancelRequest?.(request)}
                >
                  Cancel
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
