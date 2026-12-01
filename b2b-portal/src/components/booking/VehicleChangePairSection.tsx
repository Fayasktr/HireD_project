import React from 'react';
import { ArrowLeftRight, Camera, KeyRound } from 'lucide-react';
import type { CompanyVehicle } from '@/components/dashboard/fleetTypes';
import { VehicleDropdownPicker } from './VehicleDropdownPicker';
import { InlineVehicleFields } from './InlineVehicleFields';
import {
  createEmptyInlineVehicleState,
  type InlineVehicleFieldErrors,
  type InlineVehicleFormState,
} from '@/utils/inlineVehicleUtils';

export interface VehicleChangePairSectionProps {
  vehicles: CompanyVehicle[];
  primaryVehicleId: string;
  secondaryVehicleId: string;
  onSelectSecondaryVehicle: (vehicleId: string) => void;
  secondaryVehicleMode?: 'select' | 'new';
  onSecondaryVehicleModeChange?: (mode: 'select' | 'new') => void;
  inlineSecondaryVehicle?: InlineVehicleFormState;
  onInlineSecondaryVehicleChange?: (next: InlineVehicleFormState) => void;
  inlineSecondaryErrors?: InlineVehicleFieldErrors;
  isLoadingVehicles?: boolean;
  error?: string;
}

/**
 * Dual-vehicle swap selector for Section 4.8 VEHICLE_CHANGE bookings.
 * Supports picking a second saved fleet vehicle OR entering new vehicle details inline (including at 0 saved vehicles).
 */
export const VehicleChangePairSection: React.FC<VehicleChangePairSectionProps> = ({
  vehicles,
  primaryVehicleId,
  secondaryVehicleId,
  onSelectSecondaryVehicle,
  secondaryVehicleMode = 'select',
  onSecondaryVehicleModeChange,
  inlineSecondaryVehicle,
  onInlineSecondaryVehicleChange,
  inlineSecondaryErrors,
  isLoadingVehicles = false,
  error,
}) => {
  const hasSavedVehicles = vehicles.length > 0;
  const effectiveMode = !hasSavedVehicles ? 'new' : secondaryVehicleMode;
  const inlineValue = inlineSecondaryVehicle ?? createEmptyInlineVehicleState();
  const secondaryOptions = vehicles.filter((v) => !primaryVehicleId || v.id !== primaryVehicleId);

  return (
    <section className="booking-section-card" aria-labelledby="section-vehicle-change-title">
      <div className="booking-section-header">
        <div>
          <h2 id="section-vehicle-change-title" className="booking-section-title">
            Vehicle Change Swap Pair
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select or enter the second vehicle for the handover swap. Drivers capture 4+4 inspection photos & key handover.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#6F2794] bg-[#F3E8FA] px-2.5 py-1 rounded-full shrink-0">
          <ArrowLeftRight size={12} aria-hidden="true" />
          Dual Vehicle Swap
        </span>
      </div>

      <div className="booking-section-body space-y-3">
        {hasSavedVehicles && onSecondaryVehicleModeChange && (
          <div className="inline-flex p-1 rounded-xl bg-slate-100 border border-slate-200 w-fit" role="tablist" aria-label="Second vehicle entry mode">
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === 'select'}
              onClick={() => onSecondaryVehicleModeChange('select')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                effectiveMode === 'select'
                  ? 'bg-white text-[#6F2794] shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Select Saved Vehicle
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={effectiveMode === 'new'}
              onClick={() => onSecondaryVehicleModeChange('new')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                effectiveMode === 'new'
                  ? 'bg-white text-[#6F2794] shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Enter New Vehicle
            </button>
          </div>
        )}

        {effectiveMode === 'new' ? (
          <div className="space-y-2">
            <div className="form-field-header">
              <span className="form-field-label">
                <span>SECOND VEHICLE DETAILS (FOR SWAP)</span>
                <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
              </span>
            </div>
            <InlineVehicleFields
              idPrefix="secondary-vehicle"
              labelPrefix="SECOND"
              value={inlineValue}
              onChange={(next) => onInlineSecondaryVehicleChange?.(next)}
              existingVehicles={vehicles}
              errors={inlineSecondaryErrors}
            />
          </div>
        ) : (
          <VehicleDropdownPicker
            inputId="secondary-vehicle-selection-input"
            label="SECOND VEHICLE (FOR SWAP)"
            vehicles={secondaryOptions}
            selectedVehicleId={secondaryVehicleId}
            onSelectVehicle={onSelectSecondaryVehicle}
            isLoading={isLoadingVehicles}
            error={error}
          />
        )}

        {effectiveMode === 'new' && error && (
          <p className="field-error-message">
            <span>{error}</span>
          </p>
        )}

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-4 text-[11.5px] text-slate-700">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Camera size={14} className="text-[#6F2794] shrink-0" />
            <span>4+4 Vehicle Inspection Photos Enforced</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <KeyRound size={14} className="text-[#6F2794] shrink-0" />
            <span>Handover Key & OTP Confirmation Required</span>
          </span>
        </div>
      </div>
    </section>
  );
};

export default VehicleChangePairSection;
