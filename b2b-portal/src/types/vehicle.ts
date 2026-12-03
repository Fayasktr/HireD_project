/**
 * Canonical Vehicle Domain Types (Single Source of Truth)
 * Conforms to Liskov Substitution Principle (LSP) across fleet and booking modules.
 */

import {
  INLINE_VEHICLE_CATEGORIES,
  INLINE_VEHICLE_FUEL_TYPES,
  VEHICLE_CATEGORIES,
  VEHICLE_FUEL_TYPES,
  VEHICLE_STATUS,
  VEHICLE_TRANSMISSIONS,
} from '../constants/vehicleConstants';

export type VehicleCategory = (typeof VEHICLE_CATEGORIES)[number];

export type VehicleTransmission = (typeof VEHICLE_TRANSMISSIONS)[number];
export type TransmissionType = VehicleTransmission;

export type VehicleFuelType = (typeof VEHICLE_FUEL_TYPES)[number];
export type FuelType = VehicleFuelType;

export interface InlineVehicleInput {
  makeAndModel: string;
  registrationNumber: string;
  vehicleType: (typeof INLINE_VEHICLE_CATEGORIES)[number];
  transmission: VehicleTransmission;
  fuelType: (typeof INLINE_VEHICLE_FUEL_TYPES)[number];
}

export type VehicleStatus = (typeof VEHICLE_STATUS)[keyof typeof VEHICLE_STATUS];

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
  'MH', 'ML', 'MN', 'MP', 'MZ', 'NL', 'OD', 'OR', 'PB', 'PY',
  'RJ', 'SK', 'TG', 'TN', 'TR', 'TS', 'UA', 'UK', 'UP', 'WB',
]);

const BHARAT_SERIES_REGEX = /^(\d{2})-BH-(\d{4})-([A-Z]{1,2})$/;
const VINTAGE_SERIES_REGEX = /^([A-Z]{2})-VA-([A-Z]{1,2})-(\d{4})$/;
const DIPLOMATIC_SERIES_REGEX = /^(\d{1,3})-(?:CD|CC|UN)-(\d{1,4})$/;
const STANDARD_STATE_SERIES_REGEX =
  /^([A-Z]{2})-(\d{1,2})([A-Z]?)-(?:([A-Z]{1,3})-)?(\d{1,4})$/;

/** Normalizes registration strings (uppercase, hyphen-delimited) for API submission & duplicate matching. */
export const normalizeRegistrationNumber = (raw: string): string =>
  raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');

/**
 * Formats permanent Indian vehicle registration numbers in real time with automatic hyphens:
 * - State/UT: KL-32-F-4565, KL-32-GH-3435, DL-01-CAB-1234, KL-7-F-4565, KL-07-1234, DL-1C-AA-1234
 * - Bharat (BH): 22-BH-1234-AA
 * - Vintage (VA): DL-VA-AA-0001
 * - Diplomatic/UN: 77-CD-1, 199-CC-123, 99-UN-45
 */
