/**
 * Phone Number Utilities
 * Provides RFC 3966 / E.164 safe normalization for tel: URI links and UI presentation.
 */

/**
 * Normalizes a raw phone number into a safe format for tel: URIs.
 * Preserves the leading '+' for international numbers, strips extraneous
 * characters (spaces, hyphens, parentheses, dots), and validates digit length.
 *
 * @param rawPhone The raw input phone string
 * @returns Normalized phone string (e.g. "+919845012345") or null if invalid
 */
export function normalizePhoneNumber(rawPhone?: string | null): string | null {
  if (!rawPhone || typeof rawPhone !== 'string') {
    return null;
  }

  const trimmed = rawPhone.trim();
  if (!trimmed) {
    return null;
  }

  const hasLeadingPlus = trimmed.startsWith('+');
  // Strip all non-digit characters
  const digitsOnly = trimmed.replace(/\D/g, '');

  // E.164 requires 7 to 15 digits
  if (digitsOnly.length < 7 || digitsOnly.length > 15) {
    return null;
  }

  return hasLeadingPlus ? `+${digitsOnly}` : digitsOnly;
}

/**
 * Checks if a given phone number is valid and can be dialed.
 */
export function isValidPhoneNumber(rawPhone?: string | null): boolean {
  return normalizePhoneNumber(rawPhone) !== null;
}

/**
 * Safely masks or formats a phone number for display if needed.
 * Displays only the country code and last 4 digits (e.g., "+91 •••• 12345").
 */
export function maskPhoneNumber(rawPhone?: string | null): string {
  const normalized = normalizePhoneNumber(rawPhone);
  if (!normalized) {
    return 'Unavailable';
  }

  if (normalized.length <= 6) {
    return normalized;
  }

  const lastFour = normalized.slice(-4);
  const prefix = normalized.startsWith('+') ? normalized.slice(0, 3) : '';
  return prefix ? `${prefix} •••• ${lastFour}` : `•••• ${lastFour}`;
}
