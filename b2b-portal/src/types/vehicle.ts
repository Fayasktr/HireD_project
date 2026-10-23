/**
 * Canonical Vehicle Domain Types (Single Source of Truth)
 * Conforms to Liskov Substitution Principle (LSP) across fleet and booking modules.
 */

export type VehicleCategory =
  | 'car'
  | 'pickup'
  | 'van'
  | 'traveller'
  | 'sedan'
  | 'suv'
  | 'luxury'
  | 'hatchback'
  | 'commercial';

export type VehicleTransmission = 'manual' | 'automatic';
export type TransmissionType = VehicleTransmission;

export type VehicleFuelType =
  | 'petrol'
  | 'diesel'
  | 'electric'
  | 'cng'
  | 'hybrid'
  | 'non-electric';
export type FuelType = VehicleFuelType;

export type VehicleStatus = 'available' | 'on_trip';

export interface CompanyVehicle {
  id: string;
  registrationNumber: string; // e.g. "KL-32-AB-1234"
  makeAndModel: string;       // e.g. "Toyota Innova Crysta"
  vehicleType: VehicleCategory;
  transmission: VehicleTransmission;
  fuelType: VehicleFuelType;
  status: VehicleStatus;
  isAvailable?: boolean;
  addedAt?: string;
}

/**
 * Standard Indian State & Union Territory license plate prefix codes
 */
export const VALID_INDIAN_STATE_CODES = new Set([
  'AN', 'AP', 'AR', 'AS', 'BR', 'CG', 'CH', 'DD', 'DL', 'DN',
  'GA', 'GJ', 'HP', 'HR', 'JH', 'JK', 'KA', 'KL', 'LA', 'LD',
  'MH', 'ML', 'MN', 'MP', 'MZ', 'NL', 'OD', 'PB', 'PY', 'RJ',
  'SK', 'TN', 'TR', 'TS', 'UK', 'UP', 'WB', 'BH',
]);

/**
 * Formats Indian vehicle registration numbers in real-time.
 * Pattern: State(2)-RTO(2)-Series(1-2)-Number(4)
 */
export const formatVehicleRegistration = (val: string, prevVal: string = ''): string => {
  if (prevVal && prevVal.endsWith('-') && val === prevVal.slice(0, -1)) {
    val = val.slice(0, -1);
  }

  const raw = val.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!raw) return '';

  const stateMatch = raw.match(/^[A-Z]{1,2}/);
  if (!stateMatch) return '';
  const state = stateMatch[0];
  let rest = raw.slice(state.length);

  if (state.length < 2) return state;
  if (!rest) return `${state}-`;

  const rtoMatch = rest.match(/^[0-9]{1,2}/);
  if (!rtoMatch) return `${state}-`;
  const rto = rtoMatch[0];
  rest = rest.slice(rto.length);

  if (rto.length < 2 && !rest) return `${state}-${rto}`;
  if (!rest) return `${state}-${rto}-`;

  const seriesMatch = rest.match(/^[A-Z]{1,2}/);
  if (!seriesMatch) return `${state}-${rto}-`;
  const series = seriesMatch[0];
  rest = rest.slice(series.length);

  if (series.length < 2 && !rest) return `${state}-${rto}-${series}`;
  if (!rest) return `${state}-${rto}-${series}-`;

  const numMatch = rest.match(/^[0-9]{1,4}/);
  if (!numMatch) return `${state}-${rto}-${series}-`;
  const num = numMatch[0];

  return `${state}-${rto}-${series}-${num}`;
};

/**
 * Validates vehicle make & model.
 */
export const validateVehicleMakeAndModel = (val: string): string | null => {
  const trimmed = val.trim();
  if (!trimmed) {
    return 'Vehicle make and model is mandatory';
  }
  if (trimmed.length < 2) {
    return 'Make & model must be at least 2 characters (e.g. Tata Tiago)';
  }
  if (trimmed.length > 150) {
    return 'Make & model cannot exceed 150 characters';
  }
  if (!/[A-Za-z]/.test(trimmed)) {
    return 'Please enter a valid brand and model name (e.g. Toyota Innova, Tata Nexon EV)';
  }
  const validCharsRegex = /^[A-Za-z0-9\s.\-&/()]+$/;
  if (!validCharsRegex.test(trimmed)) {
    return 'Make & model contains invalid characters. Use letters, numbers, and standard symbols';
  }
  return null;
};

/**
 * Validates Indian vehicle registration number.
 */
export const validateVehicleRegistration = (
  val: string,
  existingVehicles?: CompanyVehicle[],
  currentId?: string
): string | null => {
  const trimmed = val.trim().toUpperCase();
  if (!trimmed) {
    return 'Vehicle registration number is mandatory';
  }

  const plateRegex = /^[A-Z]{2}-[0-9]{2}-[A-Z]{1,2}-[0-9]{4}$/;
  if (!plateRegex.test(trimmed)) {
    return 'Format must be: State-RTO-Series-Number (e.g. KL-32-AB-1234)';
  }

  const parts = trimmed.split('-');
  if (parts.length !== 4) {
    return 'Format must be: State-RTO-Series-Number (e.g. KL-32-AB-1234)';
  }

  const [state, rto, , number] = parts;

  if (!VALID_INDIAN_STATE_CODES.has(state)) {
    return `Invalid state code '${state}'. Must be a valid Indian state code (e.g. KL, KA, DL, MH)`;
  }

  if (rto === '00') {
    return "RTO district code cannot be '00'. Enter a valid district code (01-99)";
  }

  if (number === '0000') {
    return "Registration serial cannot be '0000'. Must be between 0001 and 9999";
  }

  if (existingVehicles && existingVehicles.length > 0) {
    const isDuplicate = existingVehicles.some(
      (v) => v.id !== currentId && v.registrationNumber.toUpperCase() === trimmed
    );
    if (isDuplicate) {
      return `Registration number ${trimmed} already exists in your fleet`;
    }
  }

  return null;
};
