import React, { useState, useRef } from 'react';
import { Clock, Calendar, MapPin } from 'lucide-react';
import type { LocationCoordinate } from './bookingTypes';
import type { CompanyVehicle } from '../dashboard/fleetTypes';
import type { TripRequestData } from '../../services/tripRequestService';
import { LocationPickerModal } from './LocationPickerModal';
import { DraftsDropdown } from './DraftsDropdown';
import { VehicleDropdownPicker } from './VehicleDropdownPicker';

export interface BookingRouteConfig {
  pickupLocation: string;
  onPickupLocationChange: (val: string) => void;
  pickupCoords?: LocationCoordinate;
  onPickupCoordsChange?: (coords: LocationCoordinate) => void;
  destinationLocation: string;
  onDestinationLocationChange: (val: string) => void;
  destinationCoords?: LocationCoordinate;
  onDestinationCoordsChange?: (coords: LocationCoordinate) => void;
}

export interface BookingScheduleConfig {
  pickupDate: string;
  onPickupDateChange: (val: string) => void;
  pickupTime: string;
  onPickupTimeChange: (val: string) => void;
}

export interface BookingVehiclePickerConfig {
  vehicles?: CompanyVehicle[];
  selectedVehicleId?: string;
  onSelectVehicle?: (vehicleId: string) => void;
  isLoadingVehicles?: boolean;
}

export interface BookingDraftsConfig {
  drafts?: TripRequestData[];
  isLoadingDrafts?: boolean;
  onSelectDraft?: (draft: TripRequestData) => void;
  onDeleteDraft?: (id: string, e: React.MouseEvent) => void;
  onRefreshDrafts?: () => void;
  activeDraftId?: string | null;
}

export interface BookingSectionErrors {
  pickupLocation?: string;
  destinationLocation?: string;
  pickupDate?: string;
  pickupTime?: string;
  selectedVehicle?: string;
}

/**
 * Segregated Section Props supporting both grouped domain objects (ISP)
 * and flat props for backward compatibility.
 */
export interface BookingTransitModeSectionProps {
  // Domain Grouped Props (ISP Preferred)
  route?: BookingRouteConfig;
  schedule?: BookingScheduleConfig;
  vehiclePicker?: BookingVehiclePickerConfig;
  draftsConfig?: BookingDraftsConfig;

  // Flattened / Direct Props (Preserved for compatibility)
  pickupLocation?: string;
  onPickupLocationChange?: (val: string) => void;
  pickupCoords?: LocationCoordinate;
  onPickupCoordsChange?: (coords: LocationCoordinate) => void;
  destinationLocation?: string;
  onDestinationLocationChange?: (val: string) => void;
  destinationCoords?: LocationCoordinate;
  onDestinationCoordsChange?: (coords: LocationCoordinate) => void;
  pickupDate?: string;
  onPickupDateChange?: (val: string) => void;
  pickupTime?: string;
  onPickupTimeChange?: (val: string) => void;
  vehicles?: CompanyVehicle[];
  selectedVehicleId?: string;
  onSelectVehicle?: (vehicleId: string) => void;
  isLoadingVehicles?: boolean;
  errors?: BookingSectionErrors;
  drafts?: TripRequestData[];
  isLoadingDrafts?: boolean;
  onSelectDraft?: (draft: TripRequestData) => void;
  onDeleteDraft?: (id: string, e: React.MouseEvent) => void;
  onRefreshDrafts?: () => void;
  activeDraftId?: string | null;
}

const getTodayDateStr = (): string => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const BookingTransitModeSection: React.FC<BookingTransitModeSectionProps> = (props) => {
  // Normalize grouped vs flat props according to ISP
  const pickupLocation = props.route?.pickupLocation ?? props.pickupLocation ?? '';
  const onPickupLocationChange = props.route?.onPickupLocationChange ?? props.onPickupLocationChange ?? (() => {});
  const pickupCoords = props.route?.pickupCoords ?? props.pickupCoords;
  const onPickupCoordsChange = props.route?.onPickupCoordsChange ?? props.onPickupCoordsChange;

  const destinationLocation = props.route?.destinationLocation ?? props.destinationLocation ?? '';
  const onDestinationLocationChange = props.route?.onDestinationLocationChange ?? props.onDestinationLocationChange ?? (() => {});
  const destinationCoords = props.route?.destinationCoords ?? props.destinationCoords;
  const onDestinationCoordsChange = props.route?.onDestinationCoordsChange ?? props.onDestinationCoordsChange;

  const pickupDate = props.schedule?.pickupDate ?? props.pickupDate ?? '';
  const onPickupDateChange = props.schedule?.onPickupDateChange ?? props.onPickupDateChange ?? (() => {});
  const pickupTime = props.schedule?.pickupTime ?? props.pickupTime ?? '';
  const onPickupTimeChange = props.schedule?.onPickupTimeChange ?? props.onPickupTimeChange ?? (() => {});

  const vehicles = props.vehiclePicker?.vehicles ?? props.vehicles ?? [];
  const selectedVehicleId = props.vehiclePicker?.selectedVehicleId ?? props.selectedVehicleId;
  const onSelectVehicle = props.vehiclePicker?.onSelectVehicle ?? props.onSelectVehicle;
  const isLoadingVehicles = props.vehiclePicker?.isLoadingVehicles ?? props.isLoadingVehicles ?? false;

  const drafts = props.draftsConfig?.drafts ?? props.drafts;
  const isLoadingDrafts = props.draftsConfig?.isLoadingDrafts ?? props.isLoadingDrafts ?? false;
  const onSelectDraft = props.draftsConfig?.onSelectDraft ?? props.onSelectDraft;
  const onDeleteDraft = props.draftsConfig?.onDeleteDraft ?? props.onDeleteDraft;
  const onRefreshDrafts = props.draftsConfig?.onRefreshDrafts ?? props.onRefreshDrafts;
  const activeDraftId = props.draftsConfig?.activeDraftId ?? props.activeDraftId;

  const errors = props.errors;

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

  return (
    <section className="booking-section-card" aria-labelledby="section-route-schedule-title">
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

        {drafts && onSelectDraft && onDeleteDraft && (
          <div className="shrink-0 self-start sm:self-center">
            <DraftsDropdown
              drafts={drafts}
              isLoading={isLoadingDrafts}
              onSelectDraft={onSelectDraft}
              onDeleteDraft={onDeleteDraft}
              onRefresh={onRefreshDrafts}
              vehicles={vehicles}
              activeDraftId={activeDraftId}
              variant="section"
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

        {/* 5th Input Field: Vehicle Selection (Encapsulated Component - SRP / ISP) */}
        <div className="booking-field-row-divider">
          <VehicleDropdownPicker
            vehicles={vehicles}
            selectedVehicleId={selectedVehicleId}
            onSelectVehicle={onSelectVehicle}
            isLoading={isLoadingVehicles}
            error={errors?.selectedVehicle}
          />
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
