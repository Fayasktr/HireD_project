import React from 'react';
import {
  Phone,
  Car,
  User,
  Zap,
  AlertTriangle,
  ArrowRight,
  Plane,
} from 'lucide-react';
import type { TransportationRequestItem } from './myRequestsTypes';

export interface RequestCardProps {
  request: TransportationRequestItem;
  onSelect: (request: TransportationRequestItem) => void;
  onTrackInActiveTrips?: (request: TransportationRequestItem) => void;
  onCancelRequest?: (request: TransportationRequestItem) => void;
  onRebookSlot?: (request: TransportationRequestItem) => void;
}

export const RequestCard: React.FC<RequestCardProps> = ({
  request,
  onSelect,
  onTrackInActiveTrips,
  onCancelRequest,
  onRebookSlot,
}) => {
  const {
    refCode,
    tripTypeDisplay,
    timingLabel,
    scheduledDateLabel,
    timingBadge,
    origin,
    destination,
    passenger,
    vehicle,
    status,
    statusDisplay,
    statusColor,
    billingCode,
    metaText,
    assignedDriver,
    matchingNotice,
    rejectionNotice,
  } = request;

  return (
    <article className="request-card">
      {/* 1. Left Meta & Timing Column */}
      <div className="card-meta-col">
        <div className="card-ref-row">
          <span className="card-ref-code">{refCode}</span>
          <span className="card-triptype-tag">{tripTypeDisplay}</span>
        </div>

        <div className="card-timing-block">
          <span className="card-timing-label">{timingLabel}</span>
          <span className="card-timing-val">{scheduledDateLabel}</span>
        </div>

        {timingBadge && (
          <div>
            <div className={`timing-pill-badge ${timingBadge.type}`}>
              {timingBadge.text}
            </div>
            {timingBadge.subtext && (
              <p className="timing-subtext">{timingBadge.subtext}</p>
            )}
          </div>
        )}
      </div>

      {/* 2. Middle Journey & Passenger Details Column */}
      <div className="card-journey-col">
        {/* Origin Step */}
        <div className="route-step-row">
          <div className="route-dot-connector">
            <span className="route-dot blue" />
            <span className="route-connector-line" />
          </div>
          <div className="route-text-block">
            <span className="route-point-label">
              {origin.label}
              {origin.time && <span className="text-slate-400 font-normal">({origin.time})</span>}
            </span>
            <span className="route-address">{origin.address}</span>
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
            <span className="route-address">{destination.address}</span>
          </div>
        </div>

        {/* Passenger & Vehicle Snapshot Row */}
        <div className="card-passenger-vehicle-bar">
          <div className="passenger-snippet">
            <User size={13} className="text-slate-400" />
            <span className="font-semibold text-slate-800">{passenger.name}</span>
            {passenger.designation && (
              <span className="text-slate-400 text-xs">({passenger.designation})</span>
            )}
            {passenger.phone && (
              <span className="text-slate-500 text-xs ml-1 flex items-center gap-1">
                <Phone size={10} />
                <span>{passenger.phone}</span>
              </span>
            )}
            {passenger.badge && <span className="badge-vip">{passenger.badge}</span>}
          </div>

          <div className="vehicle-snippet ml-auto sm:ml-0">
            <Car size={13} className="text-slate-400" />
            <span className="font-medium text-slate-700">
              {vehicle.name} {vehicle.tier && `(${vehicle.tier})`}
            </span>
          </div>
        </div>
      </div>

      {/* 3. Right Status, Allocation & Actions Column */}
      <div className="card-status-col">
        {/* Status header row */}
        <div className="card-status-header">
          <span className={`status-badge-pill ${statusColor}`}>
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                statusColor === 'blue'
                  ? 'bg-blue-600'
                  : statusColor === 'amber'
                  ? 'bg-amber-500'
                  : statusColor === 'rose'
                  ? 'bg-rose-500'
                  : 'bg-slate-400'
              }`}
            />
            {statusDisplay}
          </span>

          <div className="text-right">
            {billingCode && <p className="card-billing-code">{billingCode}</p>}
            {metaText && <p className="text-[11px] text-slate-400 font-medium">{metaText}</p>}
          </div>
        </div>

        {/* Middle Chauffeur or Status Box */}
        {status === 'DRIVER_ASSIGNED' && assignedDriver ? (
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
                <span>{assignedDriver.name}</span>
                <span className="text-amber-500 text-xs font-bold">★ {assignedDriver.rating}</span>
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
        ) : status === 'PENDING_REVIEW' && matchingNotice ? (
          <div className="card-notice-box amber">
            <div className="card-notice-title">
              <Zap size={13} className="text-amber-600" />
              <span>{matchingNotice.title}</span>
            </div>
            <p className="card-notice-desc">{matchingNotice.desc}</p>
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
          <div className="card-notice-box slate">
            <span className="font-semibold text-slate-700">Central Operations Review</span>
            <p className="card-notice-desc text-slate-500">
              Trip request is being monitored by our active corporate dispatch team.
            </p>
          </div>
        )}

        {/* Action Buttons Row */}
        <div className="card-actions-row">
          {status === 'DRIVER_ASSIGNED' ? (
            <>
              <button
                type="button"
                className="btn-card-primary flex items-center justify-center gap-1.5"
                onClick={() => onTrackInActiveTrips?.(request)}
              >
                <span>Track in Active Trips</span>
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                className="btn-card-outline"
                onClick={() => onSelect(request)}
              >
                View Details
              </button>
            </>
          ) : status === 'PENDING_REVIEW' ? (
            <>
              <button
                type="button"
                className="btn-card-outline"
                onClick={() => onSelect(request)}
              >
                View Details
              </button>
              <button
                type="button"
                className="btn-card-danger-ghost"
                onClick={() => onCancelRequest?.(request)}
              >
                Cancel Request
              </button>
            </>
          ) : status === 'REJECTED' ? (
            <>
              <button
                type="button"
                className="btn-card-primary"
                onClick={() => onRebookSlot?.(request)}
              >
                Rebook with New Slot
              </button>
              <button
                type="button"
                className="btn-card-outline"
                onClick={() => onSelect(request)}
              >
                Ops Notes
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn-card-outline w-full"
              onClick={() => onSelect(request)}
            >
              View Details
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
