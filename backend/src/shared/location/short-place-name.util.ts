const PLUS_CODE_REGEX = /^[A-Z0-9]{4,8}\+[A-Z0-9]{2,4}$/i;
const PINCODE_ONLY_REGEX = /^\d{5,6}$/;
const NUMERIC_PREFIX_REGEX = /^(?:no\.?|plot|flat|door|house|#)?\s*\d+(?:[/-]\d+)*[a-z]?$/i;

const IGNORED_REGION_SUFFIXES = new Set([
  'india',
  'kerala',
  'karnataka',
  'tamil nadu',
  'maharashtra',
  'telangana',
  'andhra pradesh',
  'delhi',
  'new delhi',
  'gujarat',
  'rajasthan',
  'uttar pradesh',
  'west bengal',
  'goa',
  'puducherry',
]);

function stripPincode(token: string): string {
  return token.replace(/\b\d{6}\b/g, '').replace(/\s+/g, ' ').trim();
}

/**
 * Extracts a concise human-readable place name from a full formatted address.
 * Used as a zero-cost fallback when a structured short name was not supplied.
 */
export function extractShortPlaceName(address: string | null | undefined): string | null {
  if (!address) return null;
  const trimmed = address.trim();
  if (!trimmed) return null;

  const rawParts = trimmed
    .split(',')
    .map((part) => stripPincode(part.trim()))
    .filter(Boolean);

  if (rawParts.length === 0) return null;

  const meaningful = rawParts.filter((part) => {
    const normalized = part.toLowerCase();
    if (PLUS_CODE_REGEX.test(part)) return false;
    if (PINCODE_ONLY_REGEX.test(part)) return false;
    if (NUMERIC_PREFIX_REGEX.test(part)) return false;
    if (IGNORED_REGION_SUFFIXES.has(normalized)) return false;
    return true;
  });

  const selected = meaningful[0] ?? rawParts[0];
  return selected ? selected.slice(0, 150) : null;
}

/**
 * Builds a concise route summary label (e.g., "Kakkanad -> Edappally").
 */
export function buildRouteShortLabel(
  pickupAddress: string | null | undefined,
  dropAddress: string | null | undefined,
  pickupShortName?: string | null,
  dropShortName?: string | null,
): string | null {
  const from = pickupShortName?.trim() || extractShortPlaceName(pickupAddress);
  const to = dropShortName?.trim() || extractShortPlaceName(dropAddress);
  if (!from || !to) return null;
  return `${from} -> ${to}`.slice(0, 300);
}
