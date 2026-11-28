import React, { useState } from 'react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { Textarea } from '@/Components/Ui/Textarea'
import { Alert } from '@/Components/Ui/Alert'
import {
  usePendingBackdatedReviews,
  useApproveBackdatedTrip,
  useRejectBackdatedTrip,
} from '../Hooks/UseTripQueries'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import { toast } from '@/Store/UseToastStore'
import { ShieldCheck, XCircle, Clock, Gauge, User, AlertTriangle, FileText } from 'lucide-react'
import type { BackdatedReviewItem } from '../Types'

interface PendingBackdatedReviewsModalProps {
  isOpen: boolean
  onClose: () => void
  onSuccess?: () => void
}

export const PendingBackdatedReviewsModal: React.FC<PendingBackdatedReviewsModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
}) => {
  const currentAdmin = useAuthStore((state) => state.admin)
  const [rejectingItem, setRejectingItem] = useState<BackdatedReviewItem | null>(null)
  const [rejectionReason, setRejectionReason] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const { data, isLoading, refetch } = usePendingBackdatedReviews({ page: 1, limit: 20 })
  const approveMutation = useApproveBackdatedTrip()
  const rejectMutation = useRejectBackdatedTrip()

  const pendingItems = data?.items || []

  if (!isOpen) return null

  const handleApprove = async (item: BackdatedReviewItem) => {
    setErrorMessage(null)
    // Anti-self-approval guard (FR-1202)
    if (item.creatorAdminId && currentAdmin?.id && item.creatorAdminId === currentAdmin.id) {
      toast.warning('Self-approval is prohibited per FR-1202. A second authorized administrator must verify this offline trip.')
      return
    }

    try {
      await approveMutation.mutateAsync(item.id)
      toast.success(`Offline trip ${item.code} approved and unlocked for billing`)
      refetch()
      onSuccess?.()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to approve offline trip.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  const handleConfirmReject = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!rejectingItem) return
    setErrorMessage(null)

    if (!rejectionReason.trim() || rejectionReason.trim().length < 5) {
      toast.warning('Rejection reason must be at least 5 characters.')
      return
    }

    try {
      await rejectMutation.mutateAsync({
        id: rejectingItem.id,
        reason: rejectionReason.trim(),
      })
      toast.success(`Offline trip ${rejectingItem.code} rejected`)
      setRejectingItem(null)
      setRejectionReason('')
      refetch()
      onSuccess?.()
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Failed to reject offline trip.')
      setErrorMessage(msg)
      toast.error(msg)
    }
  }

  return (
    <>
      <Modal
        isOpen={isOpen && !rejectingItem}
        onClose={onClose}
        title="Pending Back-Dated (Offline) Trip Reviews"
        description="Two-person maker-checker verification queue for manually recorded physical trips (FR-1106, FR-1202)"
        className="max-w-4xl"
      >
        <div className="space-y-4">
          {errorMessage && <Alert variant="error">{errorMessage}</Alert>}

          <div className="p-3 bg-purple-50 border border-purple-200 rounded-xl flex items-center justify-between text-xs text-purple-900">
            <span className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary shrink-0" />
              <span><strong>Maker-Checker Policy:</strong> Creators cannot approve their own back-dated submissions.</span>
            </span>
            <span className="font-bold bg-white px-2.5 py-0.5 rounded-full border border-purple-200 text-primary">
              {pendingItems.length} {pendingItems.length === 1 ? 'Trip Pending' : 'Trips Pending'}
            </span>
          </div>

          {isLoading ? (
            <div className="p-12 text-center text-xs text-text-muted">Loading pending reviews...</div>
          ) : pendingItems.length === 0 ? (
            <div className="p-12 text-center text-text-muted bg-gray-50 rounded-2xl border border-border space-y-2">
              <ShieldCheck className="w-8 h-8 text-emerald-500 mx-auto" />
              <p className="font-bold text-sm text-text">All Offline Trips Verified</p>
              <p className="text-xs">There are no pending back-dated trips requiring second-admin review at this time.</p>
            </div>
          ) : (
            <div className="space-y-3.5 max-h-[60vh] overflow-y-auto pr-1">
              {pendingItems.map((item) => {
                const isCreator = Boolean(
                  item.creatorAdminId && currentAdmin?.id && item.creatorAdminId === currentAdmin.id
                )
                const distanceKm =
                  item.odometerDistanceKm != null
                    ? item.odometerDistanceKm
                    : (item.endOdometerReading || 0) - (item.startOdometerReading || 0)

                return (
                  <div
                    key={item.id}
                    data-testid={`backdated-review-card-${item.id}`}
                    className="p-4 bg-surface border border-border rounded-xl shadow-2xs space-y-3 hover:border-primary/40 transition-all"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-gray-100 pb-2.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                          {item.code}
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 uppercase tracking-wider">
                          Pending Review
                        </span>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200 uppercase tracking-wider">
                          Manual Evidence
                        </span>
                      </div>

                      <div className="text-[11px] text-text-muted flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" />
                        <span>Logged {new Date(item.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                      <div>
                        <span className="text-text-muted block text-[10px] uppercase font-semibold">Driver</span>
                        <span className="font-bold text-text flex items-center gap-1 mt-0.5">
                          <User className="w-3.5 h-3.5 text-primary" />
                          {item.driver?.fullName || 'Assigned Driver'} ({item.driver?.driverCode || 'Active'})
                        </span>
                      </div>

                      <div>
                        <span className="text-text-muted block text-[10px] uppercase font-semibold">Odometer Readings</span>
                        <span className="font-bold text-text flex items-center gap-1 mt-0.5">
                          <Gauge className="w-3.5 h-3.5 text-primary" />
                          {item.startOdometerReading ?? 0} km → {item.endOdometerReading ?? 0} km ({distanceKm} km)
                        </span>
                      </div>

                      <div>
                        <span className="text-text-muted block text-[10px] uppercase font-semibold">Scheduled Past Time</span>
                        <span className="font-semibold text-text mt-0.5 block">
                          {new Date(item.scheduledAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour12: true })}
                        </span>
                      </div>
                    </div>

                    {item.justification && (
                      <div className="p-2.5 bg-gray-50 rounded-lg border border-gray-100 text-xs">
                        <div className="flex items-center gap-1 font-semibold text-text-muted text-[10px] uppercase">
                          <FileText className="w-3 h-3 text-text-muted" />
                          Audit Justification
                        </div>
                        <p className="text-text italic mt-0.5">{item.justification}</p>
                      </div>
                    )}

                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-gray-100">
                      {isCreator ? (
                        <span
                          data-testid="anti-self-approval-notice"
                          className="text-[11px] font-semibold text-amber-700 bg-amber-50 px-2.5 py-1 rounded-md border border-amber-200 inline-flex items-center gap-1.5"
                        >
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
                          Awaiting Second Reviewer (You logged this trip)
                        </span>
                      ) : (
                        <span className="text-[11px] text-text-muted">
                          Authorized reviewer verification required
                        </span>
                      )}

                      <div className="flex items-center gap-2 self-end sm:self-auto">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setRejectingItem(item)}
                          disabled={rejectMutation.isPending || approveMutation.isPending}
                          className="border-rose-200 text-rose-700 hover:bg-rose-50 text-xs cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          <span>Reject</span>
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          onClick={() => handleApprove(item)}
                          disabled={isCreator || approveMutation.isPending || rejectMutation.isPending}
                          className={`text-xs cursor-pointer ${
                            isCreator
                              ? 'bg-gray-200 text-gray-500 cursor-not-allowed'
                              : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Approve Offline Trip</span>
                        </Button>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          <div className="flex justify-end pt-3 border-t border-border">
            <Button type="button" variant="secondary" onClick={onClose} className="cursor-pointer">
              Close
            </Button>
          </div>
        </div>
      </Modal>

      {/* Reject Reason Confirmation Modal */}
      {rejectingItem && (
        <Modal
          isOpen={Boolean(rejectingItem)}
          onClose={() => setRejectingItem(null)}
          title={`Reject Offline Trip — ${rejectingItem.code}`}
          description="Provide a mandatory justification for rejecting this back-dated physical record"
          className="max-w-lg"
        >
          <form onSubmit={handleConfirmReject} className="space-y-4">
            <div>
              <label htmlFor="rejection-reason" className="text-xs font-semibold text-text block mb-1">
                Rejection Reason (min 5 characters) <span className="text-rose-500">*</span>
              </label>
              <Textarea
                id="rejection-reason"
                rows={3}
                required
                placeholder="Explain why this offline trip is rejected (e.g. odometer readings conflict with physical vehicle inspection)..."
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setRejectingItem(null)}
                disabled={rejectMutation.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={rejectMutation.isPending || rejectionReason.trim().length < 5}
                className="bg-rose-600 hover:bg-rose-700 text-white"
              >
                {rejectMutation.isPending ? 'Rejecting...' : 'Confirm Rejection'}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </>
  )
}
