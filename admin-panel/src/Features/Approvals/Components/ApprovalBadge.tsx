import { Clock, ShieldCheck, CheckCircle2, XCircle } from 'lucide-react'
import type { ApprovalStatus } from '../Types'

export interface ApprovalBadgeProps {
  status: ApprovalStatus
  stepText?: string
  className?: string
  showIcon?: boolean
}

export function ApprovalBadge({
  status,
  stepText,
  className = '',
  showIcon = true,
}: ApprovalBadgeProps) {
  switch (status) {
    case 'APPROVED':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 select-none ${className}`}
        >
          {showIcon && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
          <span>{stepText || 'Approved (2/2)'}</span>
        </span>
      )

    case 'PENDING_CHECKER':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-50 text-indigo-800 border border-indigo-200 select-none ${className}`}
        >
          {showIcon && <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />}
          <span>{stepText || 'Pending 2nd Sign-Off (1/2)'}</span>
        </span>
      )

    case 'PENDING_MAKER':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 select-none ${className}`}
        >
          {showIcon && <Clock className="w-3.5 h-3.5 text-amber-600 shrink-0" />}
          <span>{stepText || 'Pending Creator Sign-Off (0/2)'}</span>
        </span>
      )

    case 'REJECTED':
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-50 text-rose-800 border border-rose-200 select-none ${className}`}
        >
          {showIcon && <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />}
          <span>{stepText || 'Rejected'}</span>
        </span>
      )

    case 'DRAFT':
    default:
      return (
        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-gray-100 text-gray-700 border border-gray-200 select-none ${className}`}
        >
          {showIcon && <Clock className="w-3.5 h-3.5 text-gray-500 shrink-0" />}
          <span>{stepText || 'Draft'}</span>
        </span>
      )
  }
}
