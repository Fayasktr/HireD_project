/**
 * Company Name Resolution Utility
 * File: companyName.ts
 *
 * Implements authoritative company name resolution and type-safe fallback strategy:
 * - If companyName is a non-empty string, returns its trimmed value.
 * - If companyName is missing, null, undefined, empty, or whitespace-only, returns 'HireD Partner'.
 * - Never returns a hardcoded production company name as a fallback.
 */

export const DEFAULT_COMPANY_NAME = 'HireD Partner';

/**
 * Resolves the display company name according to enterprise rules.
 *
 * @param companyName - The raw company name from API response, auth state, or props
 * @returns The trimmed company name or 'HireD Partner' if empty/unspecified
 */
export function resolveCompanyName(companyName?: string | null): string {
  if (typeof companyName === 'string' && companyName.trim().length > 0) {
    return companyName.trim();
  }
  return DEFAULT_COMPANY_NAME;
}
