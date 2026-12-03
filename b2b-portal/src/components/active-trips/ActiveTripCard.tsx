import React, { useState } from 'react';
import {
  Car,
  Building2,
  Flag,
  Check,
  MapPin,
  ArrowRight,
  Phone,
  KeyRound,
  Copy,
  Loader2,
} from 'lucide-react';
import type { ActiveTripItem } from './activeTripsTypes';
import { formatINR } from './activeTripsData';
import { useOrderDeliveryOtp } from '../../hooks/useTripRequests';
import { getClosureOtpLabel } from '../../services/tripRequestService';
import { toast } from '../../store/useToastStore';

interface ActiveTripCardProps {
  trip: ActiveTripItem;
  isSelected?: boolean;
  onSelect?: () => void;
  onCallDriver?: (trip: ActiveTripItem) => void;
}

export const ActiveTripCard: React.FC<ActiveTripCardProps> = ({
  trip,
  isSelected = false,
  onSelect,
  onCallDriver,
}) => {
  const [otpRequested, setOtpRequested] = useState(false);
  const [copied, setCopied] = useState(false);

  const otpDisabled = trip.otpRequired === false;
  const {
    data: otpData,
    isLoading: isOtpLoading,
    isError: isOtpError,
    refetch: refetchOtp,
  } = useOrderDeliveryOtp(trip.id, otpRequested && !otpDisabled);

  const handleViewOtpClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!otpRequested) {
      setOtpRequested(true);
    } else if (isOtpError) {
      void refetchOtp();
    }
  };

  const handleCopyOtp = async (e: React.MouseEvent, code: string) => {
    e.stopPropagation();
    try {
      await navigator.clipboard?.writeText(code);
      setCopied(true);
      toast.success('Closure OTP copied');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Unable to copy OTP');
    }
  };

  return (
    <div
      onClick={onSelect}
      className={`active-trip-card ${isSelected ? 'selected' : ''}`}
    >
      {/* Top Header Row */}
      <div className="trip-card-top-row">
        <div className="trip-card-tags">
          <span className="trip-id-pill">{trip.tripCode}</span>

          {/* Additional Notes styled with character truncation */}
          {trip.notes ? (
            <div
              className="trip-type-pill trip-notes-pill"
              title={trip.notes}
            >
              <span className="trip-notes-text">{trip.notes}</span>
            </div>
          ) : null}

          {/* Accepted Trip Amount */}
          {trip.tripAmount != null && (
            <span className="trip-amount-pill">
              Accepted: {formatINR(trip.tripAmount)}
            </span>
          )}
        </div>

        {/* ETA & Distance */}
        <div className="trip-card-eta">
          <div className="trip-eta-main">{trip.etaDisplay}</div>
          <div className="trip-eta-sub">{trip.distanceDisplay || trip.distanceLeftDisplay}</div>
        </div>
      </div>

      {/* Horizontal Stepper Progress */}
      <div className="trip-card-stepper">
        {trip.timeline.map((step, idx) => {
          const isCompleted = step.status === 'completed';
          const isCurrent = step.status === 'current';

          // Determine line connector class
          let connectorClass = 'dashed-gray';
          if (isCompleted && trip.timeline[idx + 1]?.status !== 'upcoming') {
            connectorClass = 'solid-blue';
          } else if (isCompleted) {
            connectorClass = 'solid-green';
          }

          return (
            <React.Fragment key={step.id}>
              {/* Stepper Node */}
              <div className="stepper-node">
                <div
                  className={`stepper-circle ${
                    isCompleted
                      ? 'completed'
                      : isCurrent
                      ? 'current'
                      : 'upcoming'
                  }`}
                >
                  {isCompleted ? (
                    <Check size={14} strokeWidth={3} />
                  ) : isCurrent ? (
                    <Car size={14} />
                  ) : step.iconType === 'flag' ? (
                    <Flag size={13} />
                  ) : (
                    <Building2 size={13} />
                  )}
                </div>

                <div className="stepper-text">
                  <div
                    className={`stepper-time ${
                      isCurrent ? 'current-time' : ''
                    }`}
                  >
                    {step.time}
                  </div>
                  {step.label ? (
                    <div
                      className={`stepper-label ${
                        isCurrent ? 'current-label' : ''
                      }`}
                    >
                      {step.label}
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Connecting line */}
              {idx < trip.timeline.length - 1 && (
                <div className={`stepper-line-connector ${connectorClass}`} />
              )}
            </React.Fragment>
          );
        })}
      </div>

      {/* Vehicle Info */}
      <div className="trip-card-vehicle-row">
        <Car size={16} color="#64748B" />
        <span className="vehicle-model">{trip.vehicle.model}</span>
        <span className="vehicle-plate">{trip.vehicle.licensePlate}</span>
        <span className="vehicle-badge">{trip.vehicle.category}</span>
      </div>

      {/* Route Pickup & Destination */}
      <div className="trip-card-route-row">
        <div className="route-location-block">
          <div className="route-pin-icon pickup">
            <MapPin size={13} />
          </div>
          <div>
            <div className="route-location-type">Pickup Location</div>
            <div className="route-location-title">{trip.pickup.title}</div>
            <div className="route-location-sub">{trip.pickup.subtitle}</div>
          </div>
        </div>

        <div className="route-arrow">
          <ArrowRight size={18} />
        </div>

        <div className="route-location-block">
          <div className="route-pin-icon destination">
            <MapPin size={13} />
          </div>
          <div>
            <div className="route-location-type">Destination</div>
            <div className="route-location-title">{trip.destination.title}</div>
            <div className="route-location-sub">{trip.destination.subtitle}</div>
          </div>
        </div>
      </div>

      {/* Driver Info & Action Buttons */}
      <div className="trip-card-driver-row">
        <div className="driver-profile">
          <img
            src={trip.driver.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80'}
            alt={trip.driver.name}
            className="driver-avatar-img"
          />
          <div>
            <div className="driver-name-row">
              <span className="driver-name">{trip.driver.name}</span>
            </div>
            <div className="driver-phone-container">
              {trip.driver.phone ? (
                <a
                  href={`tel:${trip.driver.phone}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onCallDriver?.(trip);
                  }}
                  className="driver-phone-link"
                  title={`Call ${trip.driver.name} (${trip.driver.phone})`}
                >
                  <Phone size={11} className="driver-phone-icon" />
                  <span>{trip.driver.phone}</span>
                </a>
              ) : (
                <span className="text-xs text-slate-400">No contact number</span>
              )}
            </div>
          </div>
        </div>

        <div className="driver-actions flex items-center gap-2 flex-wrap">
          {!otpDisabled && (
            otpData?.otpRequired === false ? null : otpData?.deliveryOtp ? (
              <button
                type="button"
                onClick={(e) => void handleCopyOtp(e, otpData.deliveryOtp!)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#F3E8FA] border border-[#D8B4FE] text-[#6F2794] hover:bg-[#EBD6F7] text-xs font-semibold transition-colors cursor-pointer"
                title={
                  otpData.expiresAt
                    ? `Copy ${getClosureOtpLabel(otpData.category, otpData.otpChannel)} (Valid until ${new Date(otpData.expiresAt).toLocaleString()})`
                    : `Copy ${getClosureOtpLabel(otpData.category, otpData.otpChannel)}`
                }
              >
                <KeyRound size={12} />
                <span>{getClosureOtpLabel(otpData.category, otpData.otpChannel)}:</span>
                <span className="font-mono font-bold tracking-wider">{otpData.deliveryOtp}</span>
                {copied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
              </button>
            ) : otpData ? (
              <span className="text-xs text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1.5 rounded-lg">
                {otpData.reason || otpData.instructions || 'OTP is not available yet.'}
              </span>
            ) : (
              <button
                type="button"
                onClick={handleViewOtpClick}
                disabled={isOtpLoading}
                className="btn-driver-action"
              >
                {isOtpLoading ? (
                  <Loader2 size={13} className="animate-spin text-[#6F2794]" />
                ) : (
                  <KeyRound size={13} className="text-[#6F2794]" />
                )}
                <span>
                  {isOtpLoading
                    ? 'Loading OTP...'
                    : isOtpError
                      ? 'Retry Closure OTP'
                      : 'View Closure OTP'}
                </span>
              </button>
            )
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onCallDriver?.(trip);
            }}
            className="btn-driver-action"
          >
            <Phone size={13} color="#475569" />
            <span>Call Driver</span>
          </button>
        </div>
      </div>
    </div>
  );
};
