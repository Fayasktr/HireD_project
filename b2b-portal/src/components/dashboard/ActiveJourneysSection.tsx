import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Car,
  Copy,
  Check,
  CheckCircle2,
  MapPin,
  AlertCircle,
} from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { SectionHeader } from './SectionHeader';
import { MetricItem } from './shared/DashboardPrimitives';
import { DriverProfileSummary, type DriverProfileData } from './shared/DriverProfileSummary';
import { MOCK_ACTIVE_JOURNEYS } from './__fixtures__/dashboardTestData';

export interface ActiveJourneysSectionProps {
  journeys?: ActiveJourneyItem[];
  isLoading?: boolean;
  error?: string | null;
  onOpenLiveTracking?: (tripId: string) => void;
  onCallDriver?: (driverName: string, phone: string) => void;
  onViewDetails?: (journey: ActiveJourneyItem) => void;
  onRetry?: () => void;
}

/**
 * Authoritative TripStatus enum values from backend/prisma/schema.prisma:
 * ASSIGNED, DRIVER_REACHED_PICKUP, ONGOING, DRIVER_REACHED_DESTINATION, ISSUE_IN_BETWEEN_TRIP, CLOSED, etc.
 */
export type BackendTripStatus =
  | 'ASSIGNED'
  | 'DRIVER_REACHED_PICKUP'
  | 'ONGOING'
  | 'DRIVER_REACHED_DESTINATION'
  | 'ISSUE_IN_BETWEEN_TRIP'
  | 'CLOSED'
  | 'REASSIGNED'
  | 'MISSED'
  | 'CANCELLED'
  | 'INTERRUPTED'
  | 'FAILED'
  | string;

export interface ActiveJourneyItem {
  id: string;
  tripCode: string;
  statusText: string;
  vehicleModel: string;
  plateNumber: string;
  pickupLocation: string;
  dropLocation: string;
  destination?: string;
  dropAddress?: string;
  estimatedArrival: string;
  distanceLeft: string;
  currentSpeed: string;
  otpCode: string;
  status?: BackendTripStatus;
  timeline: {
    assignedTime: string;
    arrivedTime: string;
    inTransitTime: string;
    destinationEta: string;
  };
  driver?: DriverProfileData | null;
}

/**
 * Retained for backwards-compatible test imports.
 * Production components must receive live records via props.
 */
export const ACTIVE_JOURNEYS = MOCK_ACTIVE_JOURNEYS;

/* ─── Journey Lifecycle Stepper (extracted for SRP) ─── */
interface JourneyStepperProps {
  timeline: ActiveJourneyItem['timeline'];
}

const JourneyStepper: React.FC<JourneyStepperProps> = ({ timeline }) => (
  <div className="journey-stepper">
    {/* Step 1: Driver Assigned */}
    <div className="journey-stepper__step journey-stepper__step--completed">
      <div className="journey-stepper__dot">
        <CheckCircle2 size={14} className="text-emerald-500" />
      </div>
      <div className="journey-stepper__info">
        <span className="journey-stepper__label">Driver Assigned</span>
        <span className="journey-stepper__time">{timeline.assignedTime}</span>
      </div>
    </div>

    <div className="journey-stepper__line journey-stepper__line--completed" />

    {/* Step 2: Arrived at Pickup */}
    <div className="journey-stepper__step journey-stepper__step--completed">
      <div className="journey-stepper__dot">
        <CheckCircle2 size={14} className="text-emerald-500" />
      </div>
      <div className="journey-stepper__info">
        <span className="journey-stepper__label">Arrived at Pickup</span>
        <span className="journey-stepper__time">{timeline.arrivedTime}</span>
      </div>
    </div>

    <div className="journey-stepper__line journey-stepper__line--active" />

    {/* Step 3: In Transit */}
    <div className="journey-stepper__step journey-stepper__step--active">
      <div className="journey-stepper__dot journey-stepper__dot--active">
        <Car size={13} className="text-white" />
      </div>
      <div className="journey-stepper__info">
        <span className="journey-stepper__label journey-stepper__label--active">In Transit</span>
      </div>
    </div>

    <div className="journey-stepper__line journey-stepper__line--upcoming" />

    {/* Step 4: Destination */}
    <div className="journey-stepper__step journey-stepper__step--upcoming">
      <div className="journey-stepper__dot journey-stepper__dot--upcoming">
        <span className="w-2 h-2 rounded-full bg-slate-300" />
      </div>
      <div className="journey-stepper__info">
        <span className="journey-stepper__label">Destination</span>
        <span className="journey-stepper__time">{timeline.destinationEta}</span>
      </div>
    </div>
  </div>
);

