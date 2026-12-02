import {
  INLINE_VEHICLE_CATEGORIES,
  INLINE_VEHICLE_FUEL_TYPES,
  VEHICLE_TRANSMISSIONS,
} from '@/constants/vehicleConstants';
import {
  normalizeRegistrationNumber,
  validateVehicleMakeAndModel,
  validateVehicleRegistration,
  type InlineVehicleInput,
} from '@/types/vehicle';

export type InlineVehicleTypeOption = (typeof INLINE_VEHICLE_CATEGORIES)[number];
export type InlineTransmissionOption = (typeof VEHICLE_TRANSMISSIONS)[number];
export type InlineFuelTypeOption = (typeof INLINE_VEHICLE_FUEL_TYPES)[number];

export interface InlineVehicleFormState {
  registrationNumber: string;
  makeAndModel: string;
  vehicleType: '' | InlineVehicleTypeOption;
  transmission: '' | InlineTransmissionOption;
  fuelType: '' | InlineFuelTypeOption;
}

export interface InlineVehicleFieldErrors {
  registrationNumber?: string;
  makeAndModel?: string;
  vehicleType?: string;
  transmission?: string;
  fuelType?: string;
}

export const INLINE_VEHICLE_TYPE_OPTIONS: Array<{
  value: InlineVehicleTypeOption;
  label: string;
}> = [
  { value: 'car', label: 'Car' },
  { value: 'pickup', label: 'Pickup' },
  { value: 'van', label: 'Van' },
  { value: 'traveller', label: 'Traveller' },
];

export const INLINE_TRANSMISSION_OPTIONS: Array<{
  value: InlineTransmissionOption;
  label: string;
}> = [
  { value: 'manual', label: 'Manual' },
  { value: 'automatic', label: 'Automatic' },
];

export const INLINE_FUEL_OPTIONS: Array<{
  value: InlineFuelTypeOption;
  label: string;
}> = [
  { value: 'petrol', label: 'Petrol' },
  { value: 'diesel', label: 'Diesel' },
  { value: 'electric', label: 'Electric (EV)' },
  { value: 'cng', label: 'CNG' },
];

export const createEmptyInlineVehicleState = (): InlineVehicleFormState => ({
  registrationNumber: '',
  makeAndModel: '',
  vehicleType: '',
  transmission: '',
  fuelType: '',
});

export function hasAnyInlineVehicleValue(state: InlineVehicleFormState): boolean {
  return Boolean(
    state.registrationNumber.trim() ||
      state.makeAndModel.trim() ||
      state.vehicleType ||
      state.transmission ||
      state.fuelType
  );
}

export function validateInlineVehicleState(state: InlineVehicleFormState): InlineVehicleFieldErrors {
  const errors: InlineVehicleFieldErrors = {};

  const regError = validateVehicleRegistration(state.registrationNumber);
  if (regError) errors.registrationNumber = regError;

  const modelError = validateVehicleMakeAndModel(state.makeAndModel);
  if (modelError) errors.makeAndModel = modelError;

  if (!state.vehicleType) {
    errors.vehicleType = 'Vehicle type is mandatory';
  }
  if (!state.transmission) {
    errors.transmission = 'Transmission is mandatory';
  }
  if (!state.fuelType) {
    errors.fuelType = 'Fuel type is mandatory';
  }

  return errors;
}

export function toInlineVehiclePayload(state: InlineVehicleFormState): InlineVehicleInput | null {
  if (!state.vehicleType || !state.transmission || !state.fuelType) return null;
  const registrationNumber = normalizeRegistrationNumber(state.registrationNumber);
  const makeAndModel = state.makeAndModel.trim();
  if (!registrationNumber || !makeAndModel) return null;

  return {
    registrationNumber,
    makeAndModel,
    vehicleType: state.vehicleType,
    transmission: state.transmission,
    fuelType: state.fuelType,
  };
}

export function toPartialInlineVehiclePayload(
  state: InlineVehicleFormState
): Partial<InlineVehicleInput> | undefined {
  const reg = normalizeRegistrationNumber(state.registrationNumber);
  const model = state.makeAndModel.trim();
  if (!reg && !model && !state.vehicleType && !state.transmission && !state.fuelType) {
    return undefined;
  }
  return {
    ...(reg ? { registrationNumber: reg } : {}),
    ...(model ? { makeAndModel: model } : {}),
    ...(state.vehicleType ? { vehicleType: state.vehicleType } : {}),
    ...(state.transmission ? { transmission: state.transmission } : {}),
    ...(state.fuelType ? { fuelType: state.fuelType } : {}),
  };
}

export function inlineStateFromPartialDraft(
  partial?: Partial<InlineVehicleInput> | null
): InlineVehicleFormState {
  if (!partial) return createEmptyInlineVehicleState();
  return {
    registrationNumber: partial.registrationNumber
      ? normalizeRegistrationNumber(partial.registrationNumber)
      : '',
    makeAndModel: partial.makeAndModel ?? '',
    vehicleType: (partial.vehicleType ?? '') as InlineVehicleFormState['vehicleType'],
    transmission: (partial.transmission ?? '') as InlineVehicleFormState['transmission'],
    fuelType: (partial.fuelType ?? '') as InlineVehicleFormState['fuelType'],
  };
}
