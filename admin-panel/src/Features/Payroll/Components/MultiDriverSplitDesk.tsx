import { useState } from 'react'
import { GitFork, Lock, ShieldCheck, AlertCircle, Plus, Trash2, CheckCircle2 } from 'lucide-react'
import { Button, Input, Textarea } from '@/Components/Ui'
import type { MultiDriverSplitPayload } from '../Types'

interface MultiDriverSplitDeskProps {
  onFreezeOrder: (orderId: string, notes?: string) => Promise<{ frozenDriverShare: number }>
  onSplitPayout: (payload: MultiDriverSplitPayload) => Promise<void>
  isSubmitting?: boolean
}

export function MultiDriverSplitDesk({
  onFreezeOrder,
  onSplitPayout,
  isSubmitting = false,
}: MultiDriverSplitDeskProps) {
  const [orderId, setOrderId] = useState('o1000000-0000-0000-0000-000000000001')
  const [isFrozen, setIsFrozen] = useState(false)
  const [frozenPool, setFrozenPool] = useState<number>(800.0)
  const [freezeNotes, setFreezeNotes] = useState('Pre-payout audit complete, revenue snapshot locked')
  const [allocations, setAllocations] = useState<Array<{ driverId: string; tripId: string; amount: number; notes: string }>>([
    {
      driverId: 'd1000000-0000-0000-0000-000000000001',
      tripId: 't1000000-0000-0000-0000-000000000001',
      amount: 450.0,
      notes: 'Leg 1: Initial transit prior to vehicle breakdown',
    },
    {
      driverId: 'd2000000-0000-0000-0000-000000000002',
      tripId: 't2000000-0000-0000-0000-000000000002',
      amount: 350.0,
      notes: 'Leg 2: Rescue recovery and final delivery dropoff',
    },
  ])
  const [statusMessage, setStatusMessage] = useState('')

  const allocatedTotal = allocations.reduce((sum, a) => sum + (Number(a.amount) || 0), 0)
  const centsDifference = Math.round(frozenPool * 100) - Math.round(allocatedTotal * 100)
  const isBalanced = centsDifference === 0

  const handleFreeze = async () => {
    if (!orderId.trim()) return
    const res = await onFreezeOrder(orderId.trim(), freezeNotes)
    setIsFrozen(true)
    if (res?.frozenDriverShare) {
      setFrozenPool(res.frozenDriverShare)
    }
    setStatusMessage('Order payroll frozen successfully. Payout pool unlocked for multi-driver allocation.')
  }

  const handleAddLeg = () => {
    setAllocations([
      ...allocations,
      {
        driverId: '',
        tripId: '',
        amount: 0,
        notes: `Leg ${allocations.length + 1} transit allocation`,
      },
    ])
  }

  const handleRemoveLeg = (idx: number) => {
    if (allocations.length <= 1) return
    setAllocations(allocations.filter((_, i) => i !== idx))
  }

  const handleAllocationChange = (
    index: number,
    field: 'driverId' | 'tripId' | 'amount' | 'notes',
    val: string | number
  ) => {
    const updated = [...allocations]
    updated[index] = { ...updated[index], [field]: val }
    setAllocations(updated)
  }

  const handleSubmitSplit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isBalanced || allocations.length === 0) return

    await onSplitPayout({
      orderId: orderId.trim(),
      allocations: allocations.map((a) => ({
        driverId: a.driverId.trim(),
        tripId: a.tripId.trim(),
        amount: Number(a.amount),
        notes: a.notes,
      })),
      notes: 'Exact penny split allocation approved by operations lead',
    })

    setStatusMessage('Multi-driver split payout successfully credited to respective driver wallets.')
  }

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* Notice Banner */}
      <div className="bg-surface border border-border rounded-xl p-4 flex items-start gap-3">
        <GitFork className="w-5 h-5 text-primary shrink-0 mt-0.5" />
        <div className="text-sm">
          <span className="font-semibold text-foreground">ADM-032 Multi-Driver Split Policy:</span>{' '}
          <span className="text-foreground-muted">
            When an ongoing trip is interrupted (e.g. breakdown or vehicle replacement) and rescued by another driver,
            the order's frozen driver payout pool must be distributed across legs with exact penny conservation
            (₹0.00 unallocated cents).
          </span>
        </div>
      </div>

      {statusMessage && (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-700 px-4 py-3 rounded-xl text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* Step 1: Order Payroll Freeze */}
      <div className="bg-surface border border-border rounded-xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-primary" />
            <span className="font-semibold text-foreground">Step 1: Commercial Order Revenue Freezing (ADM-031)</span>
          </div>
          <span
            className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
              isFrozen ? 'bg-emerald-500/10 text-emerald-600' : 'bg-amber-500/10 text-amber-600'
            }`}
          >
            {isFrozen ? 'PAYROLL FROZEN' : 'UNLOCKED'}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label="Target Completed Order UUID"
            value={orderId}
            onChange={(e) => setOrderId(e.target.value)}
            disabled={isFrozen}
            required
          />
          <Input
            label="Frozen Driver Payout Pool (₹)"
            type="number"
            value={frozenPool}
            onChange={(e) => setFrozenPool(Number(e.target.value))}
            disabled={!isFrozen}
            helperText="Total wallet pool to divide across drivers."
          />
        </div>

        <div>
          <Textarea
            label="Freeze Reason & Notes"
            value={freezeNotes}
            onChange={(e) => setFreezeNotes(e.target.value)}
            disabled={isFrozen}
            placeholder="Audit notes or reasons for locking revenue"
            rows={2}
          />
        </div>

        {!isFrozen && (
          <div className="flex justify-end pt-2">
            <Button
              type="button"
              variant="primary"
              onClick={handleFreeze}
              disabled={isSubmitting || !orderId.trim()}
              className="flex items-center gap-1.5"
            >
              <Lock className="w-4 h-4" />
              <span>Freeze Order Revenue</span>
            </Button>
          </div>
        )}
      </div>

      {/* Step 2: Multi-Driver Split Allocation Form */}
      <form onSubmit={handleSubmitSplit} className="bg-surface border border-border rounded-xl p-6 shadow-sm space-y-6">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <div className="flex items-center gap-2">
            <GitFork className="w-4 h-4 text-primary" />
            <span className="font-semibold text-foreground">Step 2: Payout Pool Allocation per Transit Leg</span>
          </div>
          <Button type="button" variant="secondary" onClick={handleAddLeg} className="text-xs py-1 px-3">
            <Plus className="w-3.5 h-3.5 mr-1" />
            Add Leg
          </Button>
        </div>

        {/* Allocations Table */}
        <div className="space-y-4">
          {allocations.map((leg, idx) => (
            <div key={idx} className="p-4 bg-surface-muted/40 rounded-xl border border-border space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-foreground uppercase tracking-wider">
                  Leg #{idx + 1}
                </span>
                {allocations.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveLeg(idx)}
                    className="text-xs text-rose-500 hover:text-rose-700 flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Remove</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <Input
                  label="Driver UUID"
                  value={leg.driverId}
                  onChange={(e) => handleAllocationChange(idx, 'driverId', e.target.value)}
                  placeholder="d1000000-..."
                  required
                />
                <Input
                  label="Trip UUID"
                  value={leg.tripId}
                  onChange={(e) => handleAllocationChange(idx, 'tripId', e.target.value)}
                  placeholder="t1000000-..."
                  required
                />
                <Input
                  label="Allocated Amount (₹)"
                  type="number"
                  step="0.01"
                  value={leg.amount}
                  onChange={(e) => handleAllocationChange(idx, 'amount', Number(e.target.value))}
                  required
                />
              </div>

              <Input
                label="Leg Justification"
                value={leg.notes}
                onChange={(e) => handleAllocationChange(idx, 'notes', e.target.value)}
                placeholder="e.g. Leg 1 initial route transit..."
              />
            </div>
          ))}
        </div>

        {/* Penny Balance Verification Indicator */}
        <div
          className={`p-4 rounded-xl border flex items-center justify-between ${
            isBalanced
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-800'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {isBalanced ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0" />
            )}
            <div>
              <div className="text-sm font-semibold">
                {isBalanced
                  ? 'Exact Penny Conservation Verified (₹0.00 difference)'
                  : `Allocation Discrepancy: ${centsDifference > 0 ? `+₹${(centsDifference / 100).toFixed(2)} unallocated` : `-₹${Math.abs(centsDifference / 100).toFixed(2)} over-allocated`}`}
              </div>
              <div className="text-xs opacity-80">
                Total Allocated: ₹{allocatedTotal.toFixed(2)} / Frozen Pool: ₹{frozenPool.toFixed(2)}
              </div>
            </div>
          </div>
          <div className="font-mono text-sm font-bold">
            {isBalanced ? 'BALANCED' : 'IMBALANCED'}
          </div>
        </div>

        {/* Submit Action */}
        <div className="flex justify-end pt-2">
          <Button
            type="submit"
            variant="primary"
            disabled={!isBalanced || isSubmitting}
            className="flex items-center gap-2"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Confirm Multi-Driver Payout Split</span>
          </Button>
        </div>
      </form>
    </div>
  )
}
