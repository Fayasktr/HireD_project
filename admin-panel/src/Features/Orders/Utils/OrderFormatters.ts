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
