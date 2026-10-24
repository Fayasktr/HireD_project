import type { Driver } from '@/Features/Drivers/Types'

export function normalizeVehicleCategory(v?: string | null): string {
  if (!v) return ''
  const lower = v.toLowerCase().trim()
  if (lower.includes('traveller')) return 'Traveller'
  if (lower.includes('pickup')) return 'Pickup'
  if (lower.includes('van') || lower.includes('shuttle')) return 'Van'
  if (
    lower.includes('car') ||
    lower.includes('sedan') ||
    lower.includes('suv') ||
    lower.includes('muv') ||
    lower.includes('hatch') ||
    lower.includes('compact') ||
    lower.includes('lux') ||
    lower.includes('premium')
  ) {
    return 'Car'
  }
  return v.trim()
}

export function isVehicleTypeMatching(
  driverVehicleType?: string | null,
  tripVehicleType?: string | null
): boolean {
  if (!driverVehicleType || !tripVehicleType) return false
  const d = driverVehicleType.toLowerCase().trim()
  const t = tripVehicleType.toLowerCase().trim()

  if (d === t) return true

  // Specific fleet type filters in Directory/Roster
  if (t === 'sedan') return d.includes('sedan')
  if (t === 'suv' || t === 'suv_xl') return d.includes('suv') || d.includes('muv')
  if (t === 'van' || t === 'commercial van/shuttle') return d.includes('van') || d.includes('shuttle')
  if (t === 'pickup') return d.includes('pickup')
  if (t === 'traveller') return d.includes('traveller')

  // Broad Trip categories (Car, Pickup, Van, Traveller)
  if (t === 'car') {
    return (
      d.includes('car') ||
      d.includes('sedan') ||
      d.includes('suv') ||
      d.includes('muv') ||
      d.includes('hatch') ||
      d.includes('compact') ||
      d.includes('lux')
    )
  }

  const normDriver = normalizeVehicleCategory(driverVehicleType)
  const normTrip = normalizeVehicleCategory(tripVehicleType)
  return normDriver.toLowerCase() === normTrip.toLowerCase()
}

export interface EligibilityEvaluation {
  isEligible: boolean
  isVehicleMatch: boolean
  isCalendarAvailable: boolean
  isSlotFree: boolean
  isActiveStatus: boolean
  conflictReasons: string[]
}

export function evaluateDriverEligibility(
  driver: Driver,
  trip: {
    scheduledDatetime?: string
    vehicleType: string
    driverId?: string | null
    id?: string
  }
): EligibilityEvaluation {
  const reasons: string[] = []

  // 1. Status Check (Must be ACTIVE)
  const isActiveStatus = driver.status === 'ACTIVE'
  if (!isActiveStatus) {
    reasons.push(`Account status is ${driver.status} (only ACTIVE drivers can be assigned)`)
  }

  // 2. Vehicle Category Match
  const isVehicleMatch = isVehicleTypeMatching(driver.vehicleType, trip.vehicleType)
  if (!isVehicleMatch) {
    reasons.push(
      `Vehicle mismatch: Driver operates ${driver.vehicleType || 'Unassigned'} (Trip requires ${trip.vehicleType})`
    )
  }

  // 3. Calendar Availability (Advance Planned Leave)
  const tripDate = trip.scheduledDatetime ? trip.scheduledDatetime.slice(0, 10) : ''
  const isCalendarAvailable = Boolean(
    !tripDate || !driver.unavailableDates || !driver.unavailableDates.includes(tripDate)
  )
  if (!isCalendarAvailable) {
    reasons.push(`Driver marked calendar as UNAVAILABLE on ${tripDate}`)
  }

  // 4. Schedule / Overlap Conflict (No other trip at date/time)
  // If the driver is the one currently assigned to this trip, they don't conflict with their own trip
  const isCurrentDriverOnThisTrip = Boolean(trip.driverId && driver.id === trip.driverId)
  const isSlotFree = Boolean(
    !tripDate ||
      !driver.tripAssignedDates ||
      isCurrentDriverOnThisTrip ||
      !driver.tripAssignedDates.includes(tripDate)
  )
  if (!isSlotFree) {
    reasons.push(`Driver already has another trip booking on ${tripDate}`)
  }

  const isEligible = isActiveStatus && isVehicleMatch && isCalendarAvailable && isSlotFree

  return {
    isEligible,
    isVehicleMatch,
    isCalendarAvailable,
    isSlotFree,
    isActiveStatus,
    conflictReasons: reasons,
  }
}

export function filterEligibleDrivers(
  drivers: Driver[],
  trip: {
    scheduledDatetime?: string
    vehicleType: string
    driverId?: string | null
    id?: string
  }
): Driver[] {
  return drivers.filter((driver) => evaluateDriverEligibility(driver, trip).isEligible)
}
