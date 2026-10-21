import React from 'react'
import {
  Inbox,
  ArrowRight,
  Truck,
  UserCheck,
  RefreshCw,
  ChevronRight,
} from 'lucide-react'
import type { Order } from '@/Features/Orders/Types/Index'

interface OrdersTableProps {
  orders: Order[]
  isLoading: boolean
  onSelectOrder: (order: Order) => void
  onAcceptOrder: (order: Order) => void
  onRejectOrder: (order: Order) => void
  onAdjustFare?: (order: Order) => void
  onDispatchOrder: (order: Order) => void
  onReassignDriver: (order: Order) => void
}

function isTodayOrPast(dateStr: string): boolean {
  try {
    const target = new Date(dateStr)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return target <= today
  } catch {
    return false
  }
}

function getShortAddress(addr: string): string {
  if (!addr) return '—'
  const first = addr.split(',')[0].trim()
  return first.length > 24 ? `${first.slice(0, 24)}...` : first
}

function formatVehicleLabel(vehicle: string): string {
  const map: Record<string, string> = {
    SUV_MUV: 'SUV / MUV',
    LUXURY_PREMIUM: 'Luxury / Premium',
    SEDAN: 'Sedan',
    HATCHBACK_COMPACT: 'Hatchback / Compact',
  }
  return map[vehicle] || vehicle.replace(/_/g, ' ')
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
  if (isLoading && orders.length === 0) {
    return (
      <div className="py-20 text-center">
        <div className="inline-block animate-spin w-9 h-9 border-3 border-indigo-600 border-t-transparent rounded-full mb-4" />
        <p className="text-sm font-medium text-text-muted">Loading orders...</p>
      </div>
    )
  }

  if (orders.length === 0) {
    return (
      <div className="py-20 text-center">
        <Inbox className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-text">No Orders Found</h3>
        <p className="text-sm text-text-muted mt-1 max-w-sm mx-auto">
          No orders match your selected filters. Create a new phone order or adjust the filter tabs.
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm border-collapse min-w-[760px]">
        <thead>
          <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-text-muted bg-gray-50/70">
            <th className="py-3.5 px-6">ORDER & CLIENT</th>
            <th className="py-3.5 px-6">ROUTE</th>
            <th className="py-3.5 px-6">VEHICLE</th>
            <th className="py-3.5 px-6">STATUS</th>
            <th className="py-3.5 px-6 text-right">ACTION</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {orders.map((order) => {
            const isReceived = order.status === 'RECEIVED'
            const isAccepted = order.status === 'ACCEPTED'
            const isAssigned = order.status === 'ASSIGNED'
            const isRejected = order.status === 'REJECTED'
            const urgent = isTodayOrPast(order.scheduledDate) && (isReceived || isAccepted)

            return (
              <tr
                key={order.id}
                className="hover:bg-indigo-50/15 transition-colors group"
              >
                {/* 1. ORDER & CLIENT */}
                <td className="py-4 px-6">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-text text-sm tracking-tight">
                      {order.orderCode}
                    </span>
                    {urgent && (
                      <span
                        className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0"
                        title="Urgent: Scheduled Today"
                      />
                    )}
                    <span
                      className={`text-[10px] font-medium px-1.5 py-0.5 rounded ${
                        order.source === 'PHONE_WHATSAPP'
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-blue-50 text-blue-700 border border-blue-200'
                      }`}
                    >
                      {order.source === 'PHONE_WHATSAPP' ? 'Phone' : 'Portal'}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-text-muted mt-1 truncate max-w-[220px]" title={order.companyName}>
                    {order.companyName}
                  </div>
                </td>

                {/* 2. ROUTE */}
                <td className="py-4 px-6">
                  <div className="flex items-center gap-1.5 text-xs text-text font-semibold">
                    <span>{getShortAddress(order.pickupAddress)}</span>
                    <ArrowRight className="w-3 h-3 text-gray-400 shrink-0" />
                    <span>{getShortAddress(order.dropAddress)}</span>
                  </div>
                  <div className="text-[11px] text-text-muted mt-1">
                    {order.distanceKm} km • ~{order.etaMinutes} mins
                  </div>
                </td>

                {/* 3. VEHICLE */}
                <td className="py-4 px-6 whitespace-nowrap">
                  <div className="flex flex-col gap-1 items-start">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-900 bg-gray-100 px-2.5 py-1 rounded-lg">
                      <Truck className="w-3.5 h-3.5 text-gray-500 shrink-0" />
                      <span>{formatVehicleLabel(order.vehicleNeeded)}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-text-muted">
                      <span className="font-medium bg-gray-50 px-1.5 py-0.5 rounded border border-gray-200">
                        {order.gearType === 'AUTOMATIC' || order.automatic ? 'Auto' : 'Manual'}
                      </span>
                      {(order.fuelType === 'ELECTRIC' || order.isElectric) && (
                        <span className="font-semibold bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200">
                          EV
                        </span>
                      )}
                      {order.vehicleNumber && (
                        <span className="font-mono text-gray-600 font-medium tracking-tight">
                          {order.vehicleNumber}
                        </span>
                      )}
                    </div>
                  </div>
                </td>

                {/* 4. STATUS */}
                <td className="py-4 px-6 whitespace-nowrap">
                  {isReceived && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
                      New
                    </span>
                  )}
                  {isAccepted && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      Confirmed
                    </span>
                  )}
                  {isAssigned && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
                      Assigned
                    </span>
                  )}
                  {isRejected && (
                    <span className="inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold bg-gray-100 text-gray-600 border border-gray-200">
                      Declined
                    </span>
                  )}
                </td>

                {/* 5. ACTION & ARROW BUTTON */}
                <td className="py-4 px-6 text-right whitespace-nowrap">
                  <div className="flex items-center justify-end gap-2">
                    {/* If RECEIVED: Confirm Fare + Decline */}
                    {isReceived && (
                      <>
                        <button
                          type="button"
                          onClick={() => onAcceptOrder(order)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                        >
                          Confirm Fare
                        </button>
                        <button
                          type="button"
                          onClick={() => onRejectOrder(order)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                        >
                          Decline
                        </button>
                      </>
                    )}

                    {/* If ACCEPTED: Assign Driver */}
                    {isAccepted && (
                      <button
                        type="button"
                        onClick={() => onDispatchOrder(order)}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Assign Driver
                      </button>
                    )}

                    {/* If ASSIGNED: Show driver name + Reassign */}
                    {isAssigned && (
                      <div className="flex items-center gap-2">
                        {order.driverName && (
                          <span className="text-xs text-text-muted font-medium truncate max-w-[120px]" title={order.driverName}>
                            {order.driverName}
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => onReassignDriver(order)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-medium text-indigo-700 hover:bg-indigo-50 border border-indigo-200 transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <RefreshCw className="w-3 h-3" />
                          Reassign
                        </button>
                      </div>
                    )}

                    {/* Arrow Button that triggers opening Details Drawer */}
                    <button
                      type="button"
                      onClick={() => onSelectOrder(order)}
                      className="p-1.5 rounded-lg text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 active:bg-indigo-100 transition-colors cursor-pointer ml-1"
                      title="View Details"
                      aria-label={`View details for ${order.orderCode}`}
                    >
                      <ChevronRight className="w-5 h-5" />
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
