import React from 'react'
import { Building2, ChevronRight, MapPin } from 'lucide-react'
import type { Order } from '../Types'
import { OrderStatusBadge } from './OrderStatusBadge'
import { formatOrderCategory } from '../Utils/OrderFormatters'
import { OrderRoute } from './OrderRoute'
import { OrderVehicleDetails } from './OrderVehicleDetails'
import { OrderScheduleDetails } from './OrderScheduleDetails'
import { AssignedDriverSummary } from './AssignedDriverSummary'
import { OrderFinancialSummary } from './OrderFinancialSummary'
import { OrderCardActions } from './OrderCardActions'

interface OrderCardProps {
  order: Order
  regionLabel?: string
  onSelectOrder: (order: Order) => void
  onAcceptOrder: (order: Order) => void
  onRejectOrder: (order: Order) => void
  onDispatchOrder: (order: Order) => void
  onReassignDriver: (order: Order) => void
}

function isTodayOrPast(dateStr?: string | null): boolean {
  if (!dateStr) return false
  try {
    const target = new Date(dateStr)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    return target <= today
  } catch {
    return false
  }
}

export const OrderCard: React.FC<OrderCardProps> = ({
  order,
  regionLabel,
  onSelectOrder,
  onAcceptOrder,
  onRejectOrder,
  onDispatchOrder,
  onReassignDriver,
}) => {
  const isReceived = order.status === 'RECEIVED'
  const isAccepted = order.status === 'ACCEPTED'
  const isAssigned = order.status === 'ASSIGNED'
  const isRejected = order.status === 'REJECTED'
  const isCancelled = order.status === 'CANCELLED'
  const isCompleted = order.status === 'COMPLETED'
  const urgent = isTodayOrPast(order.scheduledDate) && (isReceived || isAccepted)

  const hasFinancial =
    isAccepted ||
    isAssigned ||
    isRejected ||
    isCancelled ||
    isCompleted ||
    (Boolean(order.fare || order.amount) && !isReceived)

  return (
    <div
      data-testid={`order-card-${order.id}`}
      onClick={() => onSelectOrder(order)}
      className="w-full bg-surface border border-border hover:border-[#C084FC]/70 hover:shadow-md rounded-2xl p-4 sm:p-5 transition-all cursor-pointer flex flex-col gap-3.5 sm:gap-4 group"
    >
      {/* ─────────────────────────────────────────────────────────────
          1. CARD HEADER
          - Order Code Pill (#ORD-...) + Urgent Indicator + Status Badge
          - Top-right timestamp removed as requested
          ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center gap-2 flex-wrap">
        {/* Order Code Pill */}
        <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF5FF] border border-[#E9D5FF] text-[#7E22CE] font-mono text-xs font-bold tracking-tight">
          <span className="w-1.5 h-1.5 rounded-full bg-[#9333EA] shrink-0" />
          <span className="text-[#9333EA]">#</span>
          <span>{order.orderCode}</span>
        </div>

        {urgent && (
          <span
            className="w-2 h-2 rounded-full bg-rose-500 animate-pulse shrink-0"
            title="Urgent: Scheduled Today"
          />
        )}

        {/* Status Badge */}
        <OrderStatusBadge status={order.status} />

        {/* Order Category Badge */}
        {order.category && (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-info-bg text-primary border border-info-border">
            {formatOrderCategory(order.category)}
          </span>
        )}
        {order.category === 'OTHER_WORKS' && order.workType && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
            {order.workType}
          </span>
        )}
        {(order.category === 'B2C' || order.entityType === 'B2C') && order.b2cType && (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-700 border border-slate-200">
            {order.b2cType === 'ROUND_TRIP' ? 'Round Trip' : 'One Way'}
          </span>
        )}
        {regionLabel && (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-page border border-border text-[10px] font-semibold text-text-muted">
            <MapPin className="w-3 h-3 text-primary shrink-0" />
            {regionLabel}
          </span>
        )}
      </div>

      {/* ─────────────────────────────────────────────────────────────
          2. CLIENT HEADER ROW
          - Left: Building icon + Company name + Corporate Client
          - Right: View Details Chevron
          ───────────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-[#FAF5FF] text-[#7E22CE] border border-[#F3E8FF] flex items-center justify-center shrink-0">
            <Building2 className="w-4 h-4" />
          </div>
          <div className="min-w-0 flex flex-col">
            <span
              className="font-bold text-text text-sm group-hover:text-primary transition-colors truncate"
              title={order.companyName || order.contactName || 'Retail Customer'}
            >
              {order.companyName || order.contactName || 'Retail Customer'}
            </span>
            <span className="text-text-muted text-xs">
              {order.entityType === 'B2C' || order.category === 'B2C' ? 'Retail Customer' : 'Corporate Client'}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation()
            onSelectOrder(order)
          }}
          className="p-1.5 sm:p-2 rounded-xl text-text-muted hover:text-primary hover:bg-purple-50 transition-colors cursor-pointer shrink-0"
          title="View Details"
          aria-label={`View details for ${order.orderCode}`}
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          3. CORE DETAILS ROW (In the same row: Trip Route, Vehicle, Schedule)
          - Left: Trip Route
          - Middle: Vehicle Details
          - Right: Requested On & Scheduled Pickup
          ───────────────────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 items-start">
        {/* Left: Trip Route */}
        <div className="min-w-0">
          <OrderRoute
            pickupAddress={order.pickupAddress}
            dropAddress={order.dropAddress}
            distanceKm={order.distanceKm}
            etaMinutes={order.etaMinutes}
          />
        </div>

        {/* Middle: Vehicle Details */}
        <div className="min-w-0">
          <OrderVehicleDetails order={order} />
        </div>

        {/* Right: Schedule Details (Requested On & Scheduled Pickup) */}
        <div className="min-w-0">
          <OrderScheduleDetails
            createdAt={order.createdAt}
            scheduledDate={order.scheduledDate}
            scheduledTime={order.scheduledTime}
          />
        </div>
      </div>

      {/* ─────────────────────────────────────────────────────────────
          4. ACTIONS & FINANCIAL ROW
          - Left: Assigned Driver summary (if assigned)
          - Right: Financial amount & Action CTA buttons
          ───────────────────────────────────────────────────────────── */}
      <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 flex-wrap">
        {/* Driver Summary (when assigned) */}
        {isAssigned ? (
          <AssignedDriverSummary driverName={order.driverName} />
        ) : (
          <div />
        )}

        {/* Financial & Actions */}
        <div className="flex items-center gap-2.5 flex-wrap justify-end ml-auto">
          {hasFinancial && (
            <OrderFinancialSummary
              status={order.status}
              fare={order.fare}
              amount={order.amount}
              rejectionReason={order.rejectionReason}
            />
          )}

          <OrderCardActions
            order={order}
            onAcceptOrder={onAcceptOrder}
            onRejectOrder={onRejectOrder}
            onDispatchOrder={onDispatchOrder}
            onReassignDriver={onReassignDriver}
          />
        </div>
      </div>
    </div>
  )
}
