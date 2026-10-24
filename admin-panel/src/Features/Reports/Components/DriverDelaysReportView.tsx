import { Clock, AlertTriangle, AlertCircle } from 'lucide-react'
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
      <div className="py-16 text-center text-text-muted text-sm">
        Auditing driver punctuality and calculating transit SLA compliance...
      </div>
    )
  }

  if (!data) {
    return (
      <div className="py-16 text-center text-text-muted text-sm">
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
      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">SLA Breach Rate</span>
          <span className="text-2xl font-bold text-rose-600 tracking-tight">
            {summary.slaBreachRate}%
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">
            {summary.totalDelayedTrips} of {summary.totalTripsEvaluated} trips delayed
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Average Delay</span>
          <span className="text-2xl font-bold text-text tracking-tight flex items-center gap-1">
            <Clock className="w-4 h-4 text-text-muted" />
            {summary.averageDelayMinutes}m
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Across delayed commercial trips</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Critical SLA Breaches</span>
          <span className="text-2xl font-bold text-rose-600 tracking-tight">
            {summary.criticalDelaysCount}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">&gt; 60 minutes delay</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Incidents Correlated</span>
          <span className="text-2xl font-bold text-amber-600 tracking-tight">
            {summary.incidentsCorrelatedCount}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Driver concern ticket filed</p>
        </div>

        <div className="p-4 rounded-2xl bg-surface border border-border">
          <span className="text-[11px] font-medium text-text-muted block mb-1">Trips Evaluated</span>
          <span className="text-2xl font-bold text-text tracking-tight">
            {summary.totalTripsEvaluated}
          </span>
          <p className="text-[10px] text-text-muted mt-0.5">Completed hauls audited</p>
        </div>
      </div>

      {/* Delays Table */}
      <div className="bg-surface rounded-2xl border border-border overflow-hidden">
        {/* Table Filters */}
        <div className="p-4 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-text">Severity Filter:</span>
            <div className="flex items-center gap-1">
              {severities.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => onSelectSeverity(s.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                    selectedSeverity === s.id
                      ? 'bg-primary text-white'
                      : 'bg-page hover:bg-border text-text-muted hover:text-text'
                  }`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs text-text cursor-pointer select-none">
            <input
              type="checkbox"
              checked={hasIncidentOnly}
              onChange={(e) => onToggleIncidentOnly(e.target.checked)}
              className="rounded border-border text-primary focus:ring-primary"
            />
            <span>Show correlated emergency incidents only</span>
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-page/50 text-[11px] font-semibold text-text-muted uppercase tracking-wider">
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
                  <td colSpan={8} className="text-center py-12 text-text-muted">
                    No driver delays matching the selected severity criteria.
                  </td>
                </tr>
              ) : (
                items.map((item) => (
                  <tr
                    key={item.tripId}
                    data-testid={`driver-delay-row-${item.tripId}`}
                    className="hover:bg-page/40 transition-colors"
                  >
                    <td className="py-3 px-4 font-mono font-bold text-primary">{item.tripCode}</td>
                    <td className="py-3 px-4 font-medium text-text">{item.driverName}</td>
                    <td className="py-3 px-4 text-text-muted font-mono text-[11px]">
                      {new Date(item.scheduledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3 px-4 text-text-muted font-mono text-[11px]">
                      {new Date(item.startedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-amber-600">
                      +{item.pickupDelayMinutes}m
                    </td>
                    <td className="py-3 px-4 text-center font-mono font-bold text-rose-600">
                      +{item.tripDelayMinutes}m
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          item.severity === 'CRITICAL'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        {item.severity}
                      </span>
                    </td>
                    <td className="py-3 px-4 max-w-xs">
                      {item.hasCorrelatedIncident ? (
                        <div className="flex items-center gap-1.5 text-rose-600">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          <span className="text-[11px] truncate" title={item.incidentReason || ''}>
                            {item.incidentReason || 'Driver reported operational concern'}
                          </span>
                        </div>
                      ) : (
                        <span className="text-[11px] text-text-muted">None logged</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
