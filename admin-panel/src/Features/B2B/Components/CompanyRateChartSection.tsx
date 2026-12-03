import { Link } from 'react-router-dom'
import { Clock, IndianRupee, Settings, Info } from 'lucide-react'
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
        <div className="flex items-center gap-2.5 flex-wrap">
          <span className="w-8 h-8 rounded-xl bg-info-bg text-primary border border-info-border/70 flex items-center justify-center shrink-0">
            <IndianRupee className="w-4 h-4" />
          </span>
          <h2 className="text-sm font-bold text-text tracking-tight">
            Client Per-Km Rate Chart
          </h2>
          <span
            className={`text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${
              priceChart?.isDefault
                ? 'bg-page text-text-muted border-border'
                : 'bg-info-bg text-primary border-info-border'
            }`}
          >
            {priceChart?.isDefault ? 'Global Default' : 'Custom Override'}
          </span>
        </div>
        {onConfigure && (
          <Button
            variant="outline"
            size="sm"
            onClick={onConfigure}
            className="text-xs py-1.5 px-3 h-auto cursor-pointer font-semibold"
          >
            <Settings className="w-3.5 h-3.5 mr-1.5 text-text-muted" />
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
        <div className="space-y-3">
          <div className="rounded-xl border border-border overflow-hidden text-xs">
            <div className="grid grid-cols-3 bg-page/70 px-4 py-2.5 text-[11px] font-semibold text-text-muted border-b border-border">
              <span>Distance Range</span>
              <span className="text-center">Base Fare</span>
              <span className="text-right">Rate / km</span>
            </div>
            <div className="divide-y divide-border/70 bg-surface">
              {priceChart.bands.map((b, i) => (
                <div key={b.id || i} className="grid grid-cols-3 items-center px-4 py-3">
                  <span className="font-semibold text-text">
                    {b.minDistanceKm} km {b.maxDistanceKm !== null ? `to ${b.maxDistanceKm} km` : 'and above'}
                  </span>
                  <span className="font-bold text-text text-center tabular-nums">
                    ₹{b.baseFare}
                  </span>
                  <span className="font-bold text-primary text-right tabular-nums">
                    ₹{b.ratePerKm}/km
                  </span>
                </div>
              ))}
            </div>
          </div>
          <p className="text-[11px] text-text-muted flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-text-muted/70 shrink-0" />
            <span>
              Applicable to all B2B bookings placed by {companyName}. Distance verified from reviewed odometer readings.
            </span>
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
