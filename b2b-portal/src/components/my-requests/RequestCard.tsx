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
  isAcceptedStatus,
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
  } = request;

  const isAccepted = isAcceptedStatus(status, request.rawApiData?.status);
  const showDetailsAction = canShowDetails(status, request.rawApiData?.status);
  const showEditAction = canEditRequest(request);
  const showCancelAction = canCancelRequest(request);
  const showTrackAction = canTrackTrip(status, request.rawApiData?.status);
  const hasActions = showDetailsAction || showEditAction || showCancelAction || showTrackAction;

  return (
    <article className="request-card">
      {/* 1. Top Header Row: Reference code & tags on left, Scheduled Pickup & Status on right */}
      <header className="card-top-header">
        <div className="card-header-left">
          <div className="card-ref-row">
            <span className="card-ref-code">{refCode}</span>
            <span className="card-triptype-tag">{tripTypeDisplay}</span>
          </div>
          {metaText && (
            <span className="card-submitted-text">{metaText}</span>
          )}
        </div>

        <div className="card-header-right">
          <div className="card-timing-block">
            <span className="card-timing-label">{timingLabel}</span>
            <span className="card-timing-val">{scheduledDateLabel}</span>
          </div>

          <div className="card-status-badge-wrap">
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
          {/* Middle Chauffeur or Vehicle Box */}
          {isAccepted && assignedDriver ? (
            <div className="card-driver-box">
              {assignedDriver.avatarUrl ? (
                <img
                  src={assignedDriver.avatarUrl}
                  alt={assignedDriver.name}
                  className="driver-avatar-img"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-slate-200 text-slate-600 font-bold flex items-center justify-center text-xs">
                  {assignedDriver.name.charAt(0)}
                </div>
              )}
              <div className="driver-info-texts">
                <div className="driver-name-rating">
                  <span className="font-semibold text-slate-900">{assignedDriver.name}</span>
                </div>
                <p className="driver-vehicle-line">{assignedDriver.vehicleText}</p>
              </div>
              <button
                type="button"
                className="driver-call-btn"
                title={`Call ${assignedDriver.name}`}
                onClick={() => window.open(`tel:${assignedDriver.phone}`)}
              >
                <Phone size={13} />
              </button>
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
              <div className="driver-info-texts">
                <div className="driver-name-rating">
                  <span className="font-semibold text-slate-900">{vehicle.name}</span>
                </div>
                <p className="driver-vehicle-line">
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
