import React from 'react'
import {
  Inbox,
  ArrowRight,
  Truck,
  UserCheck,
  RefreshCw,
  ChevronRight,
  Calendar,
} from 'lucide-react'
import type { Order } from '@/Features/Orders/Types'

interface OrdersTableProps {
  orders: Order[]
  isLoading: boolean
  onSelectOrder: (order: Order) => void
  onAcceptOrder: (order: Order) => void
  onRejectOrder: (order: Order) => void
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

import { getVehicleCardLabel } from '../Utils/OrderFormatters'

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
      {orders.map((order) => {
        const isReceived = order.status === 'RECEIVED'
        const isAccepted = order.status === 'ACCEPTED'
        const isAssigned = order.status === 'ASSIGNED'
        const isRejected = order.status === 'REJECTED'
        const urgent = isTodayOrPast(order.scheduledDate) && (isReceived || isAccepted)

        return (
          <div
            key={order.id}
            data-testid={`order-card-${order.id}`}
            onClick={() => onSelectOrder(order)}
            className="w-full bg-surface border border-border hover:border-primary/40 hover:shadow-md rounded-2xl p-5 sm:p-6 transition-all cursor-pointer flex flex-col xl:flex-row xl:items-center justify-between gap-5 group"
          >
            {/* Grid of Essential Order Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 flex-1 items-center">
              {/* 1. Order Code, Status & Client */}
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                    {order.orderCode}
                  </span>
                  {urgent && (
                    <span
                      className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0"
                      title="Urgent: Scheduled Today"
                    />
                  )}
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border uppercase tracking-wider ${
                      order.source === 'PHONE_WHATSAPP'
                        ? 'bg-purple-50 text-primary border-purple-200'
                        : 'bg-blue-50 text-blue-700 border-blue-200'
                    }`}
                  >
                    {order.source === 'PHONE_WHATSAPP' ? 'Phone Order' : 'Portal'}
                  </span>
                  {isReceived && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 uppercase tracking-wider">
                      New
                    </span>
                  )}
                  {isAccepted && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 uppercase tracking-wider">
                      Confirmed
                    </span>
                  )}
                  {isAssigned && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 text-blue-700 border border-blue-200 uppercase tracking-wider">
                      Assigned
                    </span>
                  )}
                  {isRejected && (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold bg-gray-100 text-gray-600 border border-gray-200 uppercase tracking-wider">
                      Declined
                    </span>
                  )}
                </div>

                <div
                  className="font-bold text-text text-base group-hover:text-primary transition-colors mt-2 truncate"
                  title={order.companyName}
                >
                  {order.companyName}
                </div>

                <span className="text-text-muted text-xs block mt-0.5">
                  Client ID: {order.companyId || '—'}
                </span>
              </div>

              {/* 2. Route Details */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Trip Route
                </span>
                <div className="flex items-center gap-1.5 text-xs text-text font-semibold mt-1">
                  <span className="truncate max-w-[130px]" title={order.pickupAddress}>
                    {getShortAddress(order.pickupAddress)}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-text-muted shrink-0" />
                  <span className="truncate max-w-[130px]" title={order.dropAddress}>
                    {getShortAddress(order.dropAddress)}
                  </span>
                </div>
                <span className="text-[11px] text-text-muted block mt-1 font-medium">
                  {order.distanceKm} km • ~{order.etaMinutes} mins
                </span>
              </div>

              {/* 3. Vehicle Specification */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Vehicle
                </span>
                <div className="flex items-center gap-1.5 text-xs font-semibold text-text mt-1">
                  <Truck className="w-3.5 h-3.5 text-primary shrink-0" />
                  <span className="truncate max-w-[220px]" title={getVehicleCardLabel(order)}>
                    {getVehicleCardLabel(order)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-text-muted mt-1 flex-wrap">
                  <span className="font-medium bg-gray-100 px-1.5 py-0.5 rounded border border-gray-200">
                    {order.gearType === 'AUTOMATIC' || order.automatic ? 'Auto' : 'Manual'}
                  </span>
                  {(order.fuelType === 'ELECTRIC' || order.isElectric) && (
                    <span className="font-semibold bg-emerald-50 text-emerald-700 px-1.5 py-0.5 rounded border border-emerald-200">
                      EV
                    </span>
                  )}
                  {order.fuelType && order.fuelType !== 'ELECTRIC' && order.fuelType !== 'FUEL' && (
                    <span className="font-medium bg-gray-100 px-1.5 py-0.5 rounded border border-gray-200 uppercase text-[10px]">
                      {order.fuelType}
                    </span>
                  )}
                  {order.vehicleNumber && !getVehicleCardLabel(order).includes(order.vehicleNumber) && (
                    <span className="font-mono text-text font-medium tracking-tight">
                      {order.vehicleNumber}
                    </span>
                  )}
                </div>
              </div>

              {/* 4. Schedule & Driver Assignment */}
              <div>
                <span className="text-[11px] font-semibold text-text-muted uppercase tracking-wider block">
                  Assignment & Schedule
                </span>
                {isAssigned && order.driverName ? (
                  <div className="mt-1">
                    <span className="text-xs font-semibold text-text block truncate" title={order.driverName}>
                      {order.driverName}
                    </span>
                    <span className="text-[11px] text-emerald-700 font-medium">Driver Assigned</span>
                  </div>
                ) : (
                  <div className="mt-1 flex items-center gap-1.5 text-xs text-text">
                    <Calendar className="w-3.5 h-3.5 text-text-muted shrink-0" />
                    <span>
                      {order.scheduledDate
                        ? new Date(order.scheduledDate).toLocaleDateString('en-IN', {
                            day: '2-digit',
                            month: 'short',
                          })
                        : '—'}
                      {order.scheduledTime ? ` • ${order.scheduledTime}` : ''}
                    </span>
                  </div>
                )}
                <span className="text-[11px] text-text-muted block mt-1">
                  Fare: {order.fare ? `₹${order.fare.toLocaleString('en-IN')}` : 'To be confirmed'}
                </span>
              </div>
            </div>

            {/* Action Buttons on the Right */}
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 shrink-0 pt-3 xl:pt-0 border-t xl:border-t-0 border-border">
              {/* If RECEIVED: Confirm Fare + Decline */}
              {isReceived && (
                <>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onAcceptOrder(order)
                    }}
                    className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer"
                  >
                    Approve Request
                  </button>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation()
                      onRejectOrder(order)
                    }}
                    className="px-3 py-2 rounded-xl text-xs font-medium text-rose-700 hover:bg-rose-50 border border-rose-200 transition-colors cursor-pointer"
                  >
                    Decline
                  </button>
                </>
              )}

              {/* If ACCEPTED: Assign Driver */}
              {isAccepted && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onDispatchOrder(order)
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold bg-primary hover:bg-primary-hover text-white shadow-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Assign Driver
                </button>
              )}

              {/* If ASSIGNED: Show driver name + Reassign */}
              {isAssigned && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onReassignDriver(order)
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-medium text-primary hover:bg-purple-50 border border-purple-200 transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Reassign
                </button>
              )}

              {/* Arrow Button that triggers opening Details Drawer */}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectOrder(order)
                }}
                className="p-2 rounded-xl text-text-muted hover:text-primary hover:bg-purple-50 transition-colors cursor-pointer ml-1"
                title="View Details"
                aria-label={`View details for ${order.orderCode}`}
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
