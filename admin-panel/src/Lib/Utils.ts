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

// format 24h "HH:mm" or "HH:mm:ss" string to 12-hour time
export function formatTime12h(timeStr?: string | null): string {
  if (!timeStr) return ''
  const match = timeStr.trim().match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (!match) return timeStr
  const hours24 = Number(match[1])
  const minutes = match[2]
  if (hours24 < 0 || hours24 > 23) return timeStr
  const period = hours24 >= 12 ? 'PM' : 'AM'
  const hours12 = hours24 % 12 || 12
  return `${String(hours12).padStart(2, '0')}:${minutes} ${period}`
}

