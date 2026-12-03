import React from 'react'
import {
  ArrowRight,
  AlertTriangle,
  Car,
  CheckCircle2,
  Clock,
  Edit3,
  IndianRupee,
  Play,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  XCircle,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { useTripTimeline } from '../Hooks/UseTripLogsQueries'
import { formatIstDateTime, getEventLabel } from '../Utils/Formatters'
import type { TripActivityCategory, TripActivityEventType, TripActivityLogItem } from '../Types'

interface TripActivityTimelineProps {
  tripId: string
}

const CATEGORY_STYLES: Record<TripActivityCategory, { badge: string; dot: string }> = {
  DISPATCH: { badge: 'bg-indigo-50 text-indigo-700 border-indigo-200', dot: 'bg-indigo-600' },
  ASSIGNMENT: { badge: 'bg-purple-50 text-primary border-purple-200', dot: 'bg-primary' },
  EXECUTION: { badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', dot: 'bg-emerald-600' },
  EDIT: { badge: 'bg-amber-50 text-amber-800 border-amber-200', dot: 'bg-amber-500' },
  ISSUE: { badge: 'bg-rose-50 text-rose-700 border-rose-200', dot: 'bg-rose-600' },
  FINANCIAL: { badge: 'bg-teal-50 text-teal-700 border-teal-200', dot: 'bg-teal-600' },
  APPROVAL: { badge: 'bg-blue-50 text-blue-700 border-blue-200', dot: 'bg-blue-600' },
}

function getEventIcon(eventType: TripActivityEventType) {
  switch (eventType) {
    case 'TRIP_CREATED':
      return <PlusCircle className="w-3.5 h-3.5" />
    case 'DRIVER_ASSIGNED':
      return <UserCheck className="w-3.5 h-3.5" />
    case 'DRIVER_REASSIGNED':
      return <RefreshCw className="w-3.5 h-3.5" />
    case 'TRIP_EDITED':
    case 'ODOMETER_DISCREPANCY_RESOLVED':
      return <Edit3 className="w-3.5 h-3.5" />
    case 'TRIP_STARTED':
      return <Play className="w-3.5 h-3.5" />
    case 'TRIP_CLOSED':
    case 'ADMIN_CLOSED':
      return <CheckCircle2 className="w-3.5 h-3.5" />
    case 'TRIP_CANCELLED':
    case 'BACKDATED_REJECTED':
    case 'CONCERN_REJECTED':
      return <XCircle className="w-3.5 h-3.5" />
    case 'CONCERN_RAISED':
      return <AlertTriangle className="w-3.5 h-3.5" />
    case 'VEHICLE_REPLACED':
      return <Car className="w-3.5 h-3.5" />
    case 'OUTSOURCED_SHARE_UPDATED':
    case 'PAYOUT_UPDATED':
      return <IndianRupee className="w-3.5 h-3.5" />
    case 'BACKDATED_APPROVED':
    case 'CONCERN_APPROVED':
      return <ShieldCheck className="w-3.5 h-3.5" />
    default:
      return <Clock className="w-3.5 h-3.5" />
  }
}

function renderMetadataChanges(item: TripActivityLogItem) {
  const changes = item.metadata?.changes
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) return null
  const entries = Object.entries(changes as Record<string, { from?: unknown; to?: unknown }>)
  if (entries.length === 0) return null

  return (
    <div className="mt-2 rounded-lg border border-border bg-page/70 p-2.5 text-[11px] space-y-1">
      {entries.map(([field, diff]) => (
        <div key={field} className="flex flex-wrap items-center gap-1.5">
          <span className="font-mono font-semibold text-text">{field}:</span>
          <span className="text-rose-700 line-through">{String(diff?.from ?? '—')}</span>
          <ArrowRight className="w-3 h-3 text-text-muted" />
          <span className="text-emerald-700 font-medium">{String(diff?.to ?? '—')}</span>
        </div>
      ))}
    </div>
  )
}

export const TripActivityTimeline: React.FC<TripActivityTimelineProps> = ({ tripId }) => {
  const { data, isLoading, isError, error, refetch } = useTripTimeline(tripId, true)

  if (isLoading) {
    return (
      <div className="space-y-3" aria-label="Loading trip timeline">
        {[1, 2, 3].map((idx) => (
          <div key={idx} className="h-20 rounded-xl bg-gray-100 animate-pulse border border-border" />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <div className="p-4 rounded-xl border border-rose-200 bg-rose-50 text-xs text-rose-800 space-y-2">
        <p className="font-semibold">Failed to load trip activity logs</p>
        <p>{error instanceof Error ? error.message : 'Unable to fetch timeline.'}</p>
        <Button size="sm" variant="outline" onClick={() => refetch()}>
          Retry
        </Button>
      </div>
    )
  }

  const logs = data?.logs ?? []
  if (logs.length === 0) {
    return (
      <div className="p-6 text-center rounded-2xl border border-dashed border-border bg-page/40">
        <Clock className="w-6 h-6 text-text-muted mx-auto mb-2" />
        <p className="text-sm font-semibold text-text">No activity recorded yet</p>
        <p className="text-xs text-text-muted mt-1">
          Lifecycle events for this trip will appear here chronologically.
        </p>
      </div>
    )
  }

  return (
    <div className="relative pl-5 space-y-4 before:absolute before:left-[9px] before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
      {logs.map((item) => {
        const style = CATEGORY_STYLES[item.category] ?? CATEGORY_STYLES.DISPATCH
        const actorLabel = item.actor.name
          ? `${item.actor.name}${item.actor.role ? ` (${item.actor.role.replace(/_/g, ' ')})` : ''}`
          : item.actor.type

        return (
          <div key={item.id} className="relative">
            <span
              className={`absolute -left-5 top-3 w-4 h-4 rounded-full ring-4 ring-surface flex items-center justify-center text-white ${style.dot}`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-white" />
            </span>

            <div className="p-3.5 rounded-xl border border-border bg-surface shadow-2xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-bold border ${style.badge}`}
                >
                  {getEventIcon(item.eventType)}
                  {getEventLabel(item.eventType)}
                </span>
                <span className="text-[11px] font-mono text-text-muted">
                  {formatIstDateTime(item.createdAt)} IST
                </span>
              </div>

              <p className="text-xs font-medium text-text">{item.summary}</p>

              {(item.fromDriver || item.toDriver) && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] bg-purple-50/60 border border-purple-200/80 rounded-lg px-2.5 py-1.5">
                  {item.fromDriver && (
                    <span className="font-medium text-text">
                      {item.fromDriver.fullName || 'Driver'} ({item.fromDriver.driverCode})
                    </span>
                  )}
                  {item.fromDriver && item.toDriver && (
                    <ArrowRight className="w-3.5 h-3.5 text-primary shrink-0" />
                  )}
                  {item.toDriver && (
                    <span className="font-semibold text-primary">
                      {item.toDriver.fullName || 'Driver'} ({item.toDriver.driverCode})
                    </span>
                  )}
                </div>
              )}

              {item.reason && (
                <p className="text-[11px] text-text-muted bg-page px-2.5 py-1.5 rounded-lg border border-border">
                  <span className="font-semibold text-text">Reason:</span> {item.reason}
                </p>
              )}

              {renderMetadataChanges(item)}

              <div className="flex items-center justify-between text-[11px] text-text-muted pt-0.5">
                <span>By: {actorLabel}</span>
                {item.isSynthesized && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded bg-gray-100 text-gray-600">
                    Historical
                  </span>
                )}
              </div>
            </div>
          </div>
        )
      })}
    </div>
  )
}
