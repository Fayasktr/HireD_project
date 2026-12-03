import React, { useState, useRef } from 'react';
import { Clock, Calendar, MapPin } from 'lucide-react';
import {
  DEFAULT_B2B_TRIP_CATEGORY,
  TRIP_CATEGORY_META,
  type B2BTripCategory,
} from '@/constants/tripCategories';
import type { LocationCoordinate } from './bookingTypes';
import type { CompanyVehicle } from '@/components/dashboard/fleetTypes';
import type { TripRequestData } from '@/services/tripRequestService';
import type { CompanyRegionSummary } from '@/store/useAuthStore';
import { LocationPickerModal } from './LocationPickerModal';
import { DraftsDropdown } from './DraftsDropdown';
import { VehicleScheduleSection } from './VehicleScheduleSection';
import { VehicleDropdownPicker } from './VehicleDropdownPicker';
import { InlineVehicleFields } from './InlineVehicleFields';
import {
  createEmptyInlineVehicleState,
  type InlineVehicleFieldErrors,
  type InlineVehicleFormState,
} from '@/utils/inlineVehicleUtils';
import { formatEtaDuration } from '../active-trips/activeTripsData';

export interface BookingTransitModeSectionProps {
  category?: B2BTripCategory;
  pickupLocation: string;
  onPickupLocationChange: (val: string) => void;
  pickupCoords?: LocationCoordinate;
  onPickupCoordsChange?: (coords: LocationCoordinate) => void;
  destinationLocation: string;
  onDestinationLocationChange: (val: string) => void;
  destinationCoords?: LocationCoordinate;
  onDestinationCoordsChange?: (coords: LocationCoordinate) => void;
  companyRegions?: CompanyRegionSummary[];
  pickupRegionId?: string;
  onPickupRegionChange?: (regionId: string) => void;
  pickupDate: string;
  onPickupDateChange: (val: string) => void;
  pickupTime: string;
  onPickupTimeChange: (val: string) => void;
  endTime?: string;
  onEndTimeChange?: (val: string) => void;
  estimatedDistanceKm?: number;
  estimatedEtaMinutes?: number;
  isEstimatingRoute?: boolean;
  vehicles?: CompanyVehicle[];
  selectedVehicleId?: string;
  onSelectVehicle?: (vehicleId: string) => void;
  vehicleMode?: 'select' | 'new';
  onVehicleModeChange?: (mode: 'select' | 'new') => void;
  inlineVehicle?: InlineVehicleFormState;
  onInlineVehicleChange?: (next: InlineVehicleFormState) => void;
  inlineVehicleErrors?: InlineVehicleFieldErrors;
  isLoadingVehicles?: boolean;
  /** Optional callback retained for backward compatibility */
  onAddVehicle?: () => void;
  errors?: {
    pickupLocation?: string;
    destinationLocation?: string;
    pickupRegionId?: string;
    pickupDate?: string;
    pickupTime?: string;
    endTime?: string;
    selectedVehicle?: string;
  };
  drafts?: TripRequestData[];
  isLoadingDrafts?: boolean;
  onSelectDraft?: (draft: TripRequestData) => void;
  onDeleteDraft?: (id: string, e?: React.MouseEvent) => void;
  onRefreshDrafts?: () => void;
  activeDraftId?: string | null;
  /** When true, plays the draft-fill glow/shimmer animation on the card */
  isDraftHighlighted?: boolean;
}

