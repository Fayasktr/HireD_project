import React from 'react';
import {
  Car,
  Plane,
  Flag,
  Check,
  MapPin,
  ArrowRight,
  Phone,
  MessageSquare,
  Eye,
  Zap,
  Star,
} from 'lucide-react';
import type { ActiveTripItem } from './activeTripsTypes';

interface ActiveTripCardProps {
  trip: ActiveTripItem;
  isSelected?: boolean;
  onSelect?: () => void;
  onCallDriver?: (trip: ActiveTripItem) => void;
  onMessageDriver?: (trip: ActiveTripItem) => void;
}

export const ActiveTripCard: React.FC<ActiveTripCardProps> = ({
  trip,
  isSelected = false,
  onSelect,
  onCallDriver,
  onMessageDriver,
}) => {
  const isTransit = trip.status === 'IN_TRANSIT';

  return (
    <div
      onClick={onSelect}
      className={`active-trip-card ${isSelected ? 'selected' : ''}`}
    >
      {/* Top Header Row */}
      <div className="trip-card-top-row">
        <div className="trip-card-tags">
          <span className="trip-id-pill">{trip.tripCode}</span>
          <span className="trip-type-pill">{trip.tripName}</span>
          <span
            className={`trip-status-pill ${
              isTransit ? 'in-transit' : 'driver-arriving'
            }`}
          >
            <span
              style={{
                width: 7,
                height: 7,
                borderRadius: '50%',
                backgroundColor: isTransit ? '#10B981' : '#0284C7',
                display: 'inline-block',
              }}
            />
            {trip.statusLabel}
          </span>
        </div>

        {/* ETA & Distance Left */}
        <div className="trip-card-eta">
          <div className="trip-eta-main">{trip.etaDisplay}</div>
          <div className="trip-eta-sub">{trip.distanceLeftDisplay}</div>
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
                  ) : step.iconType === 'plane' ? (
                    <Plane size={13} />
                  ) : step.iconType === 'flag' ? (
                    <Flag size={13} />
                  ) : (
                    <span
                      style={{
                        width: 6,
                        height: 6,
                        borderRadius: '50%',
                        backgroundColor: '#94A3B8',
                      }}
                    />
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
                  <div
                    className={`stepper-label ${
                      isCurrent ? 'current-label' : ''
                    }`}
                  >
                    {step.label}
                  </div>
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

      {/* Live Telemetry Strip */}
      <div className="trip-card-telemetry-strip">
        <div className="telemetry-left">
          <Zap size={14} color="#2563EB" style={{ flexShrink: 0 }} />
          <span>{trip.telemetry.statusText}</span>
        </div>
        <div className="telemetry-badge">Telemetry OK</div>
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
              <span className="driver-rating">
                <Star size={12} fill="#F59E0B" color="#F59E0B" />
                {trip.driver.rating.toFixed(1)}
              </span>
            </div>
            <div className="driver-details">
              {trip.driver.role} &bull; {trip.driver.completedTrips.toLocaleString()} Completed Trips
            </div>
          </div>
        </div>

        <div className="driver-actions">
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

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onMessageDriver?.(trip);
            }}
            className="btn-driver-action"
          >
            <MessageSquare size={13} color="#475569" />
            <span>Message</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSelect?.();
            }}
            className={`btn-live-track ${isSelected ? 'active' : ''}`}
          >
            <Eye size={13} />
            <span>Live Track</span>
          </button>
        </div>
      </div>
    </div>
  );
};
