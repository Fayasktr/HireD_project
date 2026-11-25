import React from 'react'
import type { OrderStatus } from '../Types'

interface OrderStatusBadgeProps {
  status: OrderStatus
  isMobile?: boolean
}

export const OrderStatusBadge: React.FC<OrderStatusBadgeProps> = ({ status, isMobile = false }) => {
  switch (status) {
    case 'RECEIVED':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F3E8FF] text-[#7E22CE] border border-[#E9D5FF] tracking-wide whitespace-nowrap">
          {isMobile ? 'New' : 'New Request'}
        </span>
      )
    case 'ACCEPTED':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0] tracking-wide whitespace-nowrap">
          Approved
        </span>
      )
    case 'ASSIGNED':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EFF6FF] text-[#2563EB] border border-[#BFDBFE] tracking-wide whitespace-nowrap">
          Driver Assigned
        </span>
      )
    case 'REJECTED':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] tracking-wide whitespace-nowrap">
          Declined
        </span>
      )
    case 'CANCELLED':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#FEF2F2] text-[#DC2626] border border-[#FECACA] tracking-wide whitespace-nowrap">
          Cancelled
        </span>
      )
    case 'COMPLETED':
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F5F3FF] text-[#7C3AED] border border-[#DDD6FE] tracking-wide whitespace-nowrap">
          Completed
        </span>
      )
    case 'HELD_FOR_CREDIT_APPROVAL':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 tracking-wide whitespace-nowrap">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse shrink-0" />
          {isMobile ? 'Credit Held' : 'Held for Credit Approval'}
        </span>
      )
    default:
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 tracking-wide whitespace-nowrap">
          {status}
        </span>
      )
  }
}
