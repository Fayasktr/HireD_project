import { Clock, AlertTriangle, AlertCircle, CheckCircle2, User } from 'lucide-react'
import type { DriverDelaysReportResponse, DelaySeverity } from '../Types'

interface DriverDelaysReportViewProps {
  data?: DriverDelaysReportResponse
  isLoading?: boolean
  selectedSeverity: DelaySeverity
  onSelectSeverity: (severity: DelaySeverity) => void
  hasIncidentOnly: boolean
  onToggleIncidentOnly: (val: boolean) => void
}

export function DriverDelaysReportView({
  data,
  isLoading,
  selectedSeverity,
  onSelectSeverity,
  hasIncidentOnly,
  onToggleIncidentOnly,
}: DriverDelaysReportViewProps) {
  if (isLoading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center text-center">
        <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin mb-3" />
        <span className="text-sm font-medium text-text-muted">
          Auditing driver punctuality and calculating transit SLA compliance...
        </span>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm bg-surface rounded-2xl border border-border p-8">
        No delay or SLA breach data found.
      </div>
    )
  }

  const { summary, items } = data

  const severities: { id: DelaySeverity; label: string }[] = [
    { id: 'ALL', label: 'All Severities' },
    { id: 'MODERATE', label: 'Moderate Delays (>30m)' },
    { id: 'CRITICAL', label: 'Critical Breaches (>60m)' },
  ]

  return (
    <div className="space-y-6">
      {/* SLA Compliance KPI Cards */}
      <div className="grid grid-cols-2 min-[527px]:grid-cols-5 gap-2 sm:gap-2.5">
        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">SLA Breach Rate</span>
          <span className="text-lg sm:text-xl font-bold text-rose-600 tracking-tight">
            {summary.slaBreachRate}%
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">
            {summary.totalDelayedTrips} of {summary.totalTripsEvaluated} trips delayed
          </p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Average Delay</span>
          <span className="text-lg sm:text-xl font-bold text-text tracking-tight flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-text-muted shrink-0" />
            <span>{summary.averageDelayMinutes}m</span>
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Across delayed commercial trips</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Critical SLA Breaches</span>
          <span className="text-lg sm:text-xl font-bold text-rose-600 tracking-tight">
            {summary.criticalDelaysCount}
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">&gt; 60 minutes delay</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Incidents Correlated</span>
          <span className="text-lg sm:text-xl font-bold text-amber-600 tracking-tight">
            {summary.incidentsCorrelatedCount}
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Driver concern ticket filed</p>
        </div>

        <div className="p-2.5 sm:p-3 rounded-xl bg-surface border border-border shadow-2xs">
          <span className="text-[10px] sm:text-xs font-semibold text-text-muted block mb-0.5 sm:mb-1 truncate">Trips Evaluated</span>
          <span className="text-lg sm:text-xl font-bold text-text tracking-tight">
            {summary.totalTripsEvaluated}
          </span>
          <p className="text-[10px] sm:text-[11px] text-text-muted mt-0.5 truncate">Completed hauls audited</p>
        </div>
      </div>

      {/* Delays Table */}
      <div className="bg-surface rounded-2xl border border-border shadow-2xs overflow-hidden">
        {/* Table Filters */}
        <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-surface">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-bold text-text">Severity Filter:</span>
            <div className="flex flex-wrap items-center gap-1">
              {severities.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectSeverity(s.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold cursor-pointer transition-all ${
                    selectedSeverity === s.id
                      ? 'bg-primary text-white shadow-2xs'
                      : 'bg-page hover:bg-border/60 text-text-muted hover:text-text border border-border/60'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-text cursor-pointer select-none bg-page border border-border px-3 py-1.5 rounded-xl shadow-2xs hover:bg-border/30 transition-all">
            <input
              type="checkbox"
              checked={hasIncidentOnly}
              onChange={(e) => onToggleIncidentOnly(e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary cursor-pointer"
            />
            <span className="font-medium">Show correlated emergency incidents only</span>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page/70 text-[11px] font-bold text-text-muted uppercase tracking-wider">
                <th className="py-3 px-4">Trip Code</th>
                <th className="py-3 px-4">Driver Name</th>
                <th className="py-3 px-4">Scheduled Departure</th>
                <th className="py-3 px-4">Actual Departure</th>
                <th className="py-3 px-4 text-center">Pickup Delay</th>
                <th className="py-3 px-4 text-center">Transit Delay</th>
                <th className="py-3 px-4">SLA Severity</th>
                <th className="py-3 px-4">Incident Correlation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-text">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-16 text-text-muted">
                    <div className="flex flex-col items-center justify-center">
                      <CheckCircle2 className="w-8 h-8 text-emerald-500/50 mb-2" />
                      <p className="font-semibold text-text">No SLA breaches found</p>
                      <p className="text-[11px] text-text-muted mt-0.5">
                        All driver trips operated within acceptable punctuality standards for this filter.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isCritical = item.severity === 'CRITICAL'
                  const schedTime = new Date(item.scheduledAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })
                  const actualTime = new Date(item.startedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: true,
                  })

                  return (
                    <tr
                      key={item.tripId}
                      data-testid={`driver-delay-row-${item.tripId}`}
                      className="hover:bg-page/40 transition-colors"
                    >
                      <td className="py-3 px-4 font-mono font-bold text-primary text-xs">
                        {item.tripCode}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5 font-semibold text-text text-xs">
                          <User className="w-3.5 h-3.5 text-text-muted shrink-0" />
                          <span>{item.driverName}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-text-muted font-mono text-[11px]">
                        {schedTime}
                      </td>
                      <td className="py-3 px-4 text-text-muted font-mono text-[11px]">
                        {actualTime}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded font-mono font-bold text-xs bg-amber-500/10 text-amber-600 border border-amber-500/20">
                          +{item.pickupDelayMinutes}m
                        </span>
                      </td>
                      <td className="py-3 px-4 text-center">
                        <span className="inline-flex items-center px-2 py-0.5 rounded font-mono font-bold text-xs bg-rose-500/10 text-rose-600 border border-rose-500/20">
                          +{item.tripDelayMinutes}m
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                            isCritical
                              ? 'bg-rose-500/10 text-rose-700 border-rose-500/20'
                              : 'bg-amber-500/10 text-amber-700 border-amber-500/20'
                          }`}
                        >
                          <AlertTriangle className="w-3 h-3 shrink-0" />
                          <span>{item.severity}</span>
                        </span>
                      </td>
                      <td className="py-3 px-4 max-w-sm">
                        {item.hasCorrelatedIncident ? (
                          <div className="flex items-center gap-2 p-1.5 rounded-lg bg-rose-500/10 text-rose-700 border border-rose-500/20">
                            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
                            <span className="text-[11px] font-medium leading-snug" title={item.incidentReason || ''}>
                              {item.incidentReason || 'Driver reported operational concern'}
                            </span>
                          </div>
                        ) : (
                          <span className="text-[11px] text-text-muted flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                            <span>None logged</span>
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
