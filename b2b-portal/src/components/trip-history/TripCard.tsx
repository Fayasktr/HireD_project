/**
 * TripCard — SRP: Renders a single trip ledger record.
 * Realigned per requirements: Driver with vehicle used, trip expenses,
 * destination and pickup point with start and end times, duration took,
 * approximate kilometers, trip ID, OTP verification, and total fare with expenses.
 * Passenger details excluded.
 */
import React from 'react';
import {
  Car,
  FileText,
  RotateCcw,
  ShieldCheck,
  CheckCircle2,
  Clock,
  MapPin,
  Receipt,
  Star,
} from 'lucide-react';
import type { HistoryTrip } from './tripHistoryTypes';
import { formatINR } from './tripHistoryData';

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
  // Helper to extract approximate kilometers from routeBadge or fallback
  const getApproxKilometers = (): string => {
    if (trip.routeBadge) {
      const match = trip.routeBadge.match(/([\d.]+\s*km)/i);
      if (match) return `${match[1]} approx`;
    }
    return '25.0 km approx';
  };

  // Helper to format start time
  const getStartTime = (): string => {
    if (trip.origin.time) return `${trip.origin.time} HRS`;
    const match = trip.origin.label.match(/\((\d{1,2}:\d{2})\)/);
    if (match) return `${match[1]} HRS`;
    return '14:22 HRS';
  };

  // Helper to format end time
  const getEndTime = (): string => {
    if (trip.destination.time) return `${trip.destination.time} HRS`;
    const match = trip.destination.label.match(/\((\d{1,2}:\d{2})\)/);
    if (match) return `${match[1]} HRS`;
    return '15:14 HRS';
  };

  // Filter incidental / non-base expenses for this trip
  const incidentalExpenses = (trip.expenses || []).filter(
    (e) =>
      !e.label.toLowerCase().includes('base fare') &&
      !e.label.toLowerCase().includes('base rate') &&
      !e.label.toLowerCase().includes('shift rate') &&
      !e.label.toLowerCase().includes('chauffeur shift')
  );

  const calculatedIncidentalTotal = incidentalExpenses.reduce(
    (acc, curr) => acc + curr.amount,
    0
  );

  // Total expenses for this trip
  const tripExpensesAmount =
    calculatedIncidentalTotal > 0
      ? calculatedIncidentalTotal
      : trip.fareTotal > trip.fareBase
      ? trip.fareTotal - trip.fareBase
      : 0;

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

          {/* OTP Verification Box */}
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

        {/* Center Details Section: Route, Timings, Driver, Vehicle & Expenses */}
        <div className="th-trip-details">
          {/* Route Timeline with Pickup, Destination, Times, Distance & Duration */}
          <div className="th-route-timeline">
            {/* Pickup Point / Origin */}
            <div className="th-route-point">
              <span className="th-route-dot origin" />
              <div className="th-route-text">
                <div className="th-route-header-line">
                  <span className="th-route-label">Pickup Point</span>
                  <span className="th-time-pill start">
                    <Clock size={10} />
                    <span>Start: {getStartTime()}</span>
                  </span>
                </div>
                <span className="th-route-address">{trip.origin.address}</span>
              </div>
            </div>

            {/* Middle Bar: Kilometers approximate & Duration took */}
            <div className="th-route-middle-bar">
              <div className="th-journey-metrics-ribbon">
                <span className="th-metric-pill distance">
                  <MapPin size={11} />
                  <span>{getApproxKilometers()}</span>
                </span>
                <span className="th-metric-divider">•</span>
                <span className="th-metric-pill duration">
                  <Clock size={11} />
                  <span>{trip.duration} took</span>
                </span>
                {trip.routeBadge?.toLowerCase().includes('schedule') && (
                  <>
                    <span className="th-metric-divider">•</span>
                    <span className="th-metric-pill status">On schedule</span>
                  </>
                )}
              </div>
            </div>

            {/* Destination Point */}
            <div className="th-route-point">
              <span className="th-route-dot destination" />
              <div className="th-route-text">
                <div className="th-route-header-line">
                  <span className="th-route-label">Destination</span>
                  <span className="th-time-pill end">
                    <Clock size={10} />
                    <span>End: {getEndTime()}</span>
                  </span>
                </div>
                <span className="th-route-address">{trip.destination.address}</span>
              </div>
            </div>
          </div>

          {/* Footer Meta: Driver, Vehicle & Expenses (No passenger details) */}
          <div className="th-trip-footer-meta">
            {/* Driver & Vehicle Details */}
            <div className="th-driver-vehicle-row">
              <div className="th-driver-info">
                <div className="th-driver-badge-icon">
                  <Car size={13} />
                </div>
                <span className="th-meta-text">
                  <strong className="th-driver-name">{trip.driver.name}</strong>
                  {trip.driver.rating && (
                    <span className="th-driver-rating">
                      <Star size={10} className="fill-amber-400 text-amber-400" />
                      <span>{trip.driver.rating.replace('★', '')}</span>
                    </span>
                  )}
                  <span className="th-meta-sep">•</span>
                  <span className="th-vehicle-details">
                    {trip.vehicle.name}{' '}
                    <span className="th-vehicle-plate">[{trip.vehicle.plate}]</span>
                  </span>
                  {trip.vehicle.category && (
                    <span className="th-vehicle-category-pill">
                      {trip.vehicle.category}
                    </span>
                  )}
                </span>
              </div>

              {trip.driver.dlBadge && (
                <span className="th-dl-badge">
                  <ShieldCheck size={11} />
                  <span>{trip.driver.dlBadge}</span>
                </span>
              )}
            </div>

            {/* Expenses for that trip */}
            <div className="th-expenses-row">
              <div className="th-expenses-label-wrap">
                <Receipt size={12} className="text-slate-500" />
                <span className="th-expenses-title">Trip Expenses:</span>
              </div>

              <div className="th-expenses-items">
                {incidentalExpenses.length > 0 ? (
                  incidentalExpenses.map((expense, idx) => (
                    <span key={idx} className="th-expense-item-pill">
                      <span className="th-expense-item-name">{expense.label}</span>
                      <span className="th-expense-item-amt">
                        {formatINR(expense.amount)}
                      </span>
                      {expense.hasScan && (
                        <span className="th-scan-verified" title="Receipt scan verified">
                          Verified
                        </span>
                      )}
                    </span>
                  ))
                ) : (
                  <span className="th-expense-zero-pill">
                    No incidental expenses billed (Base rate only)
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Right Financial & Actions Column */}
        <div className="th-trip-finance">
          <div className="th-fare-group">
            <div className="th-fare-label-row">
              <span className="th-fare-label">Total Fare</span>
              {trip.fareExtraBadge && (
                <span className="th-extra-badge">{trip.fareExtraBadge}</span>
              )}
            </div>

            <div className="th-fare-main-row">
              <span className="th-fare-amount">{trip.fareLabel}</span>
            </div>

            {/* Below/near to total fare: expenses breakdown for that trip */}
            <div className="th-fare-expenses-box">
              <div className="th-fare-split-row">
                <span className="th-fare-split-label">Trip Expenses:</span>
                <span className="th-fare-split-val expenses">
                  {tripExpensesAmount > 0
                    ? `+ ${formatINR(tripExpensesAmount)}`
                    : '₹0.00'}
                </span>
              </div>
              <div className="th-fare-split-row">
                <span className="th-fare-split-label">Base Trip Fare:</span>
                <span className="th-fare-split-val">{formatINR(trip.fareBase)}</span>
              </div>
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
