import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Building2, Clock, ExternalLink, History, User } from 'lucide-react'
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
    <div className="space-y-3">
      {logs.map((log) => {
        const isDriverActorWithoutName =
          log.actor.type === 'DRIVER' &&
          (!log.actor.name || log.actor.name.toUpperCase() === 'DRIVER')
        const driverActorLabel =
          isDriverActorWithoutName && log.toDriver
            ? `${log.toDriver.fullName || 'Driver'} (${log.toDriver.driverCode})`
            : null
        const actorName = driverActorLabel || log.actor.name || log.actor.type
        const actorRole = (log.actor.role || log.actor.type).replace(/_/g, ' ')
        const showRole = actorName.toLowerCase() !== actorRole.toLowerCase()
        const showDriverHandoff = Boolean(log.fromDriver || (log.toDriver && !driverActorLabel))

        return (
          <div
            key={log.id}
            onClick={() => onSelectTrip(log.tripId)}
            className="bg-surface border border-border rounded-2xl p-4 shadow-2xs hover:border-primary/40 hover:shadow-xs transition-all cursor-pointer flex flex-col md:flex-row md:items-center justify-between gap-4"
          >
            {/* Left: identifiers, company pill, summary, handoff, and reason */}
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <Link
                  to={`${TRIPS}/${log.tripId}`}
                  onClick={(e) => e.stopPropagation()}
                  title="View trip details"
                  className="inline-flex items-center gap-1 font-mono text-xs font-bold text-primary bg-purple-50 px-2 py-0.5 rounded border border-purple-200 hover:bg-purple-100 hover:underline transition-colors shrink-0"
                >
                  <span>{log.tripCode}</span>
                  <ExternalLink className="w-2.5 h-2.5 shrink-0" />
                </Link>
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                    CATEGORY_BADGE[log.category] ?? CATEGORY_BADGE.DISPATCH
                  }`}
                >
                  {getEventLabel(log.eventType)}
                </span>
                {log.company && (
                  <span
                    title={`Company: ${log.company}`}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-page border border-border text-xs font-medium text-text max-w-[220px]"
                  >
                    <Building2 className="w-3 h-3 text-text-muted shrink-0" />
                    <span className="truncate">{log.company}</span>
                  </span>
                )}
              </div>

              <div className="space-y-1">
                <p className="text-sm font-semibold text-text break-words">{log.summary}</p>
                {showDriverHandoff && (
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-text-muted">
                    {log.fromDriver && (
                      <span>
                        {log.fromDriver.fullName || 'Driver'} ({log.fromDriver.driverCode})
                      </span>
                    )}
                    {log.fromDriver && log.toDriver && (
                      <ArrowRight className="w-3.5 h-3.5 text-primary shrink-0" />
                    )}
                    {log.toDriver && (
                      <span className="font-semibold text-primary">
                        {log.toDriver.fullName || 'Driver'} ({log.toDriver.driverCode})
                      </span>
                    )}
                  </div>
                )}
                {log.reason && (
                  <p className="text-xs text-text-muted break-words">Reason: {log.reason}</p>
                )}
              </div>
            </div>

            {/* Right: timestamp, actor, and timeline action */}
            <div className="pt-3 border-t border-border/70 md:pt-0 md:border-t-0 md:pl-4 md:border-l md:border-border/70 flex flex-row md:flex-col items-center md:items-end justify-between gap-2.5 shrink-0">
              <div className="space-y-1 md:text-right">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-text-muted whitespace-nowrap">
                  <Clock className="w-3 h-3 shrink-0" />
                  <span>{formatIstDateTime(log.createdAt)}</span>
                </div>
                <div className="flex items-center md:justify-end gap-1.5 text-xs">
                  <User className="w-3 h-3 text-text-muted shrink-0" />
                  <span className="font-medium text-text">{actorName}</span>
                  {showRole && (
                    <>
                      <span className="text-text-muted">•</span>
                      <span className="text-[11px] text-text-muted uppercase tracking-wide">
                        {actorRole}
                      </span>
                    </>
                  )}
                </div>
              </div>

              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={(e) => {
                  e.stopPropagation()
                  onSelectTrip(log.tripId)
                }}
                className="text-xs shrink-0"
              >
                View Timeline
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
