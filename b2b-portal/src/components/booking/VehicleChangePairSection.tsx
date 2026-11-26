import React from 'react';
import { AlertTriangle, Camera, KeyRound, Plus } from 'lucide-react';
import type { CompanyVehicle } from '@/components/dashboard/fleetTypes';
import { VehicleDropdownPicker } from '@/components/booking/VehicleDropdownPicker';

export interface VehicleChangePairSectionProps {
  vehicles: CompanyVehicle[];
  primaryVehicleId: string;
  secondaryVehicleId: string;
  onSelectSecondaryVehicle: (vehicleId: string) => void;
  onAddVehicle?: () => void;
  isLoadingVehicles?: boolean;
  error?: string;
}

/**
 * Vehicle Change category configuration card (FR-803).
 * Enforces selecting a distinct second fleet vehicle and surfaces dual-vehicle evidence rules.
 */
export const VehicleChangePairSection: React.FC<VehicleChangePairSectionProps> = ({
  vehicles,
  primaryVehicleId,
  secondaryVehicleId,
  onSelectSecondaryVehicle,
  onAddVehicle,
  isLoadingVehicles = false,
  error,
}) => {
  const secondaryCandidates = vehicles.filter((v) => v.id !== primaryVehicleId);
  const hasTooFewVehicles = !isLoadingVehicles && vehicles.length < 2;

  return (
    <section className="booking-section-card" aria-labelledby="section-vehicle-change-title">
      <div className="booking-section-header">
        <div>
          <h2 id="section-vehicle-change-title" className="booking-section-title">
            Vehicle Change Swap Setup
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Select the second company vehicle involved in this handover swap.
          </p>
        </div>
      </div>

      <div className="booking-section-body space-y-3">
        {hasTooFewVehicles ? (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5">
              <AlertTriangle size={16} className="text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-xs font-bold text-amber-900">
                  At least 2 fleet vehicles are required for a Vehicle Change trip
                </p>
                <p className="text-[11.5px] text-amber-800 mt-0.5">
                  Your fleet currently has {vehicles.length} vehicle. Add a second vehicle before submitting a swap.
                </p>
              </div>
            </div>
            {onAddVehicle && (
              <button
                type="button"
                onClick={onAddVehicle}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold shrink-0 cursor-pointer transition"
              >
                <Plus size={13} />
                <span>Add Second Vehicle</span>
              </button>
            )}
          </div>
        ) : (
          <VehicleDropdownPicker
            vehicles={secondaryCandidates}
            selectedVehicleId={secondaryVehicleId}
            onSelectVehicle={onSelectSecondaryVehicle}
            onAddVehicle={onAddVehicle}
            isLoading={isLoadingVehicles}
            error={error}
            label="SECOND (SWAP) VEHICLE"
            placeholder="Select the second fleet vehicle to swap with..."
            inputId="secondary-vehicle-selection-input"
          />
        )}

        {hasTooFewVehicles && error && (
          <p className="field-error-message">
            <span>{error}</span>
          </p>
        )}

        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-4 text-[11.5px] text-slate-700">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <Camera size={14} className="text-[#6F2794] shrink-0" />
            <span>4 + 4 vehicle photos captured on handover</span>
          </span>
          <span className="inline-flex items-center gap-1.5 font-medium">
            <KeyRound size={14} className="text-[#6F2794] shrink-0" />
            <span>Key handover confirmation + 6-digit Receiver OTP</span>
          </span>
        </div>
      </div>
    </section>
  );
};
