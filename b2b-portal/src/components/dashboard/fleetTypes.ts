export type VehicleCategory =
  | 'sedan'
  | 'suv'
  | 'luxury'
  | 'hatchback'
  | 'van';

export type VehicleTransmission = 'manual' | 'automatic';
export type VehicleFuelType = 'petrol' | 'diesel' | 'electric' | 'cng';
export type VehicleStatus = 'available' | 'on_trip' | 'maintenance';

export interface CompanyVehicle {
  id: string;
  registrationNumber: string; // e.g. "KL-32-AB-1234" (stored in uppercase with hyphens)
  makeAndModel: string;       // e.g. "Toyota Innova Crysta", "Tata Nexon EV"
  vehicleType: VehicleCategory;
  transmission: VehicleTransmission;
  fuelType: VehicleFuelType;
  status: VehicleStatus;
  addedAt?: string;
}

/**
 * Automatically formats Indian vehicle registration numbers in real-time.
 * Pattern: State(2)-RTO(2)-Series(1-2)-Number(4)
 * Examples:
 *   "KL" -> "KL-"
 *   "KL32" -> "KL-32-"
 *   "KL32AB" -> "KL-32-AB-"
 *   "KL32AB1234" -> "KL-32-AB-1234"
 */
export const formatVehicleRegistration = (val: string, prevVal: string = ''): string => {
  // If user deleted trailing hyphen via backspace, remove the character before it as well
  if (prevVal && prevVal.endsWith('-') && val === prevVal.slice(0, -1)) {
    val = val.slice(0, -1);
  }

  // Strip non-alphanumeric characters and convert to uppercase
  const raw = val.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!raw) return '';

  // 1. State letters (first up to 2 alphabets)
  const stateMatch = raw.match(/^[A-Z]{1,2}/);
  if (!stateMatch) return '';
  const state = stateMatch[0];
  let rest = raw.slice(state.length);

  if (state.length < 2) {
    return state;
  }
  if (!rest) {
    return `${state}-`;
  }

  // 2. RTO digits (up to 2 numbers)
  const rtoMatch = rest.match(/^[0-9]{1,2}/);
  if (!rtoMatch) {
    return `${state}-`;
  }
  const rto = rtoMatch[0];
  rest = rest.slice(rto.length);

  if (rto.length < 2 && !rest) {
    return `${state}-${rto}`;
  }
  if (!rest) {
    return `${state}-${rto}-`;
  }

  // 3. Series letters (up to 2 alphabets)
  const seriesMatch = rest.match(/^[A-Z]{1,2}/);
  if (!seriesMatch) {
    return `${state}-${rto}-`;
  }
  const series = seriesMatch[0];
  rest = rest.slice(series.length);

  if (series.length < 2 && !rest) {
    return `${state}-${rto}-${series}`;
  }
  if (!rest) {
    return `${state}-${rto}-${series}-`;
  }

  // 4. 4-digit unique registration number
  const numMatch = rest.match(/^[0-9]{1,4}/);
  if (!numMatch) {
    return `${state}-${rto}-${series}-`;
  }
  const num = numMatch[0];

  return `${state}-${rto}-${series}-${num}`;
};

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
 * Validates vehicle make & model name.
 * - Mandatory / not empty
 * - Between 3 and 50 characters
 * - Must contain letters (not pure numbers or punctuation)
 * - Safe character set
 */
export const validateVehicleMakeAndModel = (val: string): string | null => {
  const trimmed = val.trim();
  if (!trimmed) {
    return 'Vehicle make and model is mandatory';
  }
  if (trimmed.length < 3) {
    return 'Make & model must be at least 3 characters (e.g. Tata Tiago)';
  }
  if (trimmed.length > 50) {
    return 'Make & model cannot exceed 50 characters';
  }
  // Must contain at least two letters (cannot be purely numbers like "12345" or "---")
  if (!/[A-Za-z].*[A-Za-z]/.test(trimmed)) {
    return 'Please enter a valid brand and model name (e.g. Toyota Innova, Tata Nexon EV)';
  }
  // Disallowed dangerous or non-vehicle characters
  const validCharsRegex = /^[A-Za-z0-9\s.\-&/()]+$/;
  if (!validCharsRegex.test(trimmed)) {
    return 'Make & model contains invalid characters. Use letters, numbers, and standard symbols';
  }
  return null;
};

/**
 * Validates Indian vehicle registration number.
 * - Mandatory / not empty
 * - Exact syntax: State(2)-RTO(2)-Series(1 or 2)-Number(4)
 * - Valid State / UT code
 * - RTO cannot be 00
 * - Serial number cannot be 0000
 * - Uniqueness against existing fleet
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

  // Exact pattern: State(2)-RTO(2)-Series(1-2)-Number(4)
  const plateRegex = /^[A-Z]{2}-[0-9]{2}-[A-Z]{1,2}-[0-9]{4}$/;
  if (!plateRegex.test(trimmed)) {
    return 'Format must be: State-RTO-Series-Number (e.g. KL-32-AB-1234)';
  }

  const parts = trimmed.split('-');
  if (parts.length !== 4) {
    return 'Format must be: State-RTO-Series-Number (e.g. KL-32-AB-1234)';
  }

  const [state, rto, , number] = parts;

  // Validate state code against known Indian states / UTs
  if (!VALID_INDIAN_STATE_CODES.has(state)) {
    return `Invalid state code '${state}'. Must be a valid Indian state code (e.g. KL, KA, DL, MH)`;
  }

  // RTO district code cannot be 00
  if (rto === '00') {
    return "RTO district code cannot be '00'. Enter a valid district code (01-99)";
  }

  // 4-digit serial cannot be 0000
  if (number === '0000') {
    return "Registration serial cannot be '0000'. Must be between 0001 and 9999";
  }

  // Check duplicate registration in fleet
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

export const INITIAL_COMPANY_VEHICLES: CompanyVehicle[] = [
  {
    id: 'veh-1',
    registrationNumber: 'KA-01-MJ-4920',
    makeAndModel: 'Toyota Innova Crysta 2.4 ZX',
    vehicleType: 'suv',
    transmission: 'automatic',
    fuelType: 'diesel',
    status: 'on_trip',
    addedAt: '2026-09-15',
  },
  {
    id: 'veh-2',
    registrationNumber: 'KA-03-NB-8812',
    makeAndModel: 'Tata Nexon EV Max Tech Lux',
    vehicleType: 'suv',
    transmission: 'automatic',
    fuelType: 'electric',
    status: 'available',
    addedAt: '2026-09-28',
  },
  {
    id: 'veh-3',
    registrationNumber: 'KA-05-MQ-3104',
    makeAndModel: 'Maruti Suzuki Dzire ZXi+ CNG',
    vehicleType: 'sedan',
    transmission: 'manual',
    fuelType: 'cng',
    status: 'available',
    addedAt: '2026-10-02',
  },
  {
    id: 'veh-4',
    registrationNumber: 'KA-04-MB-1090',
    makeAndModel: 'Mercedes-Benz E-Class E220d',
    vehicleType: 'luxury',
    transmission: 'automatic',
    fuelType: 'diesel',
    status: 'maintenance',
    addedAt: '2026-08-10',
  },
  {
    id: 'veh-5',
    registrationNumber: 'KA-02-VC-7721',
    makeAndModel: 'Force Urbania Premium Executive 12S',
    vehicleType: 'van',
    transmission: 'manual',
    fuelType: 'diesel',
    status: 'available',
    addedAt: '2026-10-10',
  },
];
