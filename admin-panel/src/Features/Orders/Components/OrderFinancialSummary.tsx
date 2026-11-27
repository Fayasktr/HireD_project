import React from 'react'
import { IndianRupee, XCircle } from 'lucide-react'
import { usePriceVisibility } from '@/Features/Auth/Hooks/UsePriceVisibility'
import type { OrderStatus } from '../Types'

interface OrderFinancialSummaryProps {
  status: OrderStatus
  fare?: number | null
  amount?: number | null
  rejectionReason?: string | null
  variant?: 'desktop' | 'tablet' | 'mobile'
}

export const OrderFinancialSummary: React.FC<OrderFinancialSummaryProps> = ({
  status,
  fare,
  amount,
  rejectionReason,
}) => {
  const { formatAmount } = usePriceVisibility()
  const numericAmount = fare ?? amount
  const roundedAmount =
    numericAmount != null && !isNaN(Number(numericAmount))
      ? Math.round(Number(numericAmount))
      : null
  const formattedAmount = roundedAmount != null ? formatAmount(roundedAmount) : null

  // Status: REJECTED
  if (status === 'REJECTED') {
    return (
      <div className="flex items-center gap-2 p-2 sm:p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 max-w-sm">
        <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
        <div className="flex flex-col min-w-0">
          <span className="text-xs font-bold text-rose-900 leading-tight">Declined</span>
          <span className="text-[11px] text-rose-700 leading-tight truncate">
            {rejectionReason || 'Not feasible as per current availability.'}
          </span>
        </div>
      </div>
    )
  }

  // Status: CANCELLED
  if (status === 'CANCELLED') {
    return (
      <div className="flex items-center gap-2 p-2 sm:p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 max-w-sm">
        <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
        <div className="flex flex-col min-w-0">
          <span className="text-xs font-bold text-rose-900 leading-tight">Cancelled</span>
          <span className="text-[11px] text-rose-700 leading-tight">
            Cancelled by client.
          </span>
        </div>
      </div>
    )
  }

  // Status: ACCEPTED (Approved)
  if (status === 'ACCEPTED') {
    return (
      <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#F0FDF4] border border-[#BBF7D0]">
        <div className="w-6 h-6 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
          <IndianRupee className="w-3.5 h-3.5 stroke-[2.5]" />
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold text-emerald-800 uppercase tracking-wider leading-none">
            Approved Amount
          </span>
          <span className="text-sm sm:text-base font-extrabold text-emerald-950 leading-tight mt-0.5">
            {formattedAmount || '—'}
          </span>
        </div>
      </div>
    )
  }

  // Status: ASSIGNED (Driver Assigned)
  if (status === 'ASSIGNED') {
    return (
      <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#FAF5FF] border border-[#E9D5FF]">
        <div className="w-6 h-6 rounded-full bg-[#7E22CE] text-white flex items-center justify-center shrink-0">
          <IndianRupee className="w-3.5 h-3.5 stroke-[2.5]" />
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold text-[#6B21A8] uppercase tracking-wider leading-none">
            Accepted Amount
          </span>
          <span className="text-sm sm:text-base font-extrabold text-[#3B0764] leading-tight mt-0.5">
            {formattedAmount || '—'}
          </span>
        </div>
      </div>
    )
  }

  // Status: COMPLETED
  if (status === 'COMPLETED' || (formattedAmount && status !== 'RECEIVED')) {
    return (
      <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#FAF5FF] border border-[#E9D5FF]">
        <div className="w-6 h-6 rounded-full bg-[#7E22CE] text-white flex items-center justify-center shrink-0">
          <IndianRupee className="w-3.5 h-3.5 stroke-[2.5]" />
        </div>
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold text-[#6B21A8] uppercase tracking-wider leading-none">
            Trip Amount
          </span>
          <span className="text-sm sm:text-base font-extrabold text-[#3B0764] leading-tight mt-0.5">
            {formattedAmount || '—'}
          </span>
        </div>
      </div>
    )
  }

  // Fallback / RECEIVED with fare
  if (formattedAmount) {
    return (
      <div className="flex items-center gap-2 text-xs text-text-muted">
        <span className="font-medium">Fare:</span>
        <span className="font-bold text-text">{formattedAmount}</span>
      </div>
    )
  }

  return null
}
