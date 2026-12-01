import { useId, useState, type FormEvent } from 'react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { MaskedAmount } from '@/Components/Ui/MaskedAmount'
import { toast } from '@/Store/UseToastStore'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { useUpdateTripOutsourcedShare } from '../Hooks/UseTripQueries'
import type { Trip } from '../Types'

const statusLabel = {
  MISSING: 'Share required',
  ADMIN_CONFIRMATION: 'Awaiting Admin confirmation',
  LEAD_HEAD_SIGN_OFF: 'Awaiting Lead/Head sign-off',
  AGREED: 'Share approved',
  REJECTED: 'Share rejected',
} as const

export function OutsourcedShareCard({ trip }: { trip: Trip }) {
  const { hasRole } = usePermission()
  const mutation = useUpdateTripOutsourcedShare()
  const amountId = useId()
  const notesId = useId()
  const [editing, setEditing] = useState(false)
  const [amount, setAmount] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState('')
  const currentAmount = trip.payoutSnapshot?.outsourcedAmount ?? trip.outsourcedAmount
  const status = trip.outsourcedShareStatus
  const pending = status === 'ADMIN_CONFIRMATION' || status === 'LEAD_HEAD_SIGN_OFF'
  const canEdit = hasRole('SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE') &&
    !pending && trip.status !== 'CANCELLED' && trip.payoutStatus !== 'CREDITED'

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    try {
      const result = await mutation.mutateAsync({
        tripId: trip.id,
        outsourcedAmount: Number(amount),
        notes: notes.trim() || undefined,
      })
      toast.success(result.reviewStage ? statusLabel[result.reviewStage] : 'Outsourced share saved.')
      setEditing(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save outsourced share.')
    }
  }

  return (
    <section className="space-y-3 rounded-2xl border border-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-bold text-text">Outsourced driver share</h3>
        {status && <span className="text-xs font-medium text-text-muted">{statusLabel[status]}</span>}
      </div>
      {currentAmount != null && <MaskedAmount amount={currentAmount} />}
      {status == null && trip.payoutSnapshot?.isHeldForReview && trip.payoutSnapshot.holdReason && (
        <p className="text-xs text-amber-700">{trip.payoutSnapshot.holdReason}</p>
      )}
      {canEdit && !editing && (
        <Button size="sm" variant="outline" onClick={() => {
          setAmount(currentAmount ? String(currentAmount) : '')
          setNotes('')
          setError('')
          setEditing(true)
        }}>
          {status === 'MISSING' ? 'Set agreed share' : 'Edit agreed share'}
        </Button>
      )}
      {canEdit && editing && (
        <form onSubmit={save} className="space-y-3">
          <Input id={amountId} label="Agreed share (₹)" type="number" min="0.01" max="99999999.99"
            step="0.01" required value={amount} onChange={event => setAmount(event.target.value)} />
          <Input id={notesId} label="Adjustment reason" maxLength={1000} value={notes}
            required={currentAmount != null && Number(amount) !== currentAmount}
            onChange={event => setNotes(event.target.value)} />
          {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
          <div className="flex gap-2">
            <Button type="submit" size="sm" disabled={mutation.isPending}>Save share</Button>
            <Button type="button" size="sm" variant="secondary" disabled={mutation.isPending}
              onClick={() => setEditing(false)}>Cancel</Button>
          </div>
        </form>
      )}
    </section>
  )
}
