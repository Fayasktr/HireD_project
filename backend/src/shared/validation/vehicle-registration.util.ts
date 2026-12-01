import { z } from 'zod';

/** Official Indian State and Union Territory registration prefixes (including current TG & legacy codes). */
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

/** Uppercase, collapse spaces to hyphens, and deduplicate hyphens while preserving explicit separators. */
export function normalizeIndianRegistrationNumber(raw: string): string {
  return raw
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Validates permanent Indian vehicle registration numbers across all MoRTH formats:
 * - Standard State/UT series (0–3 series letters, 1–2 RTO digits, Delhi DL sub-class)
 * - Bharat (BH) series
 * - Vintage (VA) series
 * - Diplomatic/UN (CD, CC, UN) series
 * Explicitly rejects temporary (TR/T-MMYY), trade certificate (TC), and zero RTO/serial numbers.
 */
export function getIndianRegistrationValidationError(raw: string): string | null {
  const plate = normalizeIndianRegistrationNumber(raw);
  if (!plate) {
    return 'Registration number is required';
  }

  // BH Bharat Series: YY-BH-NNNN-X / YY-BH-NNNN-XX
  const bhMatch = plate.match(BHARAT_SERIES_REGEX);
  if (bhMatch) {
    const [, year, serial] = bhMatch;
    if (Number.parseInt(year, 10) < 21) {
      return 'BH series registration year must be 21 or later (e.g. 22-BH-1234-AA)';
    }
    if (Number.parseInt(serial, 10) === 0) {
      return "Registration serial cannot be '0000'. Must be between 0001 and 9999";
    }
    return null;
  }

  // VA Vintage Series: SS-VA-XX-NNNN
  const vaMatch = plate.match(VINTAGE_SERIES_REGEX);
  if (vaMatch) {
    const [, state, , serial] = vaMatch;
    if (!VALID_INDIAN_STATE_CODES.has(state)) {
      return `Invalid state code '${state}'. Enter a valid Indian State/UT prefix`;
    }
    if (Number.parseInt(serial, 10) === 0) {
      return "Registration serial cannot be '0000'. Must be between 0001 and 9999";
    }
    return null;
  }

  // Diplomatic / Consular / UN: CCC-(CD|CC|UN)-NNNN
  const dipMatch = plate.match(DIPLOMATIC_SERIES_REGEX);
  if (dipMatch) {
    const [, missionCode, serial] = dipMatch;
    if (Number.parseInt(missionCode, 10) === 0 || Number.parseInt(serial, 10) === 0) {
      return 'Diplomatic mission and serial numbers must be greater than zero';
    }
    return null;
  }

  // Standard State / UT (e.g. KL-32-F-4565, KL-32-GH-3435, DL-01-CAB-1234, DL-1C-AA-1234, KL-07-1234)
  const stdMatch = plate.match(STANDARD_STATE_SERIES_REGEX);
  if (stdMatch) {
    const [, state, rtoDigits, delhiSubClass, series, serial] = stdMatch;
    if (!VALID_INDIAN_STATE_CODES.has(state)) {
      return `Invalid state code '${state}'. Enter a valid Indian State/UT prefix (e.g. KL, KA, DL, MH, TG)`;
    }
    if (delhiSubClass && (state !== 'DL' || !series || series.length > 2)) {
      return 'Registration number must be a valid permanent Indian registration number';
    }
    if (series === 'TMP') {
      return 'Temporary registration numbers are not allowed. Enter a permanent registration number';
    }
    if (Number.parseInt(rtoDigits, 10) === 0) {
      return "RTO district code cannot be '0' or '00'";
    }
    if (Number.parseInt(serial, 10) === 0) {
      return "Registration serial cannot be '0000'";
    }
    return null;
  }

  return 'Registration number must be a valid permanent Indian registration number (e.g. KL-32-F-4565, KL-32-GH-3435, 22-BH-1234-AA)';
}

export function isValidPermanentIndianRegistration(raw: string): boolean {
  return getIndianRegistrationValidationError(raw) === null;
}

export const permanentIndianRegistrationSchema = z
  .string()
  .trim()
  .min(4, 'Registration number is required')
  .max(20, 'Registration number cannot exceed 20 characters')
  .transform(normalizeIndianRegistrationNumber)
  .superRefine((val, ctx) => {
    const error = getIndianRegistrationValidationError(val);
    if (error) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: error,
      });
    }
  });
