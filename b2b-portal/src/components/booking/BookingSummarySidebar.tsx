import React from 'react';
import {
  Send,
  Zap,
  Shield,
  Clock,
  Loader2,
  Navigation,
} from 'lucide-react';
import type {
  VehicleCategory,
  TransmissionType,
  FuelType,
} from './bookingTypes';
import { VEHICLE_CATEGORIES } from './bookingTypes';
import type { CompanyVehicle } from '../dashboard/fleetTypes';

export interface BookingSummarySidebarProps {
  vehicleName?: string;
  vehicleCategory?: VehicleCategory;
  transmission?: TransmissionType;
  fuelType?: FuelType;
  selectedVehicle?: CompanyVehicle | null;
  tripNotes?: string;
  reportingDate: string;
  reportingTime: string;
  pickupLocation: string;
  pickupCoords?: { lat: number; lng: number };
  destinationLocation: string;
  destinationCoords?: { lat: number; lng: number };
  isSubmitting?: boolean;
  onSubmit: () => void;
  onSaveDraft?: () => void;
  submitButtonText?: string;

  // Backward compatibility
  selectedVehicleTier?: VehicleCategory;
}

export const BookingSummarySidebar: React.FC<BookingSummarySidebarProps> = ({
  vehicleCategory,
  vehicleName,
  selectedVehicleTier,
  selectedVehicle,
  transmission = 'automatic',
  fuelType = 'non-electric',
  tripNotes,
  reportingDate,
  reportingTime,
  pickupLocation,
  pickupCoords,
  destinationLocation,
  destinationCoords,
  isSubmitting,
  onSubmit,
  onSaveDraft,
  submitButtonText = 'Submit Driver Request',
}) => {
  const activeCategory = vehicleCategory || selectedVehicleTier || 'suv';
  const categoryData = VEHICLE_CATEGORIES.find((c) => c.id === activeCategory);

  // Dynamic Distance & ETA based on coordinates
  const distanceKm = React.useMemo(() => {
    if (!pickupCoords || !destinationCoords) return 25.4;
    const R = 6371;
    const dLat = ((destinationCoords.lat - pickupCoords.lat) * Math.PI) / 180;
    const dLon = ((destinationCoords.lng - pickupCoords.lng) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((pickupCoords.lat * Math.PI) / 180) *
        Math.cos((destinationCoords.lat * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    // Road factor 1.25
    return Math.max(1, Math.round(R * c * 1.25 * 10) / 10);
  }, [pickupCoords, destinationCoords]);

  const etaMinutes = React.useMemo(() => {
    return Math.max(10, Math.round(distanceKm * 2.1 + 6));
  }, [distanceKm]);

  const formattedEta = React.useMemo(() => {
    if (etaMinutes < 60) {
      return `${etaMinutes} mins`;
    }
    const hours = Math.floor(etaMinutes / 60);
    const remainingMins = etaMinutes % 60;
    if (remainingMins === 0) {
      return `${hours} hr${hours > 1 ? 's' : ''}`;
    }
    return `${hours} hr ${remainingMins} min${remainingMins > 1 ? 's' : ''}`;
  }, [etaMinutes]);

  return (
    <aside className="booking-summary-column" aria-label="Booking Summary">
      {/* 1. Main Booking Summary Card */}
      <div className="summary-card">
        {/* Header */}
        <div className="summary-card-header">
          <h2 className="summary-title">Order Summary</h2>
        </div>

        {/* Route Timeline Track */}
        <div className="summary-route-timeline">
          {/* Pickup Step */}
          <div className="timeline-step">
            <div className="w-2.5 h-2.5 rounded-full bg-blue-600 mt-1 shrink-0 ring-4 ring-blue-100" />
            <div className="timeline-step-content">
              <div className="timeline-step-label">
                <span>Pickup • {reportingTime || 'Time not set'}</span>
                <span className="font-semibold text-slate-700">
                  {reportingDate ? new Date(reportingDate).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Date not set'}
                </span>
              </div>
              <div className="timeline-step-location" title={pickupLocation}>
                {pickupLocation || 'Select pickup location'}
              </div>
            </div>
          </div>

          {/* Connector Line with Distance / ETA */}
          <div className="timeline-connector">
            {pickupLocation && destinationLocation ? (
              <span
                className="timeline-distance-pill"
                title={`Road distance: ~${distanceKm} km • Estimated travel time: ~${formattedEta}`}
              >
                <Navigation size={11} className="text-blue-600 shrink-0" />
                <span>~{distanceKm} km</span>
                <span className="text-slate-300">•</span>
                <Clock size={11} className="text-slate-500 shrink-0" />
                <span>Est. {formattedEta}</span>
              </span>
            ) : (
              <span className="timeline-distance-pill text-slate-400">
                <Clock size={11} className="text-slate-400 shrink-0" />
                <span>Route calculation pending</span>
              </span>
            )}
          </div>

          {/* Destination Step */}
          <div className="timeline-step">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500 mt-1 shrink-0 ring-4 ring-red-100" />
            <div className="timeline-step-content">
              <div className="timeline-step-label">
                <span>Destination</span>
              </div>
              <div className="timeline-step-location" title={destinationLocation}>
                {destinationLocation || 'Select destination location'}
              </div>
            </div>
          </div>
        </div>

        {/* Key-Value Details List */}
        <div className="summary-details-list">
          <div className="summary-detail-row">
            <span className="summary-detail-label">Company Vehicle</span>
            <span
              className="summary-detail-value font-medium"
              title={
                selectedVehicle
                  ? `${selectedVehicle.makeAndModel} (${selectedVehicle.registrationNumber})`
                  : vehicleName || categoryData?.name
              }
            >
              {selectedVehicle ? (
                <span className="inline-flex items-center gap-1.5 flex-wrap justify-end">
                  <span>{selectedVehicle.makeAndModel}</span>
                  <span className="text-[11px] font-mono font-bold bg-slate-100 text-slate-700 px-1 rounded border border-slate-200">
                    {selectedVehicle.registrationNumber}
                  </span>
                </span>
              ) : vehicleName ? (
                <span>{vehicleName}</span>
              ) : (
                <span className="text-slate-400 italic">Select a company vehicle</span>
              )}
            </span>
          </div>

          <div className="summary-detail-row">
            <span className="summary-detail-label">Transmission</span>
            <span className="summary-detail-value font-semibold">
              {selectedVehicle ? (
                selectedVehicle.transmission === 'automatic' ? (
                  '⚡ Automatic (Gearless)'
                ) : (
                  '🕹️ Manual (Geared)'
                )
              ) : transmission ? (
                transmission === 'automatic' ? '⚡ Automatic (Gearless)' : '🕹️ Manual (Geared)'
              ) : (
                <span className="text-slate-400 italic font-normal">Pending vehicle selection</span>
              )}
            </span>
          </div>

          <div className="summary-detail-row">
            <span className="summary-detail-label">Powertrain</span>
            <span className="summary-detail-value font-semibold">
              {selectedVehicle ? (
                selectedVehicle.fuelType === 'electric' ? (
                  '⚡ Electric (EV)'
                ) : (
                  `⛽ ${selectedVehicle.fuelType.toUpperCase()} Engine`
                )
              ) : fuelType ? (
                fuelType === 'electric' ? '⚡ Electric (EV)' : '⛽ Non-Electric (Fuel Engine)'
              ) : (
                <span className="text-slate-400 italic font-normal">Pending vehicle selection</span>
              )}
            </span>
          </div>

          <div className="summary-detail-row">
            <span className="summary-detail-label">Special Notes</span>
            <span
              className="summary-detail-value text-slate-700 max-w-[180px] truncate"
              title={tripNotes || 'None specified'}
            >
              {tripNotes ? (tripNotes.length > 25 ? `${tripNotes.slice(0, 25)}...` : tripNotes) : 'None specified'}
            </span>
          </div>
        </div>

        {/* Submit Booking Request Button */}
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onSubmit}
          className={`btn-submit-booking ${isSubmitting ? 'opacity-80 cursor-not-allowed' : 'cursor-pointer'}`}
        >
          {isSubmitting ? (
            <span className="inline-flex items-center gap-2">
              <Loader2 size={15} className="animate-spin text-white" />
              <span>Submitting Request...</span>
            </span>
          ) : (
            <>
              <Send size={15} />
              <span>{submitButtonText}</span>
            </>
          )}
        </button>

        {/* Save as Draft Link */}
        <button
          type="button"
          disabled={isSubmitting}
          onClick={onSaveDraft}
          className={`btn-draft-template ${isSubmitting ? 'opacity-50 cursor-not-allowed pointer-events-none' : ''}`}
        >
          Save as Draft Template
        </button>

        {/* Trust Badges */}
        <div className="summary-trust-list">
          <div className="summary-trust-item">
            <Zap size={13} className="text-amber-500 shrink-0" />
            <span>Instantly dispatched to HireD Ops desk</span>
          </div>
          <div className="summary-trust-item">
            <Shield size={13} className="text-emerald-500 shrink-0" />
            <span>Live secure OTP generated upon driver arrival</span>
          </div>
          <div className="summary-trust-item">
            <Clock size={13} className="text-sky-500 shrink-0" />
            <span>Free cancellation up to 2 hours before schedule</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
