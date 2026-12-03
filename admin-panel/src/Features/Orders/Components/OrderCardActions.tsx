import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import React from 'react'
import { UserCheck, RefreshCw } from 'lucide-react'
import type { Order } from '../Types'

interface OrderCardActionsProps {
  order: Order
  onAcceptOrder: (order: Order) => void
  onRejectOrder: (order: Order) => void
  onDispatchOrder: (order: Order) => void
  onReassignDriver: (order: Order) => void
}

export const OrderCardActions: React.FC<OrderCardActionsProps> = ({
  order,
  onAcceptOrder,
  onRejectOrder,
  onDispatchOrder,
  onReassignDriver,
}) => {
  const { can, hasRole } = usePermission()
  const isReceived = order.status === 'RECEIVED'
  const isCreditHeld = order.status === 'HELD_FOR_CREDIT_APPROVAL'
  const isAccepted = order.status === 'ACCEPTED'
  const isAssigned = order.status === 'ASSIGNED'

  if (!(isCreditHeld ? hasRole('ADMIN', 'SUPER_ADMIN') : can('orders:manage'))) return null

  if (isReceived || isCreditHeld) {
    return (
      <div className="flex items-center gap-2 w-full sm:w-auto">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onAcceptOrder(order)
          }}
          className="flex-1 sm:flex-initial px-4 py-2 rounded-xl text-xs font-semibold bg-[#6F2794] hover:bg-[#5C1E7D] text-white shadow-xs transition-colors cursor-pointer text-center whitespace-nowrap"
        >
          {isCreditHeld ? 'Approve (Credit Override)' : 'Approve Request'}
        </button>
        <button
          type="button"
          aria-label="Decline"
          onClick={(e) => {
            e.stopPropagation()
            onRejectOrder(order)
          }}
          className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer text-center whitespace-nowrap"
        >
          Decline<span className="hidden xl:inline"> Request</span>
        </button>
      </div>
    )
  }

  if (isAccepted) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onDispatchOrder(order)
        }}
        className="px-4 py-2 rounded-xl text-xs font-semibold bg-[#6F2794] hover:bg-[#5C1E7D] text-white shadow-xs transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
      >
        <UserCheck className="w-3.5 h-3.5" />
        Assign Driver
      </button>
    )
  }

  if (isAssigned) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation()
          onReassignDriver(order)
        }}
        className="px-3.5 py-2 rounded-xl text-xs font-medium text-primary hover:bg-purple-50 border border-purple-200 transition-colors cursor-pointer flex items-center gap-1.5 whitespace-nowrap"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Reassign
      </button>
    )
  }

  return null
}
