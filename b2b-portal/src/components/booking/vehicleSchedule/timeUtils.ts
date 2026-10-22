/**
 * Pure utility functions for schedule time parsing, local timezone conversion,
 * and date display formatting.
 * Single Responsibility: Date & Time conversions.
 */

export interface FormattedTimeResult {
  hours12: string;
  minutes: string;
  time12: string;
  meridiem: 'AM' | 'PM';
  time24: string;
  formatted: string;
}

/**
 * Converts any time source (ISO timestamp or "HH:mm" string) to local hours and minutes.
 * - ISO string: uses Date object to correctly transform UTC into the browser's local timezone.
 * - "HH:mm" string: parsed directly as local time.
 */
export function parseTimeToLocal(timeOrIso?: string): { hours: number; minutes: number } {
  if (!timeOrIso) return { hours: 0, minutes: 0 };

  // ISO timestamp (e.g. "2026-10-23T10:50:00.000Z")
  if (timeOrIso.includes('T')) {
    try {
      const d = new Date(timeOrIso);
      if (!isNaN(d.getTime())) {
        return { hours: d.getHours(), minutes: d.getMinutes() };
      }
    } catch {
      // fallback
    }
  }

  // Plain "HH:mm" string (e.g. "04:20")
  if (timeOrIso.includes(':')) {
    const parts = timeOrIso.trim().split(':');
    const h = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10);
    if (!isNaN(h) && !isNaN(m)) {
      return { hours: h, minutes: m };
    }
  }

  try {
    const d = new Date(timeOrIso);
    if (!isNaN(d.getTime())) {
      return { hours: d.getHours(), minutes: d.getMinutes() };
    }
  } catch {
    // fallback
  }

  return { hours: 0, minutes: 0 };
}

/**
 * Formats any time source into 12-hour format with explicit AM/PM.
 */
export function format12HourTime(timeOrIso?: string): FormattedTimeResult {
  if (!timeOrIso) {
    return {
      hours12: '--',
      minutes: '--',
      time12: '--:--',
      meridiem: 'AM',
      time24: '--:--',
      formatted: '--:--',
    };
  }

  const { hours, minutes } = parseTimeToLocal(timeOrIso);
  const meridiem: 'AM' | 'PM' = hours >= 12 ? 'PM' : 'AM';
  const h12 = hours % 12 || 12;
  const padH12 = String(h12).padStart(2, '0');
  const padM = String(minutes).padStart(2, '0');
  const padH24 = String(hours).padStart(2, '0');

  return {
    hours12: padH12,
    minutes: padM,
    time12: `${padH12}:${padM}`,
    meridiem,
    time24: `${padH24}:${padM}`,
    formatted: `${padH12}:${padM} ${meridiem}`,
  };
}

/**
 * Format YYYY-MM-DD to a human-readable date (e.g., "Fri, 23 Oct 2026")
 */
export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '';
  try {
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const year = Number(parts[0]);
      const month = Number(parts[1]) - 1;
      const day = Number(parts[2]);
      const d = new Date(year, month, day);
      if (!isNaN(d.getTime())) {
        return d.toLocaleDateString('en-IN', {
          weekday: 'short',
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        });
      }
    }
  } catch {
    // fallback
  }
  return dateStr;
}
