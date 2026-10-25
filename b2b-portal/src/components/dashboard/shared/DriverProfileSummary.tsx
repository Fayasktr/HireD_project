import React, { useState } from 'react';
import { Phone, PhoneOff, Star, User } from 'lucide-react';
import { normalizePhoneNumber } from '../../../utils/phoneUtils';

export interface DriverProfileData {
  id?: string;
  name: string;
  phone?: string | null;
  avatarUrl?: string | null;
  rating?: number | null;
  completedTrips?: number | null;
  role?: string | null;
}

export interface DriverProfileSummaryProps {
  driver?: DriverProfileData | null;
  onCall?: (driverName: string, phone: string) => void;
  className?: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * DriverProfileSummary — Clean, accessible, privacy-compliant driver identity and click-to-call panel.
 * Follows SRP: Exclusively presents driver identity, rating, and call initiation.
 */
export const DriverProfileSummary: React.FC<DriverProfileSummaryProps> = ({
  driver,
  onCall,
  className = '',
}) => {
  const [imageError, setImageError] = useState(false);

  // Unassigned Driver State
  if (!driver || !driver.name) {
    return (
      <div
        className={`driver-details-panel driver-details-panel--unassigned ${className}`}
        aria-label="Driver details unassigned"
      >
        <div className="driver-details-panel__header">
          <span className="driver-details-panel__eyebrow">DRIVER DETAILS</span>
        </div>
        <div className="driver-details-panel__content">
          <div className="driver-profile-info">
            <div
              className="driver-avatar-circle driver-avatar-circle--unassigned"
              aria-hidden="true"
            >
              <User size={18} className="text-slate-400" />
            </div>
            <div className="driver-profile-text">
              <span className="driver-profile-name driver-profile-name--unassigned">
                Chauffeur unassigned
              </span>
              <span className="driver-profile-role">Assignment in progress</span>
            </div>
          </div>
          <button
            type="button"
            disabled
            className="btn-call-driver btn-call-driver--disabled"
            aria-label="Call Driver unavailable - driver not yet assigned"
            title="Chauffeur has not been assigned yet"
          >
            <PhoneOff size={13} aria-hidden="true" />
            <span>Call Driver</span>
          </button>
        </div>
      </div>
    );
  }

  const normalizedPhone = normalizePhoneNumber(driver.phone);
  const isPhoneCallable = Boolean(normalizedPhone);
  const hasRating = typeof driver.rating === 'number' && !isNaN(driver.rating);
  const hasTrips = typeof driver.completedTrips === 'number' && driver.completedTrips > 0;
  const roleText = driver.role?.trim() || 'Assigned Driver';

  return (
    <div
      className={`driver-details-panel ${className}`}
      aria-label={`Driver details for ${driver.name}`}
    >
      <div className="driver-details-panel__header">
        <span className="driver-details-panel__eyebrow">DRIVER DETAILS</span>
      </div>

      <div className="driver-details-panel__content">
        <div className="driver-profile-info">
          {/* Circular Avatar with Fallback */}
          <div className="driver-avatar-circle">
            {driver.avatarUrl && !imageError ? (
              <img
                src={driver.avatarUrl}
                alt={driver.name}
                className="driver-avatar-img"
                onError={() => setImageError(true)}
                loading="lazy"
              />
            ) : (
              <div
                className="driver-avatar-fallback"
                aria-label={driver.name}
              >
                {getInitials(driver.name)}
              </div>
            )}
          </div>

          {/* Identity & Rating */}
          <div className="driver-profile-text">
            <div className="driver-profile-header-row">
              <span className="driver-profile-name">{driver.name}</span>
            </div>

            <div className="driver-profile-meta-row">
              {hasRating ? (
                <div
                  className="driver-rating-badge"
                  aria-label={`Rating ${driver.rating?.toFixed(1)} out of 5${
                    hasTrips ? `, ${driver.completedTrips?.toLocaleString()} completed trips` : ''
                  }`}
                >
                  <Star size={11} className="driver-rating-badge__star" aria-hidden="true" />
                  <span className="driver-rating-badge__score">
                    {driver.rating?.toFixed(1)}
                  </span>
                  {hasTrips && (
                    <span className="driver-rating-badge__trips">
                      · {driver.completedTrips?.toLocaleString()} trips
                    </span>
                  )}
                </div>
              ) : (
                <span className="driver-rating-badge--unavailable">
                  Rating unavailable
                </span>
              )}
              <span className="driver-profile-bullet" aria-hidden="true">·</span>
              <span className="driver-profile-role">{roleText}</span>
            </div>
          </div>
        </div>

        {/* Action: Call Driver (semantic tel: link when valid, disabled button otherwise) */}
        <div className="driver-contact-action">
          {isPhoneCallable ? (
            <a
              href={`tel:${normalizedPhone}`}
              className="btn-call-driver"
              aria-label={`Call ${driver.name}`}
              onClick={(e) => {
                e.stopPropagation();
                if (onCall) {
                  onCall(driver.name, driver.phone || '');
                }
              }}
            >
              <Phone size={13} aria-hidden="true" />
              <span>Call Driver</span>
            </a>
          ) : (
            <button
              type="button"
              disabled
              className="btn-call-driver btn-call-driver--disabled"
              aria-label={`Call Driver unavailable for ${driver.name} - phone number missing`}
              title="Driver phone number not provided"
            >
              <PhoneOff size={13} aria-hidden="true" />
              <span>Call Driver</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export default DriverProfileSummary;
