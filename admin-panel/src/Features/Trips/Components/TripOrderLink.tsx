import { Link } from 'react-router-dom'
import { ORDERS } from '@/Lib/Constants'
import type { Trip } from '@/Features/Trips/Types'

export function TripOrderLink({ trip, canViewOrders }: { trip: Trip; canViewOrders: boolean }) {
  const orderId = trip.orderId ?? trip.recoveryOrderId
  const linkText = trip.orderCode ? `Order ${trip.orderCode}` : 'View linked order'

  if (orderId && canViewOrders) {
    return (
      <Link
        to={`${ORDERS}?orderId=${encodeURIComponent(orderId)}`}
        className="font-mono text-xs font-medium text-primary hover:text-primary-dark hover:underline underline-offset-2 transition-colors"
      >
        {linkText}
      </Link>
    )
  }

  return trip.orderCode ? (
    <span className="font-mono text-xs font-medium text-text-muted">Order {trip.orderCode}</span>
  ) : null
}
