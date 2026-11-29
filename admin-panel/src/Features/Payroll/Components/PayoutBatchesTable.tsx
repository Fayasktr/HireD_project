import { useState } from 'react'
import { Eye } from 'lucide-react'
import { Button, Modal } from '@/Components/Ui'
import type { PayoutBatch } from '../Types'

interface PayoutBatchesTableProps {
  batches: PayoutBatch[]
  isLoading?: boolean
}

export function PayoutBatchesTable({ batches, isLoading }: PayoutBatchesTableProps) {
  const [selectedBatch, setSelectedBatch] = useState<PayoutBatch | null>(null)

  return (
    <div className="space-y-4">
      <div className="bg-surface border border-border rounded-xl overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-surface-muted border-b border-border text-xs text-foreground-muted uppercase font-semibold">
              <tr>
                <th className="p-4">Batch Number</th>
                <th className="p-4">Settlement Date</th>
                <th className="p-4">Recipients</th>
                <th className="p-4">Trips Covered</th>
                <th className="p-4">Total Disbursed</th>
                <th className="p-4">Auditor</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-foreground-muted">
                    Loading disbursement batches...
                  </td>
                </tr>
              ) : batches.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-foreground-muted">
                    No historical disbursement batches found.
                  </td>
                </tr>
              ) : (
                batches.map((b) => (
                  <tr key={b.batchId} className="hover:bg-surface-muted/50 transition-colors">
                    <td className="p-4">
                      <div className="font-mono font-semibold text-foreground">{b.batchNumber}</div>
                      <div className="text-[11px] text-foreground-muted font-mono truncate max-w-xs" title={b.idempotencyKey}>
                        Key: {b.idempotencyKey}
                      </div>
                    </td>
                    <td className="p-4">
                      <div className="text-foreground">{new Date(b.settledAt).toLocaleDateString()}</div>
                      <div className="text-xs text-foreground-muted">
                        {new Date(b.settledAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true })}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="font-semibold text-foreground">{b.driversCount}</span>{' '}
                      <span className="text-xs text-foreground-muted">drivers</span>
                    </td>
                    <td className="p-4">
                      <span className="font-semibold text-foreground">{b.tripsCount}</span>{' '}
                      <span className="text-xs text-foreground-muted">trips</span>
                    </td>
                    <td className="p-4">
                      <div className="font-mono font-bold text-foreground">
                        ₹{b.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                      </div>
                    </td>
                    <td className="p-4">
                      <span className="text-xs font-medium text-foreground">
                        {b.settledByAdminName || '—'}
                      </span>
                    </td>
                    <td className="p-4">
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600">
                        {b.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <Button
                        type="button"
                        variant="secondary"
                        onClick={() => setSelectedBatch(b)}
                        className="text-xs py-1 px-2.5"
                      >
                        <Eye className="w-3.5 h-3.5 mr-1" />
                        View
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Batch Breakdown Modal */}
      <Modal
        isOpen={Boolean(selectedBatch)}
        onClose={() => setSelectedBatch(null)}
        title={`Disbursement Batch: ${selectedBatch?.batchNumber}`}
        className="max-w-2xl"
      >
        {selectedBatch && (
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-3 bg-surface-muted p-4 rounded-xl border border-border">
              <div>
                <div className="text-xs text-foreground-muted">Total Batch Amount</div>
                <div className="text-lg font-bold font-mono text-foreground mt-0.5">
                  ₹{selectedBatch.totalAmount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                </div>
              </div>
              <div>
                <div className="text-xs text-foreground-muted">Disbursed Recipients</div>
                <div className="text-lg font-bold font-mono text-foreground mt-0.5">
                  {selectedBatch.driversCount} Drivers
                </div>
              </div>
              <div>
                <div className="text-xs text-foreground-muted">Settlement Timestamp</div>
                <div className="text-xs font-mono text-foreground mt-1">
                  {new Date(selectedBatch.settledAt).toLocaleString('en-IN', { hour12: true })}
                </div>
              </div>
            </div>

            <div>
              <div className="text-xs font-semibold text-foreground-muted uppercase tracking-wider mb-2">
                Recipient Wallet Allocations
              </div>
              <div className="border border-border rounded-xl divide-y divide-border overflow-hidden">
                {selectedBatch.items.map((item) => (
                  <div key={item.driverId} className="p-3 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-foreground">{item.driverName}</span>
                      <span className="text-foreground-muted font-mono ml-2">({item.driverCode})</span>
                      <span className="text-foreground-muted ml-2">• {item.tripsCount} trips</span>
                    </div>
                    <div className="font-mono font-bold text-foreground">
                      ₹{item.amount.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {selectedBatch.notes && (
              <div className="text-xs text-foreground-muted bg-surface-muted p-3 rounded-lg">
                <span className="font-semibold text-foreground">Audit Notes:</span> {selectedBatch.notes}
              </div>
            )}

            <div className="flex justify-end pt-2">
              <Button type="button" variant="secondary" onClick={() => setSelectedBatch(null)}>
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
