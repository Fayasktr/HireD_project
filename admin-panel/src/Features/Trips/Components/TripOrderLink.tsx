import { Link } from 'react-router-dom'
import { ORDERS } from '@/Lib/Constants'
import type { Trip } from '@/Features/Trips/Types'

export function TripOrderLink({ trip, canViewOrders }: { trip: Trip; canViewOrders: boolean }) {
  const orderId = trip.orderId ?? trip.recoveryOrderId
  const badgeClass = 'rounded-md border border-border bg-page px-2 py-0.5 font-mono text-xs font-semibold'

  if (orderId && canViewOrders) {
    return (
      <Link
        to={`${ORDERS}?orderId=${encodeURIComponent(orderId)}`}
        className={`${badgeClass} text-primary underline underline-offset-2 hover:bg-surface`}
      >
        {trip.orderCode ? `Order ${trip.orderCode}` : 'View linked order'}
      </Link>
    )
  }

  return trip.orderCode ? <span className={`${badgeClass} text-text-muted`}>Order {trip.orderCode}</span> : null
}