export const formatVehicleRegistration = (val: string, prevVal: string = ''): string => {
  if (prevVal && prevVal.endsWith('-') && val === prevVal.slice(0, -1)) {
    val = val.slice(0, -1);
  }

  const upper = val.toUpperCase();
  const hasTrailingSeparator = /[-\s]$/.test(upper);
  const raw = upper.replace(/[^A-Z0-9]/g, '');
  if (!raw) return '';

  // Digit-prefixed series: Bharat (22-BH-1234-AA) & Diplomatic (77-CD-1, 199-CC-123, 99-UN-45)
  if (/^[0-9]/.test(raw)) {
    const bhMatch = raw.match(/^(\d{2})(B(?:H)?)([0-9]{0,4})([A-Z]{0,2})/);
    if (bhMatch) {
      const [, year, bhCode, serial, letters] = bhMatch;
      if (bhCode.length === 1) return `${year}-B`;
      if (!serial) return `${year}-BH-`;
      if (letters) return `${year}-BH-${serial}-${letters}`;
      if (serial.length === 4 || hasTrailingSeparator) return `${year}-BH-${serial}-`;
      return `${year}-BH-${serial}`;
    }

    const dipMatch = raw.match(/^(\d{1,3})(CD|CC|UN|C|U)([0-9]{0,4})/);
    if (dipMatch) {
      const [, mission, code, serial] = dipMatch;
      if (code.length === 1) return `${mission}-${code}`;
      if (!serial) return `${mission}-${code}-`;
      return `${mission}-${code}-${serial}`;
    }

    const leadingDigits = raw.match(/^[0-9]{1,3}/)?.[0] ?? '';
    return leadingDigits;
  }

  // Letter-prefixed series: State/UT, Delhi subclass, Legacy, Vintage
  const stateMatch = raw.match(/^[A-Z]{1,2}/);
  if (!stateMatch) return '';
  const state = stateMatch[0];
  if (state.length < 2) return state;

  let rest = raw.slice(2);
  if (!rest) return `${state}-`;

  // Vintage Series: DL-VA-AA-0001
  if (rest === 'V' || rest.startsWith('VA')) {
    const vaMatch = rest.match(/^(VA|V)([A-Z]{0,2})([0-9]{0,4})/);
    if (vaMatch) {
      const [, vaCode, letters, serial] = vaMatch;
      if (vaCode === 'V') return `${state}-V`;
      if (!letters && !serial) return `${state}-VA-`;
      if (serial) return `${state}-VA-${letters}-${serial}`;
      if (letters.length === 2 || hasTrailingSeparator) return `${state}-VA-${letters}-`;
      return `${state}-VA-${letters}`;
    }
  }

  // Delhi subclass with explicit separator: DL-1C-AA-1234
  if (state === 'DL') {
    const dlClassExplicit = upper.match(/^DL[-\s]?(\d{1,2}[A-Z])[-\s]/);
    if (dlClassExplicit) {
      const rtoClass = dlClassExplicit[1];
      const afterClass = rest.slice(rtoClass.length);
      const series = afterClass.match(/^[A-Z]{0,2}/)?.[0] ?? '';
      const num = afterClass.slice(series.length).match(/^[0-9]{0,4}/)?.[0] ?? '';
      if (!series && !num) return `${state}-${rtoClass}-`;
      if (num) return `${state}-${rtoClass}-${series}-${num}`;
      if (series.length === 2 || hasTrailingSeparator) return `${state}-${rtoClass}-${series}-`;
      return `${state}-${rtoClass}-${series}`;
    }
  }

  // Standard State/UT RTO digits (respect explicit 1-digit hyphen like KL-7-F-4565)
  const explicitSingleDigitRto = /^[A-Z]{2}[-\s]\d[-\s]/.test(upper);
  const rtoMatch = rest.match(explicitSingleDigitRto ? /^[0-9]/ : /^[0-9]{1,2}/);
  if (!rtoMatch) return `${state}-`;
  const rto = rtoMatch[0];
  rest = rest.slice(rto.length);

  if (rto.length < 2 && !rest && !hasTrailingSeparator && !explicitSingleDigitRto) {
    return `${state}-${rto}`;
  }
  if (!rest) return `${state}-${rto}-`;

  // Series letters (0-3) and 1-4 digit registration serial (including legacy KL-07-1234)
  const series = rest.match(/^[A-Z]{1,3}/)?.[0] ?? '';
  const num = rest.slice(series.length).match(/^[0-9]{1,4}/)?.[0] ?? '';

  if (!series) {
    return num ? `${state}-${rto}-${num}` : `${state}-${rto}-`;
  }
  if (num) return `${state}-${rto}-${series}-${num}`;
  if (series.length >= 2 || hasTrailingSeparator) return `${state}-${rto}-${series}-`;
  return `${state}-${rto}-${series}`;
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
    return 'Please enter a valid brand and model name (e.g. Toyota Innova, Tata Nexon)';
  }
  const validCharsRegex = /^[A-Za-z0-9\s.\-&/()]+$/;
  if (!validCharsRegex.test(trimmed)) {
    return 'Make & model contains invalid characters. Use letters, numbers, and standard symbols';
  }
  return null;
};

