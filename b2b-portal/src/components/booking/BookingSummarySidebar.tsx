import React from 'react';
import {
  Send,
  Zap,
  Shield,
  Clock,
  Loader2,
  Navigation,
  AlertTriangle,
  IndianRupee,
  CreditCard,
} from 'lucide-react';
import { useTripFareEstimate, useCompanyCreditStatus } from '../../hooks/useRateCard';
import {
  TRIP_CATEGORY_META,
  sanitizeChecklistItems,
  type TripCategoryConfig,
} from '@/constants/tripCategories';
import type {
  VehicleCategory,
  TransmissionType,
  FuelType,
} from './bookingTypes';
import { VEHICLE_CATEGORIES } from './bookingTypes';
import type { CompanyVehicle } from '@/components/dashboard/fleetTypes';
import { calculateDistanceAndEta, formatEtaMinutes } from '@/utils/distanceUtils';

export interface BookingSummarySidebarProps {
  categoryConfig?: TripCategoryConfig;
  secondaryVehicle?: CompanyVehicle | null;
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
  categoryConfig,
  secondaryVehicle,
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
  const tripCategoryInfo = categoryConfig ? TRIP_CATEGORY_META[categoryConfig.category] : null;
  const cleanChecklistCount = categoryConfig
    ? sanitizeChecklistItems(categoryConfig.customChecklistItems).length
    : 0;

  // Fetch server-side road distance, ETA & fare estimate; fall back to Haversine while loading/offline
  const hasLocations = Boolean(pickupLocation && destinationLocation);
  const { data: fareEstimate, isLoading: isEstimatingFare } = useTripFareEstimate(
    hasLocations ? pickupCoords : undefined,
    hasLocations ? destinationCoords : undefined
  );
  const { data: creditStatus } = useCompanyCreditStatus();
  const hasConfiguredCreditLimit = Boolean(creditStatus && creditStatus.creditLimit > 0);
  const isAlreadyCreditExceeded = Boolean(
    hasConfiguredCreditLimit &&
      creditStatus &&
      (creditStatus.isCreditExceeded || creditStatus.availableCredit <= 0)
  );
  const wouldExceedOnRoute = Boolean(fareEstimate?.creditCheck?.wouldExceedCredit);

  const fallbackTransit = React.useMemo(() => {
    return calculateDistanceAndEta(pickupCoords, destinationCoords);
  }, [pickupCoords, destinationCoords]);

  const distanceKm =
    typeof fareEstimate?.distanceKm === 'number' && fareEstimate.distanceKm > 0
      ? fareEstimate.distanceKm
      : fallbackTransit.distanceKm;

  const hasRoute = Boolean(pickupLocation && destinationLocation && distanceKm > 0);

  const formattedEta =
    typeof fareEstimate?.etaMinutes === 'number' && fareEstimate.etaMinutes > 0
      ? formatEtaMinutes(fareEstimate.etaMinutes)
      : fallbackTransit.formattedEta;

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
          {tripCategoryInfo && (
            <div className="summary-detail-row">
              <span className="summary-detail-label">Trip Category</span>
              <span className="summary-detail-value font-semibold text-[#6F2794]">
                {tripCategoryInfo.label}
              </span>
            </div>
          )}

          {categoryConfig?.category === 'VEHICLE_CHANGE' && (
            <div className="summary-detail-row">
              <span className="summary-detail-label">Second Vehicle</span>
              <span className="summary-detail-value font-medium">
                {secondaryVehicle
                  ? `${secondaryVehicle.makeAndModel} (${secondaryVehicle.registrationNumber})`
                  : categoryConfig.secondaryVehicleLabel || (
                      <span className="text-slate-400 italic">Not selected</span>
                    )}
              </span>
            </div>
          )}

          {categoryConfig?.category === 'OTHER_WORKS' && (
            <>
              <div className="summary-detail-row">
                <span className="summary-detail-label">Work Type</span>
                <span className="summary-detail-value font-medium max-w-[180px] truncate">
                  {categoryConfig.workType.trim() || (
                    <span className="text-slate-400 italic">Required</span>
                  )}
                </span>
              </div>
              {cleanChecklistCount > 0 && (
                <div className="summary-detail-row">
                  <span className="summary-detail-label">Checklist Items</span>
                  <span className="summary-detail-value font-semibold">
                    {cleanChecklistCount} item{cleanChecklistCount === 1 ? '' : 's'}
                  </span>
                </div>
              )}
            </>
          )}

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

