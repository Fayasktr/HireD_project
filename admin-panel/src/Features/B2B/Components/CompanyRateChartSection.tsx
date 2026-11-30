import { Link } from 'react-router-dom'
import { Clock, IndianRupee } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { APPROVALS } from '@/Lib/Constants'
import type { ApprovalRecord } from '@/Features/Approvals/Types'
import type { ClientPriceChart } from '@/Features/B2B/Types'

interface CompanyRateChartSectionProps {
  companyName: string
  priceChart: ClientPriceChart | null | undefined
  isLoading: boolean
  pendingApproval?: ApprovalRecord | null
  onConfigure?: () => void
}

export function CompanyRateChartSection({
  companyName,
  priceChart,
  isLoading,
  pendingApproval,
  onConfigure,
}: CompanyRateChartSectionProps) {
  return (
    <section className="p-5 sm:p-6 rounded-2xl border border-border bg-surface shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-text-muted flex items-center gap-2">
            <IndianRupee className="w-4 h-4 text-primary" />
            <span>Client Per-Km Rate Chart</span>
          </h2>
          <span
            className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
              priceChart?.isDefault
                ? 'bg-slate-100 text-slate-700 border-slate-200'
                : 'bg-primary/10 text-primary border-primary/20'
            }`}
          >
            {priceChart?.isDefault ? 'Global Default' : 'Custom Override'}
          </span>
        </div>
        {onConfigure && (
<Button
          variant="secondary"
          size="sm"
          onClick={onConfigure}
          className="text-xs py-1 px-2.5 h-auto cursor-pointer"
        >
          Configure Rate Chart
        </Button>
)}
      </div>

      {pendingApproval && (
        <div className="p-3 rounded-xl border border-amber-200 bg-amber-50/80 text-amber-900 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-600 shrink-0" />
            <div>
              <span className="font-bold">Waiting for Confirmation</span>
              <span className="text-amber-800 ml-1.5">
                Rate chart changes are pending Admin approval.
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

      {priceChart && Array.isArray(priceChart.bands) && priceChart.bands.length > 0 ? (
        <div className="space-y-2">
          <div className="divide-y divide-border rounded-xl border border-border bg-page/40 overflow-hidden text-xs">
            {priceChart.bands.map((b, i) => (
              <div key={b.id || i} className="p-3 flex items-center justify-between gap-3">
                <span className="font-semibold text-text">
                  {b.minDistanceKm} km {b.maxDistanceKm !== null ? `to ${b.maxDistanceKm} km` : 'and above'}
                </span>
                <div className="flex items-center gap-4 text-text-muted">
                  <span>
                    Base: <strong className="text-text font-mono">₹{b.baseFare}</strong>
                  </span>
                  <span>
                    Rate:{' '}
                    <strong className="text-primary font-mono font-bold">
                      ₹{b.ratePerKm}/km
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
          <p className="text-[11px] text-text-muted">
            Applicable to all B2B bookings placed by {companyName}. Distance verified from reviewed odometer readings.
          </p>
        </div>
      ) : (
        <div className="p-4 text-center text-xs text-text-muted rounded-xl border border-dashed border-border bg-page/40">
          {isLoading ? 'Loading rate chart...' : 'Standard rate chart applies.'}
        </div>
      )}
    </section>
  )
}
