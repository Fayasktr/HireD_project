/**
 * Date formatting utilities following Single Responsibility Principle.
 * Formats dates consistently across the portal in day/month/year (DD/MM/YYYY) format.
 */

/**
 * Formats a date string (ISO or YYYY-MM-DD) or Date object into day/month/year format (DD/MM/YYYY).
 * e.g. "2026-10-22" -> "22/10/2026"
 */
export const formatDateDMY = (dateStrOrDate: string | Date | null | undefined): string => {
  if (!dateStrOrDate) return '';
  if (typeof dateStrOrDate === 'string') {
    const trimmed = dateStrOrDate.trim();
    // Fast path: matches YYYY-MM-DD or ISO timestamp without timezone drift
    const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const [, y, m, d] = isoMatch;
      return `${d}/${m}/${y}`;
    }
  }
  const date = typeof dateStrOrDate === 'string' ? new Date(dateStrOrDate) : dateStrOrDate;
  if (!date || isNaN(date.getTime())) return typeof dateStrOrDate === 'string' ? dateStrOrDate : '';
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const year = date.getFullYear();
  return `${day}/${month}/${year}`;
};

/**
 * Returns today's date formatted as YYYY-MM-DD for native HTML5 date input and API queries.
 */
export const getTodayDateString = (): string => new Date().toISOString().slice(0, 10);
