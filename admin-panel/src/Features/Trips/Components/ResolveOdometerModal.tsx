import React, { useState } from 'react'
import { X, AlertTriangle, CheckCircle2, Gauge, Navigation, FileText } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { toast } from '@/Store/UseToastStore'
import { useResolveDiscrepancy } from '../Hooks/UseOdometerQueries'
import type { OdometerResolutionAction } from '../Types'

interface ResolveOdometerModalProps {
  tripId: string
  tripCode: string
  driverName?: string | null
  odometerDistanceKm: number
  gpsDistanceKm: number | null
  discrepancyPercent: number | null
  driverExplanation?: string | null
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export const ResolveOdometerModal: React.FC<ResolveOdometerModalProps> = ({
  tripId,
  tripCode,
  driverName,
  odometerDistanceKm,
  gpsDistanceKm,
  discrepancyPercent,
  driverExplanation,
  isOpen,
  onClose,
  onSuccess,
}) => {
  const [action, setAction] = useState<OdometerResolutionAction>('ACCEPT')
  const [adjustedDistanceKm, setAdjustedDistanceKm] = useState<number | ''>(
    gpsDistanceKm != null && gpsDistanceKm > 0 ? gpsDistanceKm : ''
  )
  const [resolutionNotes, setResolutionNotes] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const resolveMutation = useResolveDiscrepancy()

  if (!isOpen) return null

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setErrorMessage(null)

    const trimmedNotes = resolutionNotes.trim()
    if (trimmedNotes.length < 5) {
      setErrorMessage('Resolution notes are mandatory and must be at least 5 characters.')
      return
    }

    if (action === 'ADJUST') {
      const numDist = Number(adjustedDistanceKm)
      if (isNaN(numDist) || numDist <= 0) {
        setErrorMessage('Adjusted distance must be a positive number greater than zero.')
        return
      }
    }

    try {
      await resolveMutation.mutateAsync({
        tripId,
        payload: {
          action,
          resolutionNotes: trimmedNotes,
          ...(action === 'ADJUST' ? { adjustedDistanceKm: Number(adjustedDistanceKm) } : {}),
        },
      })

      toast.success(
        action === 'ACCEPT'
          ? 'Odometer reading accepted and payout hold released'
          : `Distance adjusted to ${adjustedDistanceKm} km and payout hold released`
      )
      onSuccess?.()
      onClose()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to resolve distance variance.'
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="resolve-variance-title"
        className="relative bg-surface border border-border w-full max-w-lg rounded-2xl shadow-2xl p-6 z-10 animate-in fade-in-0 zoom-in-95 duration-150 space-y-5"
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-border pb-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2 py-0.5 rounded-md border border-purple-200">
                {tripCode}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 flex items-center gap-1">
                <AlertTriangle className="w-3 h-3 text-amber-600" />
                Variance Hold
              </span>
            </div>
            <h3 id="resolve-variance-title" className="text-lg font-bold text-text mt-1.5">
              Resolve Distance Variance
            </h3>
            {driverName && (
              <p className="text-xs text-text-muted mt-0.5">Assigned Driver: {driverName}</p>
            )}
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-text-muted hover:text-text hover:bg-page rounded-lg transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Comparison Metrics */}
        <div className="grid grid-cols-3 gap-2.5 text-center text-xs">
          <div className="p-2.5 bg-gray-50 rounded-xl border border-border">
            <span className="text-[10px] text-text-muted font-medium uppercase block flex items-center justify-center gap-1">
              <Gauge className="w-3 h-3 text-gray-500" />
              Odometer
            </span>
            <p className="text-sm font-bold text-text mt-0.5">{odometerDistanceKm.toFixed(1)} km</p>
          </div>

          <div className="p-2.5 bg-gray-50 rounded-xl border border-border">
            <span className="text-[10px] text-text-muted font-medium uppercase block flex items-center justify-center gap-1">
              <Navigation className="w-3 h-3 text-gray-500" />
              GPS Distance
            </span>
            <p className="text-sm font-bold text-text mt-0.5">
              {gpsDistanceKm != null ? `${gpsDistanceKm.toFixed(1)} km` : 'Missing'}
            </p>
          </div>

          <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200">
            <span className="text-[10px] text-amber-800 font-medium uppercase block">
              Variance
            </span>
            <p className="text-sm font-bold text-amber-700 mt-0.5">
              {discrepancyPercent != null ? `${discrepancyPercent.toFixed(1)}%` : 'N/A'}
            </p>
          </div>
        </div>

        {/* Driver Explanation */}
        {driverExplanation ? (
          <div className="p-3 bg-amber-50/70 border border-amber-200/90 rounded-xl space-y-1">
            <span className="text-[10px] font-bold text-amber-900 uppercase flex items-center gap-1">
              <FileText className="w-3 h-3 text-amber-700" />
              Driver's Explanation
            </span>
            <p className="text-xs text-amber-950 italic">"{driverExplanation}"</p>
          </div>
        ) : (
          <p className="text-xs text-text-muted italic bg-page p-2.5 rounded-lg border border-border">
            No driver explanation recorded on this trip.
          </p>
        )}

        {/* Resolution Form */}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {errorMessage && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-lg text-xs">
              {errorMessage}
            </div>
          )}

