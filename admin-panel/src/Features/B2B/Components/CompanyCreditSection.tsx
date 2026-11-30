import { Link } from 'react-router-dom'
import { AlertCircle, Clock, CreditCard, MapPin } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { APPROVALS } from '@/Lib/Constants'
import { formatCurrency } from '@/Features/Reports/Utils/Formatters'
import type { ApprovalRecord } from '@/Features/Approvals/Types'
import type { CompanyCreditStatus, CompanyRegionSummary } from '@/Features/B2B/Types'

interface CompanyCreditSectionProps {
  creditStatus: CompanyCreditStatus | null | undefined
  isLoading: boolean
  regions?: CompanyRegionSummary[]
  pendingApproval?: ApprovalRecord | null
  canRecordAdjustment: boolean
  onOpenHistory: () => void
  onOpenAdjustment: () => void
  onOpenLimit?: () => void
}

export function CompanyCreditSection({
  creditStatus,
  isLoading,
  regions,
  pendingApproval,
  canRecordAdjustment,
  onOpenHistory,
  onOpenAdjustment,
  onOpenLimit,
}: CompanyCreditSectionProps) {
  const proposedLimit =
    pendingApproval?.payloadJson &&
    typeof pendingApproval.payloadJson === 'object' &&
    'creditLimit' in pendingApproval.payloadJson
      ? Number((pendingApproval.payloadJson as { creditLimit?: unknown }).creditLimit)
      : null
  const utilizationPct =
    creditStatus && creditStatus.creditLimit > 0
      ? Math.round(
          ((creditStatus.usedCredit + creditStatus.reservedCredit) /
            creditStatus.creditLimit) *
            100
        )
      : 0

  return (
    <section className="p-5 sm:p-6 rounded-2xl border border-border bg-surface shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
          <CreditCard className="w-4 h-4 text-primary" />
          <span>Revolving Credit Status</span>
        </h2>
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={onOpenHistory}
            className="text-xs py-1 px-2.5 h-auto cursor-pointer"
          >
            Credit History
          </Button>
          {canRecordAdjustment && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onOpenAdjustment}
              className="text-xs py-1 px-2.5 h-auto cursor-pointer"
            >
              Record Adjustment
            </Button>
          )}
          {onOpenLimit && (
<Button
            variant="secondary"
            size="sm"
            onClick={onOpenLimit}
            className="text-xs py-1 px-2.5 h-auto cursor-pointer"
          >
            Adjust Limit
          </Button>
)}
        </div>
      </div>

      {pendingApproval && (
        <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/80 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <div>
              <span className="font-bold">Waiting for Confirmation</span>
              <span className="text-amber-800 ml-1.5">
                {proposedLimit !== null && Number.isFinite(proposedLimit)
                  ? `Proposed credit limit: ${formatCurrency(proposedLimit)} — pending Admin approval.`
                  : 'Credit limit update is pending Admin approval.'}
              </span>
            </div>
          </div>
          <Link
            to={APPROVALS}
            className="text-[11px] font-bold text-amber-900 underline hover:text-amber-700 shrink-0"
          >
            View in Approvals
          </Link>
        </div>
      )}

      {regions && regions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-text-muted mr-1">
            Regions:
          </span>
          {regions.map((region) => (
            <span
              key={region.id}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20"
            >
              <MapPin className="w-3 h-3" />
              {region.name} ({region.code})
            </span>
          ))}
        </div>
      )}

      {creditStatus ? (
        <div className="space-y-3">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-page/60 border border-border">
              <span className="text-[11px] text-text-muted block font-medium">Credit Limit</span>
              <span className="font-extrabold text-sm text-text font-mono mt-0.5 block">
                {formatCurrency(creditStatus.creditLimit)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-page/60 border border-border">
              <span className="text-[11px] text-text-muted block font-medium">Available Credit</span>
              <span
                className={`font-extrabold text-sm font-mono mt-0.5 block ${
                  creditStatus.availableCredit < 0 ? 'text-rose-600' : 'text-emerald-700'
                }`}
              >
                {formatCurrency(creditStatus.availableCredit)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-page/60 border border-border">
              <span className="text-[11px] text-text-muted block font-medium">Billed Unpaid</span>
              <span className="font-semibold text-sm text-text font-mono mt-0.5 block">
                {formatCurrency(creditStatus.usedCredit)}
              </span>
            </div>
            <div className="p-3 rounded-xl bg-page/60 border border-border">
              <span className="text-[11px] text-text-muted block font-medium">In-Flight Reserved</span>
              <span className="font-semibold text-sm text-text font-mono mt-0.5 block">
                {formatCurrency(creditStatus.reservedCredit)}
              </span>
            </div>
          </div>

          {creditStatus.creditLimit > 0 && (
            <div className="space-y-1.5">
              <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden flex">
                <div
                  className={`h-full transition-all duration-300 ${
                    creditStatus.isCreditExceeded ? 'bg-rose-500' : 'bg-primary'
                  }`}
                  style={{ width: `${Math.min(100, utilizationPct)}%` }}
                />
              </div>
              <div className="flex justify-between text-[11px] font-medium text-text-muted">
                <span>{utilizationPct}% utilized</span>
                {creditStatus.isCreditExceeded ? (
                  <span className="text-rose-600 font-bold flex items-center gap-1">
                    <AlertCircle className="w-3.5 h-3.5" /> Credit Limit Exceeded
                  </span>
                ) : (
                  <span className="text-emerald-600 font-medium">Normal Exposure</span>
                )}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="p-4 text-center text-xs text-text-muted rounded-xl border border-dashed border-border bg-page/40">
          {isLoading ? 'Loading revolving credit balance...' : 'No credit profile assigned.'}
        </div>
      )}
    </section>
  )
}
