import type { Order } from '@/Features/Orders/Types'

export function formatVehicleLabel(vehicle?: string | null): string {
  if (!vehicle || vehicle === '—') return '—'
  const map: Record<string, string> = {
    SUV_MUV: 'SUV / MUV',
    LUXURY_PREMIUM: 'Luxury / Premium',
    SEDAN: 'Sedan',
    HATCHBACK_COMPACT: 'Hatchback / Compact',
    CAR: 'Car',
    car: 'Car',
    Car: 'Car',
    VAN: 'Van',
    van: 'Van',
    Van: 'Van',
    PICKUP: 'Pickup',
    pickup: 'Pickup',
    Pickup: 'Pickup',
    TRAVELLER: 'Traveller',
    traveller: 'Traveller',
    Traveller: 'Traveller',
    SUV: 'SUV',
    suv: 'SUV',
  }
  if (map[vehicle]) return map[vehicle]
  return vehicle
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}

export function getVehicleCardLabel(order: Order): string {
  const vehicleNumber = order.vehicle?.vehicleNumber || order.vehicleNumber
  const makeAndModel = order.vehicle?.makeAndModel || order.makeAndModel

  if (vehicleNumber && makeAndModel) {
    return `${vehicleNumber} - ${makeAndModel}`
  }
  if (vehicleNumber) {
    return vehicleNumber
  }
  if (makeAndModel) {
    return makeAndModel
  }
  return formatVehicleLabel(order.vehicleNeeded)
}

export function formatDuration(minutes?: number): string {
  if (!minutes || minutes <= 0) return ''
  if (minutes < 60) return `~${minutes} mins`
  const hours = Math.floor(minutes / 60)
  const remainingMins = minutes % 60
  return remainingMins > 0 ? `~${hours}h ${remainingMins}m` : `~${hours}h`
}

export function formatOrderCategory(category?: string | null): string {
  if (!category) return ''
  const map: Record<string, string> = {
    DELIVERY: 'Delivery',
    RETURN: 'Return',
    VEHICLE_CHANGE: 'Vehicle Change',
    OTHER_WORKS: 'Other Works',
    B2C: 'B2C',
  }
  if (map[category]) return map[category]
  return category
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
}
