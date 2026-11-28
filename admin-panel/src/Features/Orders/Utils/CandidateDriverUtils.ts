import type { DriverSuggestion, Order } from '@/Features/Orders/Types'

export function resolveOrderScheduledAtIso(
  order: Pick<Order, 'scheduledAt' | 'scheduledDate' | 'scheduledTime'>
): string | undefined {
  if (order.scheduledAt) return order.scheduledAt
  if (order.scheduledDate) {
    const time = order.scheduledTime || '09:00'
    const parsed = new Date(`${order.scheduledDate}T${time}:00.000Z`)
    if (!Number.isNaN(parsed.getTime())) return parsed.toISOString()
  }
  return undefined
}

export function getDriverAvailabilityBadgeMeta(driver: DriverSuggestion): {
  label: string
  variant: 'success' | 'warning' | 'danger' | 'default'
  description?: string
} {
  const status = driver.availabilityStatus ?? 'AVAILABLE'
  if (status === 'BUSY') {
    const tripLabel = driver.conflictTrip?.code ? ` (${driver.conflictTrip.code})` : ''
    return {
      label: driver.availabilityLabel || 'Busy',
      variant: 'danger',
      description: `Conflicting trip${tripLabel} within 3h window`,
    }
  }
  if (status === 'PENDING_LEAVE') {
    return {
      label: driver.availabilityLabel || 'Pending Leave',
      variant: 'warning',
      description: 'Has a pending leave request for this date',
    }
  }
  if (status === 'UNMARKED') {
    return {
      label: driver.availabilityLabel || 'Unmarked',
      variant: 'warning',
      description: 'Availability not marked; requires override confirmation',
    }
  }
  return {
    label: driver.availabilityLabel || 'Available',
    variant: 'success',
  }
}
