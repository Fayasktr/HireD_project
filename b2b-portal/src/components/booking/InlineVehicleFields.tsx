import React, { useMemo } from 'react';
import { Car, CheckCircle2, Fuel, Hash, Settings2 } from 'lucide-react';
import type { CompanyVehicle } from '@/components/dashboard/fleetTypes';
import { formatVehicleRegistration, normalizeRegistrationNumber } from '@/types/vehicle';
import {
  INLINE_FUEL_OPTIONS,
  INLINE_TRANSMISSION_OPTIONS,
  INLINE_VEHICLE_TYPE_OPTIONS,
  type InlineFuelTypeOption,
  type InlineVehicleFieldErrors,
  type InlineVehicleFormState,
  type InlineVehicleTypeOption,
} from '@/utils/inlineVehicleUtils';

export interface InlineVehicleFieldsProps {
  idPrefix: string;
  value: InlineVehicleFormState;
  onChange: (next: InlineVehicleFormState) => void;
  existingVehicles?: CompanyVehicle[];
  errors?: InlineVehicleFieldErrors;
  labelPrefix?: string;
}

export const InlineVehicleFields: React.FC<InlineVehicleFieldsProps> = ({
  idPrefix,
  value,
  onChange,
  existingVehicles = [],
  errors,
  labelPrefix,
}) => {
  const matchedExistingVehicle = useMemo(() => {
    const normalized = normalizeRegistrationNumber(value.registrationNumber);
    if (!normalized || existingVehicles.length === 0) return undefined;
    return existingVehicles.find(
      (v) => normalizeRegistrationNumber(v.registrationNumber) === normalized
    );
  }, [value.registrationNumber, existingVehicles]);

  const handleRegistrationChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const formatted = formatVehicleRegistration(e.target.value, value.registrationNumber);
    onChange({ ...value, registrationNumber: formatted });
  };

  const applySavedSpecs = () => {
    if (!matchedExistingVehicle) return;
    const type = INLINE_VEHICLE_TYPE_OPTIONS.some((o) => o.value === matchedExistingVehicle.vehicleType)
      ? (matchedExistingVehicle.vehicleType as InlineVehicleTypeOption)
      : value.vehicleType;
    const fuel = INLINE_FUEL_OPTIONS.some((o) => o.value === matchedExistingVehicle.fuelType)
      ? (matchedExistingVehicle.fuelType as InlineFuelTypeOption)
      : value.fuelType;

    onChange({
      registrationNumber: normalizeRegistrationNumber(matchedExistingVehicle.registrationNumber),
      makeAndModel: matchedExistingVehicle.makeAndModel,
      vehicleType: type,
      transmission: matchedExistingVehicle.transmission,
      fuelType: fuel,
    });
  };

  const prefixText = labelPrefix ? `${labelPrefix} ` : '';

  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3.5">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
        <div className="form-field-group">
          <div className="form-field-header">
            <label htmlFor={`${idPrefix}-reg-input`} className="form-field-label">
              <span>{prefixText}REGISTRATION NUMBER</span>
              <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
            </label>
          </div>
          <div className={`form-input-container bg-white ${errors?.registrationNumber ? 'has-error' : ''}`}>
            <Hash size={15} className={errors?.registrationNumber ? 'text-rose-500 shrink-0' : 'text-[#6F2794] shrink-0'} />
            <input
              id={`${idPrefix}-reg-input`}
              type="text"
              value={value.registrationNumber}
              onChange={handleRegistrationChange}
              placeholder="e.g. KL-32-F-4565 / 22-BH-1234-AA"
              maxLength={20}
              autoComplete="off"
              spellCheck={false}
              className="uppercase tracking-wider font-semibold"
              aria-required="true"
            />
          </div>
          {errors?.registrationNumber && (
            <p className="field-error-message">
              <span>{errors.registrationNumber}</span>
            </p>
          )}
        </div>

        <div className="form-field-group">
          <div className="form-field-header">
            <label htmlFor={`${idPrefix}-model-input`} className="form-field-label">
              <span>{prefixText}MAKE & MODEL</span>
              <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
            </label>
          </div>
          <div className={`form-input-container bg-white ${errors?.makeAndModel ? 'has-error' : ''}`}>
            <Car size={15} className={errors?.makeAndModel ? 'text-rose-500 shrink-0' : 'text-slate-400 shrink-0'} />
            <input
              id={`${idPrefix}-model-input`}
              type="text"
              value={value.makeAndModel}
              onChange={(e) => onChange({ ...value, makeAndModel: e.target.value })}
              placeholder="e.g. Toyota Innova Crysta"
              maxLength={150}
              className="font-medium"
              aria-required="true"
            />
          </div>
          {errors?.makeAndModel && (
            <p className="field-error-message">
              <span>{errors.makeAndModel}</span>
            </p>
          )}
        </div>
      </div>

      {matchedExistingVehicle && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#6F2794]/8 border border-[#6F2794]/20 text-xs text-slate-700"
          role="status"
        >
          <div className="flex items-center gap-2 min-w-0">
            <CheckCircle2 size={14} className="text-[#6F2794] shrink-0" />
            <span>
              Matches saved vehicle{' '}
              <strong className="text-slate-900">
                {matchedExistingVehicle.registrationNumber}
              </strong>{' '}
              ({matchedExistingVehicle.makeAndModel}) — existing fleet record will be reused.
            </span>
          </div>
          {(!value.makeAndModel.trim() || !value.vehicleType || !value.transmission || !value.fuelType) && (
            <button
              type="button"
              onClick={applySavedSpecs}
              className="font-semibold text-[#6F2794] hover:underline shrink-0 cursor-pointer"
            >
              Fill saved details
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="form-field-group">
          <div className="form-field-header">
            <label htmlFor={`${idPrefix}-type-select`} className="form-field-label">
              <span>VEHICLE TYPE</span>
              <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
            </label>
          </div>
          <div className={`form-input-container bg-white ${errors?.vehicleType ? 'has-error' : ''}`}>
            <Car size={15} className={errors?.vehicleType ? 'text-rose-500 shrink-0' : 'text-slate-400 shrink-0'} />
            <select
              id={`${idPrefix}-type-select`}
              value={value.vehicleType}
              onChange={(e) =>
                onChange({ ...value, vehicleType: e.target.value as InlineVehicleFormState['vehicleType'] })
              }
              className="w-full bg-transparent font-medium text-slate-800 focus:outline-none cursor-pointer"
              aria-required="true"
            >
              <option value="">Select vehicle type...</option>
              {INLINE_VEHICLE_TYPE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          {errors?.vehicleType && (
            <p className="field-error-message">
              <span>{errors.vehicleType}</span>
            </p>
          )}
        </div>

        <div className="form-field-group">
          <div className="form-field-header">
            <label htmlFor={`${idPrefix}-transmission-select`} className="form-field-label">
              <span>TRANSMISSION</span>
              <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
            </label>
          </div>
          <div className={`form-input-container bg-white ${errors?.transmission ? 'has-error' : ''}`}>
            <Settings2 size={15} className={errors?.transmission ? 'text-rose-500 shrink-0' : 'text-slate-400 shrink-0'} />
            <select
              id={`${idPrefix}-transmission-select`}
              value={value.transmission}
              onChange={(e) =>
                onChange({ ...value, transmission: e.target.value as InlineVehicleFormState['transmission'] })
              }
              className="w-full bg-transparent font-medium text-slate-800 focus:outline-none cursor-pointer"
              aria-required="true"
            >
              <option value="">Select transmission...</option>
              {INLINE_TRANSMISSION_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          {errors?.transmission && (
            <p className="field-error-message">
              <span>{errors.transmission}</span>
            </p>
          )}
        </div>

        <div className="form-field-group">
          <div className="form-field-header">
            <label htmlFor={`${idPrefix}-fuel-select`} className="form-field-label">
              <span>FUEL TYPE</span>
              <span className="text-rose-500 ml-1 font-bold" title="Required">*</span>
            </label>
          </div>
          <div className={`form-input-container bg-white ${errors?.fuelType ? 'has-error' : ''}`}>
            <Fuel size={15} className={errors?.fuelType ? 'text-rose-500 shrink-0' : 'text-slate-400 shrink-0'} />
            <select
              id={`${idPrefix}-fuel-select`}
              value={value.fuelType}
              onChange={(e) =>
                onChange({ ...value, fuelType: e.target.value as InlineVehicleFormState['fuelType'] })
              }
              className="w-full bg-transparent font-medium text-slate-800 focus:outline-none cursor-pointer"
              aria-required="true"
            >
              <option value="">Select fuel type...</option>
              {INLINE_FUEL_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
          {errors?.fuelType && (
            <p className="field-error-message">
              <span>{errors.fuelType}</span>
            </p>
          )}
        </div>
      </div>

      <p className="text-[11px] text-slate-500 leading-snug">
        Supports Indian State/UT (`KL-32-F-4565`, `KL-32-GH-3435`, `DL-01-CAB-1234`, `KL-07-1234`), Bharat (`22-BH-1234-AA`), Vintage (`DL-VA-AA-0001`), and Diplomatic (`77-CD-1`) plates. Hyphens are added automatically.
      </p>
    </div>
  );
};
