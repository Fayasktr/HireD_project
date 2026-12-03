import React, { useMemo } from 'react'
import { Inbox } from 'lucide-react'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import type { Order } from '@/Features/Orders/Types'
import { OrderCard } from './OrderCard'

interface OrdersTableProps {
  orders: Order[]
  isLoading: boolean
  onSelectOrder: (order: Order) => void
  onAcceptOrder: (order: Order) => void
  onRejectOrder: (order: Order) => void
  onDispatchOrder: (order: Order) => void
  onReassignDriver: (order: Order) => void
}

export const OrdersTable: React.FC<OrdersTableProps> = ({
  orders,
  isLoading,
  onSelectOrder,
  onAcceptOrder,
  onRejectOrder,
  onDispatchOrder,
  onReassignDriver,
}) => {
  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const regionMap = useMemo(() => {
    const map = new Map<string, string>()
    for (const r of regionsData?.items ?? []) {
      map.set(r.id, r.name)
    }
    return map
  }, [regionsData?.items])

  if (isLoading && orders.length === 0) {
    return (
      <div className="py-20 text-center bg-surface border border-border rounded-2xl">
        <div className="inline-block animate-spin w-9 h-9 border-3 border-primary border-t-transparent rounded-full mb-4" />
        <p className="text-sm font-medium text-text-muted">Loading orders...</p>
      </div>
    )
  }

  if (orders.length === 0) {
    return (
      <div className="py-20 text-center bg-surface border border-border rounded-2xl">
        <Inbox className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-text">No Orders Found</h3>
        <p className="text-sm text-text-muted mt-1 max-w-sm mx-auto">
          No orders match your selected filters. Incoming booking requests will appear here once submitted.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4" data-testid="orders-list">
      {orders.map((order) => (
        <OrderCard
          key={order.id}
          order={order}
          regionLabel={order.pickupRegionId ? regionMap.get(order.pickupRegionId) : undefined}
          onSelectOrder={onSelectOrder}
          onAcceptOrder={onAcceptOrder}
          onRejectOrder={onRejectOrder}
          onDispatchOrder={onDispatchOrder}
          onReassignDriver={onReassignDriver}
        />
      ))}
    </div>
  )
}
