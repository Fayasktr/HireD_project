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
import { calculateDistanceAndEta } from '../../utils/distanceUtils';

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
  const { distanceKm, formattedEta } = React.useMemo(() => {
    return calculateDistanceAndEta(pickupCoords, destinationCoords);
  }, [pickupCoords, destinationCoords]);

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
            <div className="w-2.5 h-2.5 rounded-full bg-[#6F2794] mt-1 shrink-0 ring-4 ring-[#F3E8FA]" />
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
                <Navigation size={11} className="text-[#6F2794] shrink-0" />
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
