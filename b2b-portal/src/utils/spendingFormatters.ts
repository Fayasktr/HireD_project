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
