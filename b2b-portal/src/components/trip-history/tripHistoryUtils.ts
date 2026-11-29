/**
 * Trip History — Domain utilities & calculation helpers.
 * Adheres to SRP: Extracts business calculations and formatting from UI presentation components.
 */
import type { TripExpense } from './tripHistoryTypes';

/**
 * Formats a numeric value into INR currency representation (₹X,XXX.XX)
 */
export function formatINR(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) return '₹0.00';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Formats duration in minutes (<60m -> "26 mins", >=60m -> "2h 15m" or "2h").
 */
export function formatDurationMinutes(minutes?: number | null): string {
  if (minutes === null || minutes === undefined || isNaN(minutes) || minutes <= 0) {
    return '—';
  }
  const rounded = Math.round(minutes);
  if (rounded < 60) {
    return `${rounded} mins`;
  }
  const hours = Math.floor(rounded / 60);
  const remMins = rounded % 60;
  return remMins > 0 ? `${hours}h ${remMins}m` : `${hours}h`;
}

/**
 * Extracts approximate kilometers from routeBadge or returns '—' when not available.
 */
export function getApproxKilometers(routeBadge?: string): string {
  if (routeBadge) {
    const match = routeBadge.match(/([\d.]+\s*km)/i);
    if (match) return `${match[1]}`;
  }
  return '—';
}

/**
 * Standardizes extraction of start time from origin or returns '—'.
 */
export function getStartTime(origin?: { time?: string; label?: string }): string {
  if (!origin) return '—';
  if (origin.time) return `${origin.time} HRS`;
  if (origin.label) {
    const match = origin.label.match(/\((\d{1,2}:\d{2})\)/);
    if (match) return `${match[1]} HRS`;
  }
  return '—';
}

/**
 * Standardizes extraction of end time from destination or calculates from origin + duration, or returns '—'.
 */
export function getEndTime(
  destination?: { time?: string; label?: string },
  origin?: { time?: string; label?: string },
  duration?: string
): string {
  if (destination?.time) return `${destination.time} HRS`;
  if (destination?.label) {
    const match = destination.label.match(/\((\d{1,2}:\d{2})\)/);
    if (match) return `${match[1]} HRS`;
  }
  // Fallback: calculate end time from origin start time + duration
  const startTime = origin?.time || origin?.label?.match(/\((\d{1,2}:\d{2})\)/)?.[1];
  if (startTime && duration) {
    const durMatch = duration.match(/(\d+)\s*mins?/i);
    const durMins = durMatch ? parseInt(durMatch[1], 10) : 0;
    const parts = startTime.split(':').map(Number);
    if (parts.length >= 2 && !isNaN(parts[0]) && !isNaN(parts[1]) && durMins > 0) {
      const totalMins = parts[0] * 60 + parts[1] + durMins;
      const endH = Math.floor(totalMins / 60) % 24;
      const endM = totalMins % 60;
      return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')} HRS`;
    }
  }
  return '—';
}

/**
 * Filters out base fares / shift rates and calculates incidental trip expenses.
 */
export function calculateIncidentalExpenses(
  expenses: TripExpense[] = [],
  fareTotal: number = 0,
  fareBase: number = 0
): {
  incidentalExpenses: TripExpense[];
  totalAmount: number;
} {
  const incidentalExpenses = (expenses || []).filter(
    (e) =>
      !e.label.toLowerCase().includes('base fare') &&
      !e.label.toLowerCase().includes('base rate') &&
      !e.label.toLowerCase().includes('shift rate') &&
      !e.label.toLowerCase().includes('chauffeur shift')
  );

  const calculatedTotal = incidentalExpenses.reduce(
    (acc, curr) => acc + curr.amount,
    0
  );

  const totalAmount =
    calculatedTotal > 0
      ? calculatedTotal
      : fareTotal > fareBase
      ? fareTotal - fareBase
      : 0;

  return {
    incidentalExpenses,
    totalAmount,
  };
}
