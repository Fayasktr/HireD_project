import React, { useState, useRef, useEffect } from 'react';
import { Car, ChevronDown, Check, AlertCircle } from 'lucide-react';
import type { CompanyVehicle } from '../dashboard/fleetTypes';

export interface VehicleDropdownPickerProps {
  vehicles?: CompanyVehicle[];
  selectedVehicleId?: string;
  onSelectVehicle?: (vehicleId: string) => void;
  isLoading?: boolean;
  error?: string;
}

/**
 * Dedicated Vehicle Selection Dropdown Component.
 * Adheres to Single Responsibility Principle (SRP) and Interface Segregation Principle (ISP).
 */
export const VehicleDropdownPicker: React.FC<VehicleDropdownPickerProps> = ({
  vehicles = [],
  selectedVehicleId,
  onSelectVehicle,
  isLoading = false,
  error,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const selectedVehicle = vehicles.find((v) => v.id === selectedVehicleId);

  return (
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

      <div ref={dropdownRef} className="vehicle-select-wrapper">
        {/* Custom Dropdown Trigger Box */}
        <div
          role="combobox"
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          aria-controls="vehicle-select-listbox"
          tabIndex={0}
          onClick={() => setIsOpen((prev) => !prev)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
              e.preventDefault();
              setIsOpen(true);
            } else if (e.key === 'Escape') {
              setIsOpen(false);
            }
          }}
          className={`vehicle-select-trigger ${isOpen ? 'is-open' : ''} ${
            error ? 'has-error' : ''
          }`}
        >
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <Car
              size={16}
              className={
                error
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
                {isLoading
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
                isOpen ? 'rotate-180 text-indigo-600' : ''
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
        {isOpen && (
          <div
            id="vehicle-select-listbox"
            role="listbox"
            aria-label="Company fleet vehicles"
            className="vehicle-select-menu"
          >
            {isLoading ? (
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
                      setIsOpen(false);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectVehicle?.(v.id);
                        setIsOpen(false);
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
      {error && (
        <p className="field-error-message mt-1">
          <AlertCircle size={12} />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
};