          {hasRoute && (
            <div className="summary-detail-row items-start">
              <span className="summary-detail-label flex items-center gap-1">
                <IndianRupee size={12} className="text-[#6F2794]" />
                <span>Estimated Fare</span>
              </span>
              <div className="text-right">
                {isEstimatingFare ? (
                  <span className="text-xs text-slate-400 inline-flex items-center gap-1">
                    <Loader2 size={11} className="animate-spin" />
                    Calculating...
                  </span>
                ) : fareEstimate && typeof fareEstimate.estimatedFare === 'number' ? (
                  <div className="space-y-0.5">
                    <div className="text-sm font-bold text-[#6F2794]">
                      ₹{fareEstimate.estimatedFare.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                    </div>
                    {fareEstimate.breakdown && (
                      <div className="text-[11px] text-slate-500">
                        Base ₹{fareEstimate.breakdown.baseFare.toLocaleString('en-IN')}
                        {fareEstimate.breakdown.billableKm > 0 && fareEstimate.breakdown.ratePerKm > 0
                          ? ` + ${fareEstimate.breakdown.billableKm} km × ₹${fareEstimate.breakdown.ratePerKm}`
                          : ''}
                      </div>
                    )}
                    {fareEstimate.breakdown?.tiers && fareEstimate.breakdown.tiers.length > 0 && (
                      <div className="text-[10px] text-slate-400">
                        {fareEstimate.breakdown.tiers.length} progressive tier
                        {fareEstimate.breakdown.tiers.length === 1 ? '' : 's'}
                      </div>
                    )}
                    <div className="text-[10px] text-slate-400">
                      Map estimate; final bill uses verified odometer km
                    </div>
                  </div>
                ) : (
                  <span className="text-xs text-slate-400 italic">Fare estimate unavailable</span>
                )}
              </div>
            </div>
          )}
          {hasConfiguredCreditLimit && creditStatus && (
            <div className="summary-detail-row items-start">
              <span className="summary-detail-label flex items-center gap-1">
                <CreditCard size={12} className="text-[#6F2794]" />
                <span>Available Credit</span>
              </span>
              <div className="text-right">
                <div
                  className={`text-xs font-bold ${
                    isAlreadyCreditExceeded || wouldExceedOnRoute
                      ? 'text-amber-700'
                      : 'text-emerald-700'
                  }`}
                >
                  ₹{Math.max(creditStatus.availableCredit, 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                </div>
                <div className="text-[10px] text-slate-400">
                  of ₹{creditStatus.creditLimit.toLocaleString('en-IN', { maximumFractionDigits: 2 })} limit
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Non-blocking Credit Hold Warning */}
        {(wouldExceedOnRoute || isAlreadyCreditExceeded) && (
          <div
            role="alert"
            className="mb-3 flex items-start gap-2 rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900"
          >
            <AlertTriangle size={14} className="text-amber-600 shrink-0 mt-0.5" />
            <span>
              {wouldExceedOnRoute && fareEstimate?.creditCheck ? (
                <>
                  This order exceeds your remaining available credit (₹
                  {Math.max(fareEstimate.creditCheck.availableCredit, 0).toLocaleString('en-IN')}). It will be
                  held for <strong>Operations Admin approval</strong> upon submission.
                </>
              ) : (
                <>
                  Your revolving credit limit is currently reached (₹
                  {Math.max(creditStatus?.availableCredit ?? 0, 0).toLocaleString('en-IN')} available). New
                  orders will be held for <strong>Operations Admin approval</strong> upon submission.
                </>
              )}
            </span>
          </div>
        )}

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
            <span>
              {categoryConfig?.category === 'OTHER_WORKS' && !categoryConfig.otpRequired
                ? 'Closure OTP disabled (photo + odometer closure)'
                : categoryConfig?.category === 'RETURN'
                  ? '6-digit Yard Receiver OTP shown after collection'
                  : '6-digit closure OTP generated upon arrival'}
            </span>
          </div>
          {(!categoryConfig ||
            categoryConfig.category !== 'OTHER_WORKS' ||
            categoryConfig.yardRuleRequired) && (
            <div className="summary-trust-item">
              <Clock size={13} className="text-sky-500 shrink-0" />
              <span>
                {categoryConfig?.category === 'RETURN'
                  ? '30-min early arrival rule applies at Collection Point'
                  : '30-min early arrival rule applies at Pickup Yard'}
              </span>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
};
