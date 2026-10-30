import React, { useState } from 'react';
import { Car, ChevronDown, Check, Loader2 } from 'lucide-react';
import type { CompanyVehicle } from '../../types/vehicle';

/**
 * SOLID Principles:
 * - SRP: Exclusively handles vehicle selection dropdown UI and option picking.
 * - OCP: Accommodates various vehicle data structures via CompanyVehicle contract.
 * - LSP: Provides standard dropdown accessible listbox behavior.
 * - ISP: Exposes only vehicle-relevant props.
 * - DIP: Decoupled from form state persistence and network request logic.
 */
export interface VehicleSelectFieldProps {
  value: string;
  vehicles: CompanyVehicle[];
  isLoading: boolean;
  error?: string;
  disabled?: boolean;
  required?: boolean;
  onChange: (vehicleId: string) => void;
}

export const VehicleSelectField: React.FC<VehicleSelectFieldProps> = ({
  value,
  vehicles,
  isLoading,
  error,
  disabled = false,
  required = true,
  onChange,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const selectedVehicle = vehicles.find((v) => v.id === value) || null;

  return (
    <div className="etrm-field">
      <label className="etrm-label">
        <Car size={13} className="text-indigo-500" />
        <span>Vehicle</span>
        {required && <span className="etrm-required">*</span>}
      </label>

      <div className="etrm-vehicle-dropdown-wrap">
        <button
          type="button"
          className={`etrm-vehicle-trigger${error ? ' etrm-input-error' : ''}`}
          onClick={() => setIsOpen((prev) => !prev)}
          disabled={disabled || isLoading}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
        >
          {isLoading ? (
            <span className="etrm-vehicle-placeholder">
              <Loader2 size={13} className="animate-spin" /> Loading vehicles&hellip;
            </span>
          ) : selectedVehicle ? (
            <span className="etrm-vehicle-selected">
              <Car size={13} className="text-indigo-500" />
              <span>
                {selectedVehicle.makeAndModel}
                {selectedVehicle.registrationNumber && ` • ${selectedVehicle.registrationNumber}`}
              </span>
            </span>
          ) : (
            <span className="etrm-vehicle-placeholder">Select a vehicle from your fleet&hellip;</span>
          )}
          <ChevronDown size={14} className={`etrm-chevron${isOpen ? ' rotated' : ''}`} />
        </button>

        {isOpen && (
          <>
            <div className="etrm-vehicle-overlay" onClick={() => setIsOpen(false)} />
            <ul className="etrm-vehicle-list" role="listbox">
              {vehicles.length === 0 ? (
                <li className="etrm-vehicle-empty">No fleet vehicles registered.</li>
              ) : (
                vehicles.map((v) => (
                  <li
                    key={v.id}
                    role="option"
                    aria-selected={v.id === value}
                    className={`etrm-vehicle-option${v.id === value ? ' selected' : ''}`}
                    onClick={() => {
                      onChange(v.id);
                      setIsOpen(false);
                    }}
                  >
                    <div className="etrm-vehicle-option-info">
                      <span className="etrm-vehicle-option-name">{v.makeAndModel}</span>
                      {v.registrationNumber && (
                        <span className="etrm-vehicle-option-plate">{v.registrationNumber}</span>
                      )}
                    </div>
                    {v.id === value && <Check size={14} className="text-indigo-600" />}
                  </li>
                ))
              )}
            </ul>
          </>
        )}
      </div>

      {error && <span className="etrm-error-msg">{error}</span>}
    </div>
  );
};

export default VehicleSelectField;