/**
 * Validates permanent Indian vehicle registration numbers across all official MoRTH formats.
 * Rejects temporary (T-MMYY, TEMP, TMP), trade certificates (TC), zero RTO/serial, and invalid state prefixes.
 */
export const validateVehicleRegistration = (
  val: string,
  existingVehicles?: CompanyVehicle[],
  currentId?: string
): string | null => {
  const normalized = normalizeRegistrationNumber(val);
  if (!normalized) {
    return 'Vehicle registration number is mandatory';
  }

  let matchedValidFormat = false;

  const bhMatch = normalized.match(BHARAT_SERIES_REGEX);
  if (bhMatch) {
    const [, year, serial] = bhMatch;
    if (Number.parseInt(year, 10) < 21) {
      return 'BH series registration year must be 21 or later (e.g. 22-BH-1234-AA)';
    }
    if (Number.parseInt(serial, 10) === 0) {
      return "Registration serial cannot be '0000'. Must be between 0001 and 9999";
    }
    matchedValidFormat = true;
  }

  if (!matchedValidFormat) {
    const vaMatch = normalized.match(VINTAGE_SERIES_REGEX);
    if (vaMatch) {
      const [, state, , serial] = vaMatch;
      if (!VALID_INDIAN_STATE_CODES.has(state)) {
        return `Invalid state code '${state}'. Enter a valid Indian State/UT prefix`;
      }
      if (Number.parseInt(serial, 10) === 0) {
        return "Registration serial cannot be '0000'. Must be between 0001 and 9999";
      }
      matchedValidFormat = true;
    }
  }

  if (!matchedValidFormat) {
    const dipMatch = normalized.match(DIPLOMATIC_SERIES_REGEX);
    if (dipMatch) {
      const [, mission, serial] = dipMatch;
      if (Number.parseInt(mission, 10) === 0 || Number.parseInt(serial, 10) === 0) {
        return 'Diplomatic mission and serial numbers must be greater than zero';
      }
      matchedValidFormat = true;
    }
  }

  if (!matchedValidFormat) {
    const stdMatch = normalized.match(STANDARD_STATE_SERIES_REGEX);
    if (stdMatch) {
      const [, state, rtoDigits, delhiSubClass, series, serial] = stdMatch;
      if (!VALID_INDIAN_STATE_CODES.has(state)) {
        return `Invalid state code '${state}'. Must be a valid Indian State/UT prefix (e.g. KL, KA, DL, MH, TG)`;
      }
      if (delhiSubClass && (state !== 'DL' || !series || series.length > 2)) {
        return 'Enter a valid permanent Indian registration number (e.g. KL-32-F-4565, KL-32-GH-3435, 22-BH-1234-AA)';
      }
      if (series === 'TMP') {
        return 'Temporary registration numbers are not allowed. Enter a permanent registration number';
      }
      if (Number.parseInt(rtoDigits, 10) === 0) {
        return "RTO district code cannot be '0' or '00'. Enter a valid district code";
      }
      if (Number.parseInt(serial, 10) === 0) {
        return "Registration serial cannot be '0000'. Must be between 0001 and 9999";
      }
      matchedValidFormat = true;
    }
  }

  if (!matchedValidFormat) {
    return 'Enter a valid permanent Indian registration (e.g. KL-32-F-4565, KL-32-GH-3435, DL-01-CAB-1234, 22-BH-1234-AA)';
  }

  if (existingVehicles && existingVehicles.length > 0) {
    const isDuplicate = existingVehicles.some(
      (v) => v.id !== currentId && normalizeRegistrationNumber(v.registrationNumber) === normalized
    );
    if (isDuplicate) {
      return `Registration number ${normalized} already exists in your fleet`;
    }
  }

  return null;
};
