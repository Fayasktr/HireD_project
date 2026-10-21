import React, { useState, useRef, useEffect } from 'react';
import { Clock, Calendar, MapPin, Car, ChevronDown, Check, AlertCircle } from 'lucide-react';
import type { TransitMode, LocationCoordinate } from './bookingTypes';
import type { CompanyVehicle } from '../dashboard/fleetTypes';
import type { TripRequestData } from '../../services/tripRequestService';
import { LocationPickerModal } from './LocationPickerModal';
import { DraftsDropdown } from './DraftsDropdown';
import { VehicleScheduleSection } from './VehicleScheduleSection';

export interface BookingTransitModeSectionProps {
  transitMode?: TransitMode;
  onSelectTransitMode?: (mode: TransitMode) => void;
  pickupLocation: string;
  onPickupLocationChange: (val: string) => void;
  pickupCoords?: LocationCoordinate;
  onPickupCoordsChange?: (coords: LocationCoordinate) => void;
  destinationLocation: string;
  onDestinationLocationChange: (val: string) => void;
  destinationCoords?: LocationCoordinate;
  onDestinationCoordsChange?: (coords: LocationCoordinate) => void;
  pickupDate: string;
  onPickupDateChange: (val: string) => void;
  pickupTime: string;
  onPickupTimeChange: (val: string) => void;
  vehicles?: CompanyVehicle[];
  selectedVehicleId?: string;
  onSelectVehicle?: (vehicleId: string) => void;
  isLoadingVehicles?: boolean;
  errors?: {
    pickupLocation?: string;
    destinationLocation?: string;
    pickupDate?: string;
    pickupTime?: string;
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
  pickupLocation,
  onPickupLocationChange,
  pickupCoords,
  onPickupCoordsChange,
  destinationLocation,
  onDestinationLocationChange,
  destinationCoords,
  onDestinationCoordsChange,
  pickupDate,
  onPickupDateChange,
  pickupTime,
  onPickupTimeChange,
  vehicles = [],
  selectedVehicleId,
  onSelectVehicle,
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
  const [vehicleDropdownOpen, setVehicleDropdownOpen] = useState(false);
  const vehicleDropdownRef = useRef<HTMLDivElement>(null);
  const dateInputRef = useRef<HTMLInputElement>(null);
  const timeInputRef = useRef<HTMLInputElement>(null);
  const [todayStr] = useState<string>(() => getTodayDateStr());

  // Close vehicle dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        vehicleDropdownRef.current &&
        !vehicleDropdownRef.current.contains(event.target as Node)
      ) {
        setVehicleDropdownOpen(false);
      }
    };
    if (vehicleDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [vehicleDropdownOpen]);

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
          <p className="booking-section-hint">
            Specify pickup, destination, reporting schedule, and allocated company vehicle.
          </p>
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
                <span>PICKUP LOCATION</span>
                <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
              </label>
            </div>
            <div
              className={`form-input-container group cursor-pointer hover:border-indigo-400 transition ${
                errors?.pickupLocation ? 'has-error' : ''
              }`}
              onClick={() => setActivePicker('pickup')}
            >
              <MapPin size={16} className={errors?.pickupLocation ? 'text-rose-500 shrink-0' : 'text-indigo-600 shrink-0'} />
              <input
                id="pickup-location-input"
                type="text"
                value={pickupLocation}
                onChange={(e) => onPickupLocationChange(e.target.value)}
                placeholder="Click to search or pin on map..."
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
                <span>DROP LOCATION</span>
                <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
              </label>
            </div>
            <div
              className={`form-input-container group cursor-pointer hover:border-indigo-400 transition ${
                errors?.destinationLocation ? 'has-error' : ''
              }`}
              onClick={() => setActivePicker('destination')}
            >
              <MapPin size={16} className={errors?.destinationLocation ? 'text-rose-500 shrink-0' : 'text-indigo-600 shrink-0'} />
              <input
                id="destination-location-input"
                type="text"
                value={destinationLocation}
                onChange={(e) => onDestinationLocationChange(e.target.value)}
                placeholder="Click to search or pin on map..."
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

        {/* 2-column schedule inputs: 3. Pickup Date and 4. Pickup Time */}
        <div className="booking-field-row-divider booking-fields-grid-2">
          <div className="form-field-group">
            <div className="form-field-header">
              <label htmlFor="pickup-date-input" className="form-field-label">
                <span>REPORTING DATE</span>
                <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
              </label>
            </div>
            <div
              className={`form-input-container cursor-pointer hover:border-indigo-400 transition ${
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
                <span>REPORTING TIME</span>
                <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
              </label>
            </div>
            <div
              className={`form-input-container cursor-pointer hover:border-indigo-400 transition ${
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

        {/* 5th Input Field: Select the vehicle */}
        <div className="booking-field-row-divider">
          <div className="form-field-group">
            <div className="form-field-header">
              <label htmlFor="vehicle-selection-input" className="form-field-label">
                <span>SELECT THE VEHICLE</span>
                <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
              </label>
              <span className="text-[11.5px] text-slate-500 font-medium">
                Full company fleet listed • Select a vehicle for this trip schedule
              </span>
            </div>

            <div ref={vehicleDropdownRef} className="vehicle-select-wrapper">
              {/* Custom Dropdown Trigger Box */}
              <div
                role="combobox"
                aria-expanded={vehicleDropdownOpen}
                aria-haspopup="listbox"
                aria-controls="vehicle-select-listbox"
                tabIndex={0}
                onClick={() => setVehicleDropdownOpen((prev) => !prev)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
                    e.preventDefault();
                    setVehicleDropdownOpen(true);
                  } else if (e.key === 'Escape') {
                    setVehicleDropdownOpen(false);
                  }
                }}
                className={`vehicle-select-trigger ${vehicleDropdownOpen ? 'is-open' : ''} ${
                  errors?.selectedVehicle ? 'has-error' : ''
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <Car
                    size={16}
                    className={
                      errors?.selectedVehicle
                        ? 'text-rose-500 shrink-0'
                        : selectedVehicle
                        ? 'text-indigo-600 shrink-0'
                        : 'text-slate-400 shrink-0'
                    }
                  />
                  {selectedVehicle ? (
                    <div className="flex items-center gap-2.5 min-w-0 flex-1 truncate">
                      <span className="font-bold text-slate-900 truncate text-[14px]">
                        {selectedVehicle.makeAndModel}
                      </span>
                      <span className="vehicle-plate-badge shrink-0">
                        {selectedVehicle.registrationNumber}
                      </span>
                      <span className="vehicle-spec-badge category shrink-0">
                        {selectedVehicle.vehicleType}
                      </span>
                      <span className="vehicle-spec-badge transmission shrink-0">
                        {selectedVehicle.transmission === 'automatic' ? 'Auto' : 'Manual'}
                      </span>
                      <span className="vehicle-spec-badge fuel shrink-0">
                        {selectedVehicle.fuelType}
                      </span>
                    </div>
                  ) : (
                    <span className="text-slate-400 font-medium text-[13.5px]">
                      {isLoadingVehicles
                        ? 'Loading company fleet...'
                        : vehicles.length === 0
                        ? 'No vehicles registered in fleet. Please add a vehicle first.'
                        : 'Select a vehicle from your company fleet...'}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {selectedVehicle && (
                    <span
                      className={`vehicle-avail-pill ${
                        selectedVehicle.isAvailable ? 'available' : 'on-trip'
                      }`}
                    >
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          selectedVehicle.isAvailable
                            ? 'bg-emerald-500 animate-pulse'
                            : 'bg-amber-500'
                        }`}
                      />
                      <span>
                        {selectedVehicle.isAvailable ? 'Available' : 'Currently on a trip'}
                      </span>
                    </span>
                  )}
                  <ChevronDown
                    size={16}
                    className={`text-slate-400 transition-transform duration-200 ${
                      vehicleDropdownOpen ? 'rotate-180 text-indigo-600' : ''
                    }`}
                  />
                </div>
              </div>

              {/* Accessible Native Select for Screen Readers / Test Runners */}
              <select
                id="vehicle-selection-input"
                name="selectedVehicle"
                value={selectedVehicleId || ''}
                onChange={(e) => {
                  onSelectVehicle?.(e.target.value);
                }}
                className="sr-only"
                tabIndex={-1}
                aria-hidden="true"
              >
                <option value="" disabled>
                  -- Select the vehicle --
                </option>
                {vehicles.map((v) => {
                  const isAvail = Boolean(v.isAvailable ?? (v.status === 'available'));
                  return (
                    <option key={v.id} value={v.id}>
                      {v.makeAndModel} ({v.registrationNumber}) • {v.vehicleType.toUpperCase()} • {isAvail ? 'Available' : 'Currently on a trip'}
                    </option>
                  );
                })}
              </select>

              {/* Custom Dropdown Popover List */}
              {vehicleDropdownOpen && (
                <div
                  id="vehicle-select-listbox"
                  role="listbox"
                  aria-label="Company fleet vehicles"
                  className="vehicle-select-menu"
                >
                  {isLoadingVehicles ? (
                    <div className="py-6 text-center text-sm text-slate-500">
                      Loading company fleet...
                    </div>
                  ) : vehicles.length === 0 ? (
                    <div className="py-6 text-center text-sm text-slate-500">
                      No vehicles registered in your fleet.
                    </div>
                  ) : (
                    vehicles.map((v) => {
                      const isAvail = Boolean(v.isAvailable ?? (v.status === 'available'));
                      const isSelected = v.id === selectedVehicleId;

                      return (
                        <div
                          key={v.id}
                          role="option"
                          aria-selected={isSelected}
                          tabIndex={0}
                          onClick={() => {
                            onSelectVehicle?.(v.id);
                            setVehicleDropdownOpen(false);
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onSelectVehicle?.(v.id);
                              setVehicleDropdownOpen(false);
                            }
                          }}
                          className={`vehicle-select-option ${
                            isSelected ? 'is-selected' : ''
                          }`}
                        >
                          {/* Left: Vehicle Details */}
                          <div className="flex items-center gap-2.5 min-w-0 flex-1">
                            <Car
                              size={16}
                              className={
                                isSelected
                                  ? 'text-indigo-600 shrink-0'
                                  : 'text-slate-600 shrink-0'
                              }
                            />
                            <div className="vehicle-option-details">
                              <div className="vehicle-option-header">
                                <span className="vehicle-option-name">
                                  {v.makeAndModel}
                                </span>
                                <span className="vehicle-plate-badge">
                                  {v.registrationNumber}
                                </span>
                              </div>
                              <div className="vehicle-option-specs">
                                <span className="vehicle-spec-badge category">
                                  {v.vehicleType}
                                </span>
                                <span className="vehicle-spec-badge transmission">
                                  {v.transmission === 'automatic' ? 'Automatic' : 'Manual'}
                                </span>
                                <span className="vehicle-spec-badge fuel">
                                  {v.fuelType}
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Right: Availability Status & Selection Indicator */}
                          <div className="flex items-center gap-2 shrink-0">
                            {isAvail ? (
                              <span className="vehicle-avail-pill available">
                                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                                <span>Available</span>
                              </span>
                            ) : (
                              <span className="vehicle-avail-pill on-trip">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                                <span>Currently on a trip</span>
                              </span>
                            )}

                            {isSelected && (
                              <div className="w-5 h-5 rounded-full bg-indigo-600 text-white flex items-center justify-center shrink-0">
                                <Check size={12} strokeWidth={3} />
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Validation Error Message */}
            {errors?.selectedVehicle && (
              <p className="field-error-message mt-1">
                <AlertCircle size={12} />
                <span>{errors.selectedVehicle}</span>
              </p>
            )}

            {/* Extended Section: Vehicle Day Schedule & Booking Conflict Inspector */}
            {selectedVehicleId && pickupDate && (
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
            onPickupCoordsChange?.({ address: loc.address, lat: loc.lat, lng: loc.lng });
          } else {
            onDestinationLocationChange(loc.address);
            onDestinationCoordsChange?.({ address: loc.address, lat: loc.lat, lng: loc.lng });
          }
        }}
      />
    </section>
  );
};