/* ─── OTP Verification Box (extracted for SRP) ─── */
interface OtpVerificationProps {
  otpCode: string;
  copiedOtp: string | null;
  onCopy: (code: string) => void;
}

const OtpVerification: React.FC<OtpVerificationProps> = ({ otpCode, copiedOtp, onCopy }) => (
  <div className="otp-box">
    <div className="otp-box__header">
      <span className="otp-box__title">Destination Verification</span>
      <p className="otp-box__subtitle">Share this code with the driver at drop-off.</p>
    </div>

    <div className="otp-box__content">
      <div className="otp-box__digits">
        {otpCode.split('').map((digit, idx) => (
          <span key={idx} className="otp-box__digit">
            {digit}
          </span>
        ))}
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onCopy(otpCode);
        }}
        className="btn-copy-otp"
        title="Copy OTP"
        aria-label={`Copy OTP ${otpCode}`}
      >
        {copiedOtp === otpCode ? (
          <>
            <Check size={12} className="text-emerald-600" />
            <span>Copied</span>
          </>
        ) : (
          <>
            <Copy size={12} />
            <span>Copy OTP</span>
          </>
        )}
      </button>
    </div>
  </div>
);

/* ─── Main Section ─── */
export const ActiveJourneysSection: React.FC<ActiveJourneysSectionProps> = ({
  journeys = [],
  isLoading = false,
  error = null,
  onOpenLiveTracking,
  onCallDriver,
  onViewDetails,
  onRetry,
}) => {
  const navigate = useNavigate();
  const [copiedOtp, setCopiedOtp] = useState<string | null>(null);

  const handleCopyOtp = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedOtp(code);
    setTimeout(() => setCopiedOtp(null), 2500);
  };

  const handleViewDetails = (journey: ActiveJourneyItem) => {
    if (onViewDetails) {
      onViewDetails(journey);
    } else if (onOpenLiveTracking) {
      onOpenLiveTracking(journey.id);
    } else {
      navigate(ROUTES.ACTIVE_TRIPS);
    }
  };

  return (
    <section
      id="active-journeys-section"
      className="surface-card"
      aria-label="Live Active Journeys Overview"
    >
      <SectionHeader
        icon={<Car size={18} />}
        title="Live Active Journeys"
        actionLabel="View all active trips"
        onAction={() => {
          if (onOpenLiveTracking && journeys.length > 0) {
            onOpenLiveTracking(journeys[0].id);
          } else {
            navigate(ROUTES.ACTIVE_TRIPS);
          }
        }}
      />

      {isLoading ? (
        <div className="journey-cards-container">
          <div className="journey-card pointer-events-none" aria-hidden="true">
            {/* Identity */}
            <div className="journey-card__identity">
              <div className="journey-card__identity-top">
                <div className="dashboard-shimmer h-4 w-28 rounded" />
                <div className="dashboard-shimmer h-5 w-24 rounded-full" />
              </div>
              <div className="journey-card__vehicle-info mt-1.5 flex items-center gap-2">
                <div className="dashboard-shimmer h-3.5 w-24 rounded" />
                <span className="text-slate-300">|</span>
                <div className="dashboard-shimmer h-3.5 w-20 rounded" />
              </div>
            </div>

            {/* Body */}
            <div className="journey-card__body">
              <div className="journey-card__route-stepper">
                <div className="journey-card__route">
                  <div className="flex items-center gap-2">
                    <div className="dashboard-shimmer h-3.5 w-3.5 rounded-full shrink-0" />
                    <div className="dashboard-shimmer h-3.5 w-44 rounded" />
                  </div>
                  <div className="h-4 ml-1.5 border-l-2 border-dashed border-slate-200" />
                  <div className="flex items-center gap-2">
                    <div className="dashboard-shimmer h-3.5 w-3.5 rounded-full shrink-0" />
                    <div className="dashboard-shimmer h-3.5 w-40 rounded" />
                  </div>
                </div>
                <div className="flex items-center justify-between mt-3 px-2">
                  <div className="dashboard-shimmer h-3 w-16 rounded" />
                  <div className="dashboard-shimmer h-3 w-16 rounded" />
                  <div className="dashboard-shimmer h-3 w-16 rounded" />
                  <div className="dashboard-shimmer h-3 w-16 rounded" />
                </div>
              </div>
              <div className="journey-card__metrics">
                <div className="dashboard-shimmer h-12 w-full rounded-lg" />
                <div className="dashboard-shimmer h-12 w-full rounded-lg" />
                <div className="dashboard-shimmer h-12 w-full rounded-lg" />
              </div>
            </div>

            {/* Driver Profile Bar */}
            <div className="driver-profile-bar mt-2 flex items-center justify-between p-3 rounded-xl bg-slate-50">
              <div className="flex items-center gap-2.5">
                <div className="dashboard-shimmer h-9 w-9 rounded-full shrink-0" />
                <div>
                  <div className="dashboard-shimmer h-3.5 w-28 rounded" />
                  <div className="dashboard-shimmer h-3 w-36 rounded mt-1.5" />
                </div>
              </div>
              <div className="dashboard-shimmer h-7 w-20 rounded-lg" />
            </div>

            {/* Footer */}
            <div className="journey-card__footer mt-3 flex items-center justify-between">
              <div className="dashboard-shimmer h-9 w-40 rounded-lg" />
              <div className="dashboard-shimmer h-9 w-24 rounded-lg" />
            </div>
          </div>
        </div>
      ) : error ? (
        <div className="flex h-36 w-full flex-col items-center justify-center gap-2 rounded-xl bg-rose-50/40 p-4 text-center text-rose-700 border border-rose-100">
          <AlertCircle size={22} className="text-rose-500" />
          <p className="text-xs font-semibold">{error}</p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-1 rounded-lg bg-white px-3 py-1 text-xs font-semibold text-rose-700 shadow-xs border border-rose-200 hover:bg-rose-50 cursor-pointer"
            >
              Retry
            </button>
          )}
        </div>
      ) : journeys.length === 0 ? (
        <div className="card-section-empty">
          <div className="card-section-empty__icon-wrapper">
            <Car size={22} />
          </div>
          <h4 className="card-section-empty__title">No Active Journeys in Transit</h4>
          <p className="card-section-empty__desc">
            When a driver begins a scheduled trip, live journey telemetry, transit milestones, and drop-off verification OTP will appear here in real time.
          </p>
          <button
            type="button"
            onClick={() => navigate(ROUTES.BOOK_DRIVER)}
            className="card-section-empty__cta"
          >
            Book a Driver
          </button>
        </div>
      ) : (
        <div className="journey-cards-container">
          {journeys.map((journey) => (
            <article
              key={journey.id}
              className="journey-card cursor-pointer"
              aria-label={`Active Journey ${journey.tripCode}`}
              onClick={() => handleViewDetails(journey)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleViewDetails(journey);
                }
              }}
            >
              {/* Region 1: Trip Identity */}
              <div className="journey-card__identity">
                <div className="journey-card__identity-top">
                  <span className="journey-card__trip-code">{journey.tripCode}</span>
                  <span className="journey-card__status-tag">
                    <span className="status-dot-green animate-pulse" />
                    <span>{journey.statusText}</span>
                  </span>
                </div>
                <div className="journey-card__vehicle-info">
                  <span className="journey-card__vehicle-model">{journey.vehicleModel}</span>
                  <span className="journey-card__divider">|</span>
                  <span className="journey-card__plate">{journey.plateNumber}</span>
                </div>
              </div>

              {/* Region 2: Route + Stepper and Metrics side by side on desktop */}
              <div className="journey-card__body">
                <div className="journey-card__route-stepper">
                  {/* Route */}
                  <div className="journey-card__route">
                    <div className="journey-card__route-point">
                      <MapPin size={14} className="text-[#6F2794] shrink-0" />
                      <div className="journey-card__route-text">
                        <span className="journey-card__route-label">Pickup</span>
                        <span className="journey-card__route-name">{journey.pickupLocation}</span>
                      </div>
                    </div>
                    <div className="journey-card__route-connector" />
                    <div className="journey-card__route-point">
                      <MapPin size={14} className="text-[#9D4EDD] shrink-0" />
                      <div className="journey-card__route-text">
                        <span className="journey-card__route-label">Destination</span>
                        <span className="journey-card__route-name">
                          {journey.dropLocation || journey.destination || (journey as any).dropAddress || ''}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Stepper */}
                  <JourneyStepper timeline={journey.timeline} />
                </div>

                {/* Region 3: Metrics */}
                <div className="journey-card__metrics">
                  <MetricItem value={journey.estimatedArrival} label="Estimated Arrival" />
                  <MetricItem value={journey.distanceLeft} label="Distance Left" />
                  <MetricItem value={journey.currentSpeed} label="Current Speed" />
                </div>
              </div>

              {/* Region 3: Driver Details and Direct Contact */}
              <DriverProfileSummary
                driver={journey.driver}
                onCall={onCallDriver}
              />

              {/* Region 4: OTP Verification & View Details Action */}
              <div className="journey-card__footer">
                <OtpVerification
                  otpCode={journey.otpCode}
                  copiedOtp={copiedOtp}
                  onCopy={handleCopyOtp}
                />
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleViewDetails(journey);
                  }}
                  className="journey-card__action-btn"
                >
                  View Details
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};

export default ActiveJourneysSection;
