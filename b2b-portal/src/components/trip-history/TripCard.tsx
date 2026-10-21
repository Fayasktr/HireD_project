/**
 * TripCard — SRP: Renders a single trip ledger record.
 */
import React from 'react';
import { User, Car, FileText, RotateCcw, ShieldCheck, CheckCircle2 } from 'lucide-react';
import type { HistoryTrip } from './tripHistoryTypes';

interface Props {
  trip: HistoryTrip;
  isSelected: boolean;
  onSelect: (trip: HistoryTrip) => void;
  onRepeatTrip: (trip: HistoryTrip) => void;
}

export const TripCard: React.FC<Props> = ({
  trip,
  isSelected,
  onSelect,
  onRepeatTrip,
}) => {
  return (
    <div
      className={`th-trip-card ${isSelected ? 'selected' : ''}`}
      onClick={() => onSelect(trip)}
    >
      <div className="th-trip-card-inner">
        {/* Left Status & OTP Strip */}
        <div className="th-trip-tag">
          <div className="th-trip-tag-header">
            <span className="th-trip-ref">{trip.refCode}</span>
            <span className="th-trip-status-badge completed">
              <span className="th-status-dot" />
              <span>Completed</span>
            </span>
          </div>

          <div className="th-trip-meta-group">
            <span className="th-trip-date">{trip.dateLabel}</span>
            <h4 className="th-trip-category-name">{trip.categoryDisplay}</h4>
          </div>

          {/* OTP Verification Pill */}
          <div className="th-otp-box">
            <div className="th-otp-row">
              <span className="th-otp-label">Closed via OTP:</span>
              <span className="th-otp-code">[ {trip.otpCode} ]</span>
            </div>
            {trip.otpSubtext && (
              <span className="th-otp-subtext">{trip.otpSubtext}</span>
            )}
          </div>
        </div>

        {/* Center Details Section */}
        <div className="th-trip-details">
          {/* Timeline / Route Details */}
          <div className="th-route-timeline">
            {/* Origin */}
            <div className="th-route-point">
              <span className="th-route-dot origin" />
              <div className="th-route-text">
                <span className="th-route-label">{trip.origin.label}:</span>
                <span className="th-route-address">{trip.origin.address}</span>
              </div>
            </div>

            {/* Middle Badge */}
            {trip.routeBadge && (
              <div className="th-route-middle-bar">
                <span className="th-route-pill">{trip.routeBadge}</span>
              </div>
            )}

            {/* Destination */}
            <div className="th-route-point">
              <span className="th-route-dot destination" />
              <div className="th-route-text">
                <span className="th-route-label">{trip.destination.label}:</span>
                <span className="th-route-address">{trip.destination.address}</span>
              </div>
            </div>
          </div>

          {/* Passenger & Driver Rows */}
          <div className="th-trip-footer-meta">
            <div className="th-meta-row">
              <User size={13} className="text-slate-400 shrink-0" />
              <span className="th-meta-text">
                <strong>{trip.passenger.name}</strong> ({trip.passenger.department})
              </span>
            </div>

            <div className="th-meta-row flex-wrap">
              <Car size={13} className="text-slate-400 shrink-0" />
              <span className="th-meta-text">
                {trip.driver.name} • {trip.vehicle.name} [{trip.vehicle.plate}]
                {trip.driver.rating && ` • ${trip.driver.rating}`}
              </span>
              {trip.driver.dlBadge && (
                <span className="th-dl-badge">
                  <ShieldCheck size={11} />
                  <span>{trip.driver.dlBadge}</span>
                </span>
              )}
              {trip.allocationCode && (
                <span className="th-cost-code-badge">{trip.allocationCode}</span>
              )}
            </div>
          </div>
        </div>

        {/* Right Financial & Actions Column */}
        <div className="th-trip-finance">
          <div className="th-fare-group">
            <div className="th-fare-main-row">
              <span className="th-fare-amount">{trip.fareLabel}</span>
              {trip.fareExtraBadge && (
                <span className="th-extra-badge">{trip.fareExtraBadge}</span>
              )}
            </div>
            {trip.billingNote && (
              <div className="th-billing-note">
                <CheckCircle2 size={12} className="text-emerald-500 shrink-0" />
                <span>{trip.billingNote}</span>
              </div>
            )}
          </div>

          <div className="th-card-actions">
            <button
              type="button"
              className="th-btn-view-report"
              onClick={(e) => {
                e.stopPropagation();
                onSelect(trip);
              }}
            >
              <FileText size={13} />
              <span>View Trip Report / PDF</span>
            </button>

            <button
              type="button"
              className="th-btn-repeat"
              onClick={(e) => {
                e.stopPropagation();
                onRepeatTrip(trip);
              }}
            >
              <RotateCcw size={13} />
              <span>Repeat This Trip</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
