/**
 * Pure spending and currency formatting utilities
 * No React or DOM dependencies for complete testability and Dependency Inversion.
 */

/**
 * Formats a currency value into Indian Rupee locale string with ₹ symbol.
 */
export function formatCurrencyINR(val: number): string {
  if (typeof val !== 'number' || isNaN(val)) return '₹0';
  return `₹${val.toLocaleString('en-IN')}`;
}

/**
 * Formats a currency value for SVG chart axes (e.g. ₹10k, ₹1.5L, ₹1.2Cr).
 */
export function formatCurrencyAxis(val: number): string {
  if (typeof val !== 'number' || isNaN(val)) return '₹0';
  if (val >= 10000000) return `₹${(val / 10000000).toFixed(1)}Cr`;
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${Math.round(val / 1000)}k`;
  return `₹${val}`;
}

/**
 * Formats a number count with comma separators.
 */
export function formatNumberINR(val: number): string {
  if (typeof val !== 'number' || isNaN(val)) return '0';
  return val.toLocaleString('en-IN');
}

/**
 * Formats a date or date-range string into Day-Month-Year (DD-MM-YYYY) format.
 * Examples:
 * - "2026-01-01 to 2026-12-31" => "01-01-2026 to 31-12-2026"
 * - "2026-10-27" => "27-10-2026"
 * - "2026-10-27T00:00:00.000Z" => "27-10-2026"
 */
export function formatDayMonthYear(dateStr: string): string {
  if (!dateStr) return '';

  if (dateStr.includes(' to ')) {
    return dateStr
      .split(' to ')
      .map((part) => formatDayMonthYear(part.trim()))
      .join(' to ');
  }

  if (dateStr.includes(' - ') && /^\d{4}/.test(dateStr)) {
    return dateStr
      .split(' - ')
      .map((part) => formatDayMonthYear(part.trim()))
      .join(' - ');
  }

  const isoMatch = dateStr.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, yyyy, mm, dd] = isoMatch;
    return `${dd}-${mm}-${yyyy}`;
  }

  const parsed = new Date(dateStr);
  if (!isNaN(parsed.getTime())) {
    const dd = String(parsed.getDate()).padStart(2, '0');
    const mm = String(parsed.getMonth() + 1).padStart(2, '0');
    const yyyy = parsed.getFullYear();
    return `${dd}-${mm}-${yyyy}`;
  }

  return dateStr;
}
