export type ClassValue = string | number | boolean | undefined | null

export function cn(...classes: ClassValue[]): string {
  return classes.filter(Boolean).join(' ')
}

/**
 * Formats delay minutes into a human-readable string.
 * Converts to hours if the delay is 60 minutes or above (e.g. 60 -> "1h", 242 -> "4h 2m", 65 -> "1h 5m").
 */
export function formatDelayTime(delayMinutes?: number | null): string {
  const mins = Math.max(0, Number(delayMinutes) || 0)
  if (mins >= 60) {
    const hours = Math.floor(mins / 60)
    const remainingMins = mins % 60
    return remainingMins > 0 ? `${hours}h ${remainingMins}m` : `${hours}h`
  }
  return `${mins}m`
}