          {/* Action Selection */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-text">Resolution Action</label>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                onClick={() => setAction('ACCEPT')}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  action === 'ACCEPT'
                    ? 'border-primary bg-purple-50/60 ring-1 ring-primary'
                    : 'border-border bg-surface hover:bg-page'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-text">
                  <CheckCircle2 className={`w-3.5 h-3.5 ${action === 'ACCEPT' ? 'text-primary' : 'text-gray-400'}`} />
                  Accept Odometer
                </div>
                <p className="text-[11px] text-text-muted mt-1 leading-snug">
                  Approve recorded reading ({odometerDistanceKm.toFixed(1)} km)
                </p>
              </button>

              <button
                type="button"
                onClick={() => setAction('ADJUST')}
                className={`p-3 rounded-xl border text-left cursor-pointer transition-all ${
                  action === 'ADJUST'
                    ? 'border-primary bg-purple-50/60 ring-1 ring-primary'
                    : 'border-border bg-surface hover:bg-page'
                }`}
              >
                <div className="flex items-center gap-1.5 font-bold text-text">
                  <Gauge className={`w-3.5 h-3.5 ${action === 'ADJUST' ? 'text-primary' : 'text-gray-400'}`} />
                  Adjust Distance
                </div>
                <p className="text-[11px] text-text-muted mt-1 leading-snug">
                  Set authorized distance corridor
                </p>
              </button>
            </div>
          </div>

          {/* Adjusted Distance Input (Only when ADJUST chosen) */}
          {action === 'ADJUST' && (
            <div className="space-y-1">
              <label htmlFor="adjusted-distance-input" className="block text-xs font-semibold text-text">
                Authorized Distance (km) <span className="text-rose-500">*</span>
              </label>
              <input
                id="adjusted-distance-input"
                type="number"
                min="0.1"
                step="0.1"
                value={adjustedDistanceKm}
                onChange={(e) =>
                  setAdjustedDistanceKm(e.target.value === '' ? '' : Number(e.target.value))
                }
                placeholder="e.g. 42.5"
                required
                className="w-full px-3 py-2 text-xs bg-page border border-border rounded-xl text-text focus:outline-none focus:ring-1 focus:ring-primary"
              />
            </div>
          )}

          {/* Mandatory Audit Notes */}
          <div className="space-y-1">
            <label htmlFor="resolution-notes-input" className="block text-xs font-semibold text-text">
              Resolution Audit Notes <span className="text-rose-500">* (min 5 chars)</span>
            </label>
            <textarea
              id="resolution-notes-input"
              rows={3}
              value={resolutionNotes}
              onChange={(e) => setResolutionNotes(e.target.value)}
              placeholder="e.g. Verified road diversion with traffic update; accepted odometer distance."
              required
              className="w-full px-3 py-2 text-xs bg-page border border-border rounded-xl text-text focus:outline-none focus:ring-1 focus:ring-primary resize-none"
            />
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <Button type="button" variant="secondary" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              disabled={resolveMutation.isPending}
              className="bg-primary hover:bg-primary-dark text-white font-semibold text-xs"
            >
              {resolveMutation.isPending ? 'Releasing Hold...' : 'Confirm & Release Hold'}
            </Button>
          </div>
        </form>
      </div>
    </div>
  )
}
