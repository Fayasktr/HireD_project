/**
 * Trip History — Domain utilities & calculation helpers.
 * Adheres to SRP: Extracts business calculations and formatting from UI presentation components.
 */
import type { TripExpense } from './tripHistoryTypes';

/**
 * Formats a numeric value into INR currency representation (₹X,XXX.XX)
 */
export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

/**
 * Extracts approximate kilometers from routeBadge or returns a sensible default.
 */
export function getApproxKilometers(routeBadge?: string): string {
  if (routeBadge) {
    const match = routeBadge.match(/([\d.]+\s*km)/i);
    if (match) return `${match[1]} approx`;
  }
  return '25.0 km approx';
}

/**
 * Standardizes extraction of start time from origin.
 */
export function getStartTime(origin: { time?: string; label: string }): string {
  if (origin.time) return `${origin.time} HRS`;
  const match = origin.label.match(/\((\d{1,2}:\d{2})\)/);
  if (match) return `${match[1]} HRS`;
  return '14:22 HRS';
}

/**
 * Standardizes extraction of end time from destination.
 */
export function getEndTime(destination: { time?: string; label: string }): string {
  if (destination.time) return `${destination.time} HRS`;
  const match = destination.label.match(/\((\d{1,2}:\d{2})\)/);
  if (match) return `${match[1]} HRS`;
  return '15:14 HRS';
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
  const incidentalExpenses = expenses.filter(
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
