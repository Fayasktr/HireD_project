import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ExternalLink, History } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { TRIPS } from '@/Lib/Constants'
import { formatIstDateTime, getEventLabel } from '../Utils/Formatters'
import type { TripActivityCategory, TripActivityLogItem } from '../Types'

interface TripLogsTableProps {
  logs: TripActivityLogItem[]
  isLoading: boolean
  onSelectTrip: (tripId: string) => void
}

const CATEGORY_BADGE: Record<TripActivityCategory, string> = {
  DISPATCH: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  ASSIGNMENT: 'bg-purple-50 text-primary border-purple-200',
  EXECUTION: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  EDIT: 'bg-amber-50 text-amber-800 border-amber-200',
  ISSUE: 'bg-rose-50 text-rose-700 border-rose-200',
  FINANCIAL: 'bg-teal-50 text-teal-700 border-teal-200',
  APPROVAL: 'bg-blue-50 text-blue-700 border-blue-200',
}

export const TripLogsTable: React.FC<TripLogsTableProps> = ({
  logs,
  isLoading,
  onSelectTrip,
}) => {
  if (isLoading) {
    return (
      <div className="bg-surface border border-border rounded-2xl p-4 space-y-3">
        {[1, 2, 3, 4, 5].map((idx) => (
          <div key={idx} className="h-12 bg-gray-100 rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  if (logs.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-2xl p-10 text-center">
        <History className="w-8 h-8 text-text-muted mx-auto mb-2" />
        <p className="text-sm font-semibold text-text">No trip logs match your filters</p>
        <p className="text-xs text-text-muted mt-1">
          Try clearing the search query, category filter, or date range.
        </p>
      </div>
    )
  }

  return (
    <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-2xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-page/60 text-[11px] font-bold uppercase tracking-wider text-text-muted">
              <th className="py-3 px-4">Timestamp (IST)</th>
              <th className="py-3 px-4">Trip</th>
              <th className="py-3 px-4">Event</th>
              <th className="py-3 px-4">Activity &amp; Driver Handoff</th>
              <th className="py-3 px-4">Actor</th>
              <th className="py-3 px-4 text-right">Timeline</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-xs">
            {logs.map((log) => (
              <tr
                key={log.id}
                onClick={() => onSelectTrip(log.tripId)}
                className="hover:bg-page/50 transition-colors cursor-pointer"
              >
                <td className="py-3 px-4 font-mono text-[11px] text-text-muted whitespace-nowrap">
                  {formatIstDateTime(log.createdAt)}
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <Link
                    to={`${TRIPS}/${log.tripId}`}
                    onClick={(e) => e.stopPropagation()}
                    title="View trip details"
                    className="inline-flex items-center gap-1 font-mono font-bold text-primary bg-purple-50 px-2 py-0.5 rounded border border-purple-200 hover:bg-purple-100 hover:underline transition-colors"
                  >
                    <span>{log.tripCode}</span>
                    <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                  </Link>
                  <p className="text-[11px] text-text-muted mt-1 truncate max-w-[160px]">
                    {log.company}
                  </p>
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold border ${
                      CATEGORY_BADGE[log.category] ?? CATEGORY_BADGE.DISPATCH
                    }`}
                  >
                    {getEventLabel(log.eventType)}
                  </span>
                </td>
                <td className="py-3 px-4 max-w-md">
                  <p className="font-medium text-text">{log.summary}</p>
                  {(log.fromDriver || log.toDriver) && (
                    <div className="flex flex-wrap items-center gap-1 text-[11px] text-text-muted mt-1">
                      {log.fromDriver && (
                        <span>
                          {log.fromDriver.fullName || 'Driver'} ({log.fromDriver.driverCode})
                        </span>
                      )}
                      {log.fromDriver && log.toDriver && (
                        <ArrowRight className="w-3 h-3 text-primary shrink-0" />
                      )}
                      {log.toDriver && (
                        <span className="font-semibold text-primary">
                          {log.toDriver.fullName || 'Driver'} ({log.toDriver.driverCode})
                        </span>
                      )}
                    </div>
                  )}
                  {log.reason && (
                    <p className="text-[11px] text-text-muted mt-1 truncate">
                      Reason: {log.reason}
                    </p>
                  )}
                </td>
                <td className="py-3 px-4 whitespace-nowrap">
                  <p className="font-medium text-text">{log.actor.name || log.actor.type}</p>
                  <p className="text-[11px] text-text-muted">
                    {(log.actor.role || log.actor.type).replace(/_/g, ' ')}
                  </p>
                </td>
                <td className="py-3 px-4 text-right whitespace-nowrap">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation()
                      onSelectTrip(log.tripId)
                    }}
                    className="text-xs"
                  >
                    View Timeline
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