const getTodayDateStr = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const BookingTransitModeSection: React.FC<BookingTransitModeSectionProps> = ({
  category = DEFAULT_B2B_TRIP_CATEGORY,
  pickupLocation,
  onPickupLocationChange,
  pickupCoords,
  onPickupCoordsChange,
  destinationLocation,
  onDestinationLocationChange,
  destinationCoords,
  onDestinationCoordsChange,
  companyRegions = [],
  pickupRegionId = '',
  onPickupRegionChange,
  pickupDate,
  onPickupDateChange,
  pickupTime,
  onPickupTimeChange,
  endTime,
  onEndTimeChange,
  estimatedDistanceKm,
  estimatedEtaMinutes,
  isEstimatingRoute = false,
  vehicles = [],
  selectedVehicleId,
  onSelectVehicle,
  vehicleMode = 'select',
  onVehicleModeChange,
  inlineVehicle,
  onInlineVehicleChange,
  inlineVehicleErrors,
  isLoadingVehicles = false,
  errors,
  drafts,
  isLoadingDrafts = false,
  onSelectDraft,
  onDeleteDraft,
  onRefreshDrafts,
  activeDraftId,
  isDraftHighlighted = false,
}) => {
  const [activePicker, setActivePicker] = useState<'pickup' | 'destination' | null>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const timeInputRef = useRef<HTMLInputElement>(null);
  const [todayStr] = useState<string>(() => getTodayDateStr());

  const handleOpenDatePicker = () => {
    if (dateInputRef.current) {
      try {
        dateInputRef.current.showPicker();
      } catch {
        dateInputRef.current.focus();
      }
    }
  };

  const handleOpenTimePicker = () => {
    if (timeInputRef.current) {
      try {
        timeInputRef.current.showPicker();
      } catch {
        timeInputRef.current.focus();
      }
    }
  };

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId);
  const categoryMeta = TRIP_CATEGORY_META[category];

  const formatRegionLabel = (region: CompanyRegionSummary): string => {
    const cleanName = region.name.trim();
    const cleanCode = region.code.trim();
    if (!cleanCode || cleanCode.toLowerCase() === cleanName.toLowerCase()) {
      return cleanName;
    }
    return `${cleanName} (${cleanCode})`;
  };

  return (
    <section
      className={`booking-section-card${isDraftHighlighted ? ' draft-fill-highlighted' : ''}`}
      aria-labelledby="section-route-schedule-title"
    >
      {/* Section Header */}
      <div className="booking-section-header flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 id="section-route-schedule-title" className="booking-section-title">
            1. Trip Route &amp; Schedule
          </h2>
        </div>

        {onSelectDraft && (
          <div className="shrink-0 self-start sm:self-center">
            <DraftsDropdown
              onSelectDraft={onSelectDraft}
              onDeleteDraft={onDeleteDraft}
              onRefresh={onRefreshDrafts}
              vehicles={vehicles}
              activeDraftId={activeDraftId}
              variant="section"
              drafts={drafts}
              isLoading={isLoadingDrafts}
            />
          </div>
        )}
      </div>

      {/* Route & Schedule Fields Stack */}
      <div className="booking-section-body">
        {/* 2-column location inputs: 1. Pickup Location and 2. Drop Location */}
        <div className="booking-fields-grid-2">
          <div className="form-field-group">
            <div className="form-field-header">
              <label htmlFor="pickup-location-input" className="form-field-label">
                <span>{categoryMeta.pickupLabel}</span>
                <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
              </label>
            </div>
            <div
              className={`form-input-container group cursor-pointer hover:border-[#6F2794]/40 transition ${
                errors?.pickupLocation ? 'has-error' : ''
              }`}
              onClick={() => setActivePicker('pickup')}
            >
              <MapPin size={16} className={errors?.pickupLocation ? 'text-rose-500 shrink-0' : 'text-[#6F2794] shrink-0'} />
              <input
                id="pickup-location-input"
                type="text"
                readOnly
                value={pickupLocation}
                onChange={(e) => onPickupLocationChange(e.target.value)}
                placeholder={categoryMeta.pickupPlaceholder}
                className="cursor-pointer font-medium"
              />
            </div>
            {errors?.pickupLocation && (
              <p className="field-error-message">
                <span>{errors.pickupLocation}</span>
              </p>
            )}
          </div>

          <div className="form-field-group">
            <div className="form-field-header">
              <label htmlFor="destination-location-input" className="form-field-label">
                <span>{categoryMeta.dropLabel}</span>
                <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
              </label>
            </div>
            <div
              className={`form-input-container group cursor-pointer hover:border-[#6F2794]/40 transition ${
                errors?.destinationLocation ? 'has-error' : ''
              }`}
              onClick={() => setActivePicker('destination')}
            >
              <MapPin size={16} className={errors?.destinationLocation ? 'text-rose-500 shrink-0' : 'text-[#6F2794] shrink-0'} />
              <input
                id="destination-location-input"
                type="text"
                readOnly
                value={destinationLocation}
                onChange={(e) => onDestinationLocationChange(e.target.value)}
                placeholder={categoryMeta.dropPlaceholder}
                className="cursor-pointer font-medium"
              />
            </div>
            {errors?.destinationLocation && (
              <p className="field-error-message">
                <span>{errors.destinationLocation}</span>
              </p>
            )}
          </div>
        </div>

        {/* Single Operating Region & Estimated Route Travel Time (2-column row) */}
        {(companyRegions.length === 1 ||
          (typeof estimatedEtaMinutes === 'number' && estimatedEtaMinutes > 0)) && (
          <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            {companyRegions.length === 1 && (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 min-w-0">
                <MapPin size={14} className="text-[#6F2794] shrink-0" />
                <span className="truncate">
                  Operating Region:{' '}
                  <strong className="text-slate-900">{formatRegionLabel(companyRegions[0])}</strong>
                </span>
              </div>
            )}

            {typeof estimatedEtaMinutes === 'number' && estimatedEtaMinutes > 0 && (
              <div
                data-testid="booking-route-eta-banner"
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-purple-50/70 border border-purple-200/80 text-xs text-slate-700 min-w-0"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <Clock size={14} className="text-[#6F2794] shrink-0" />
                  <span className="truncate">
                    Est. Travel Time:{' '}
                    <strong className="text-[#6F2794]">~{formatEtaDuration(estimatedEtaMinutes)}</strong>
                    {typeof estimatedDistanceKm === 'number' && estimatedDistanceKm > 0
                      ? ` (${estimatedDistanceKm} km)`
                      : ''}
                  </span>
                </div>
                {isEstimatingRoute && (
                  <span className="text-[11px] text-slate-500 shrink-0">Updating...</span>
                )}
              </div>
            )}
          </div>
        )}

        {/* 2-column schedule inputs: Start Date and Start Time */}
        <div className="booking-field-row-divider booking-fields-grid-2">
          <div className="form-field-group">
            <div className="form-field-header">
              <label htmlFor="pickup-date-input" className="form-field-label">
                <span>START DATE</span>
                <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
              </label>
            </div>
            <div
              className={`form-input-container cursor-pointer hover:border-[#6F2794]/40 transition ${
                errors?.pickupDate ? 'has-error' : ''
              }`}
              onClick={handleOpenDatePicker}
            >
              <Calendar size={15} className={errors?.pickupDate ? 'text-rose-500 shrink-0' : 'text-slate-400 shrink-0'} />
              <input
                ref={dateInputRef}
                id="pickup-date-input"
                type="date"
                min={todayStr}
                value={pickupDate}
                onChange={(e) => onPickupDateChange(e.target.value)}
                onClick={(e) => {
                  try {
                    e.currentTarget.showPicker();
                  } catch {
                    // Fallback
                  }
                }}
                className="font-medium cursor-pointer"
              />
            </div>
            {errors?.pickupDate && (
              <p className="field-error-message">
                <span>{errors.pickupDate}</span>
              </p>
            )}
          </div>

          <div className="form-field-group">
            <div className="form-field-header">
              <label htmlFor="pickup-time-input" className="form-field-label">
                <span>START TIME</span>
                <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
              </label>
            </div>
            <div
              className={`form-input-container cursor-pointer hover:border-[#6F2794]/40 transition ${
                errors?.pickupTime ? 'has-error' : ''
              }`}
              onClick={handleOpenTimePicker}
            >
              <Clock size={15} className={errors?.pickupTime ? 'text-rose-500 shrink-0' : 'text-slate-400 shrink-0'} />
              <input
                ref={timeInputRef}
                id="pickup-time-input"
                type="time"
                value={pickupTime}
                onChange={(e) => onPickupTimeChange(e.target.value)}
                onClick={(e) => {
                  try {
                    e.currentTarget.showPicker();
                  } catch {
                    // Fallback
                  }
                }}
                className="font-medium cursor-pointer"
              />
            </div>
            {errors?.pickupTime && (
              <p className="field-error-message">
                <span>{errors.pickupTime}</span>
              </p>
            )}
          </div>
        </div>

        {/* End Time & Derived Driver Reporting Time (1 hr before start) */}
        <div className="booking-fields-grid-2 mt-3">
          {onEndTimeChange && (
            <div className="form-field-group">
              <div className="form-field-header flex items-center justify-between gap-2">
                <label htmlFor="trip-end-time-input" className="form-field-label">
                  <span>END TIME</span>
                </label>
                {(() => {
                  if (!pickupTime || typeof estimatedEtaMinutes !== 'number' || estimatedEtaMinutes <= 0) {
                    return null;
                  }
                  const match = /^(\d{2}):(\d{2})/.exec(pickupTime);
                  if (!match) return null;
                  const totalMins = (Number(match[1]) * 60 + Number(match[2]) + Math.round(estimatedEtaMinutes)) % 1440;
                  const suggested = `${String(Math.floor(totalMins / 60)).padStart(2, '0')}:${String(totalMins % 60).padStart(2, '0')}`;
                  if (endTime === suggested) return null;
                  return (
                    <button
                      type="button"
                      onClick={() => onEndTimeChange(suggested)}
                      className="text-[11px] font-semibold text-[#6F2794] hover:underline cursor-pointer"
                    >
                      Use est. ({suggested})
                    </button>
                  );
                })()}
              </div>
              <div className={`form-input-container hover:border-[#6F2794]/40 transition ${errors?.endTime ? 'has-error' : ''}`}>
                <Clock size={15} className={errors?.endTime ? 'text-rose-500 shrink-0' : 'text-slate-400 shrink-0'} />
                <input
                  id="trip-end-time-input"
                  type="time"
                  value={endTime ?? ''}
                  onChange={(e) => onEndTimeChange(e.target.value)}
                  className="font-medium cursor-pointer"
                />
              </div>
              {errors?.endTime && (
                <p className="field-error-message">
                  <span>{errors.endTime}</span>
                </p>
              )}
            </div>
          )}

          <div className="form-field-group">
            <div className="form-field-header">
              <span className="form-field-label">DRIVER REPORTING TIME</span>
            </div>
            <div className="form-input-container bg-slate-50/80 border-slate-200 text-slate-700">
              <Clock size={15} className="text-[#6F2794] shrink-0" />
              <span className="text-xs font-semibold">
                {(() => {
                  const match = /^(\d{2}):(\d{2})/.exec(pickupTime || '');
                  if (!match) return 'Driver can report up to 1 hr before trip start';
                  const totalMins = (Number(match[1]) * 60 + Number(match[2]) - 60 + 1440) % 1440;
                  const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
                  const mm = String(totalMins % 60).padStart(2, '0');
                  return `From ${hh}:${mm} (up to 1 hr before trip start)`;
                })()}
              </span>
            </div>
          </div>
        </div>

        {/* Operating Region (2+ regions) & Select / Enter Vehicle */}
        <div className="booking-field-row-divider space-y-4">
          {companyRegions.length > 1 && (
            <div className="form-field-group">
              <div className="form-field-header">
                <label htmlFor="pickup-region-select" className="form-field-label">
                  <span>OPERATING REGION</span>
                  <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
                </label>
              </div>
              <div className={`form-input-container ${errors?.pickupRegionId ? 'has-error' : ''}`}>
                <MapPin
                  size={15}
                  className={errors?.pickupRegionId ? 'text-rose-500 shrink-0' : 'text-[#6F2794] shrink-0'}
                />
                <select
                  id="pickup-region-select"
                  value={pickupRegionId}
                  onChange={(e) => onPickupRegionChange?.(e.target.value)}
                  className="w-full bg-transparent font-medium text-slate-800 focus:outline-none cursor-pointer"
                >
                  <option value="">Select operating region...</option>
                  {companyRegions.map((region) => (
                    <option key={region.id} value={region.id}>
                      {formatRegionLabel(region)}
                    </option>
                  ))}
                </select>
              </div>
              {errors?.pickupRegionId && (
                <p className="field-error-message">
                  <span>{errors.pickupRegionId}</span>
                </p>
              )}
            </div>
          )}

          {vehicles.length > 0 && onVehicleModeChange && (
            <div className="space-y-1.5">
              <div className="form-field-header">
                <span className="form-field-label">
                  <span>VEHICLE SELECTION MODE</span>
                </span>
              </div>
              <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 w-fit" role="tablist" aria-label="Primary vehicle entry mode">
                <button
                  type="button"
                  role="tab"
                  aria-selected={vehicleMode === 'select'}
                  onClick={() => onVehicleModeChange('select')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    vehicleMode === 'select'
                      ? 'bg-white text-[#6F2794] shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Select Saved Vehicle
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={vehicleMode === 'new'}
                  onClick={() => onVehicleModeChange('new')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    vehicleMode === 'new'
                      ? 'bg-white text-[#6F2794] shadow-xs border border-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Enter New Vehicle
                </button>
              </div>
            </div>
          )}

          {vehicles.length === 0 || vehicleMode === 'new' ? (
            <div className="space-y-2">
              <div className="form-field-header">
                <span className="form-field-label">
                  <span>VEHICLE DETAILS</span>
                  <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
                </span>
              </div>
              <InlineVehicleFields
                idPrefix="primary-vehicle"
                value={inlineVehicle ?? createEmptyInlineVehicleState()}
                onChange={(next) => onInlineVehicleChange?.(next)}
                existingVehicles={vehicles}
                errors={inlineVehicleErrors}
              />
              {errors?.selectedVehicle && (
                <p className="field-error-message">
                  <span>{errors.selectedVehicle}</span>
                </p>
              )}
            </div>
          ) : (
            <VehicleDropdownPicker
              vehicles={vehicles}
              selectedVehicleId={selectedVehicleId}
              onSelectVehicle={onSelectVehicle}
              isLoading={isLoadingVehicles}
              error={errors?.selectedVehicle}
            />
          )}

          {/* Extended Section: Vehicle Day Schedule & Booking Conflict Inspector */}
          {vehicleMode === 'select' && selectedVehicleId && pickupDate && (
            <VehicleScheduleSection
              key={`${selectedVehicleId}_${pickupDate}`}
              vehicleId={selectedVehicleId}
              selectedVehicle={selectedVehicle}
              date={pickupDate}
              currentSelectedTime={pickupTime}
            />
          )}
        </div>
      </div>

      {/* Reusable Leaflet Location Picker Modal */}
      <LocationPickerModal
        isOpen={activePicker !== null}
        onClose={() => setActivePicker(null)}
        title={activePicker === 'pickup' ? 'Select Pickup Location' : 'Select Drop Location'}
        pointType={activePicker || 'pickup'}
        currentAddress={activePicker === 'pickup' ? pickupLocation : destinationLocation}
        initialCoords={activePicker === 'pickup' ? pickupCoords : destinationCoords}
        onConfirm={(loc) => {
          if (activePicker === 'pickup') {
            onPickupLocationChange(loc.address);
            onPickupCoordsChange?.({ address: loc.address, shortName: loc.shortName, lat: loc.lat, lng: loc.lng });
          } else {
            onDestinationLocationChange(loc.address);
            onDestinationCoordsChange?.({ address: loc.address, shortName: loc.shortName, lat: loc.lat, lng: loc.lng });
          }
        }}
      />
    </section>
  );
};
