import React from 'react'
import { Printer, CheckCircle, IndianRupee } from 'lucide-react'
import { Modal } from '@/Components/Ui/Modal'
import { Button } from '@/Components/Ui/Button'
import { MaskedAmount } from '@/Components/Ui/MaskedAmount'
import type { B2CInvoiceResponse } from '../Types'

interface B2CInvoiceModalProps {
  isOpen: boolean
  onClose: () => void
  invoice: B2CInvoiceResponse | null
}

export const B2CInvoiceModal: React.FC<B2CInvoiceModalProps> = ({
  isOpen,
  onClose,
  invoice,
}) => {
  if (!invoice) return null

  const handlePrint = () => {
    window.print()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="B2C Retail Tax Invoice (FR-1201)"
      description="Individual consumer trip billing statement with distance inclusions and GST breakdown."
      className="max-w-2xl"
    >
      <div className="space-y-4 print:p-0">
        {/* Invoice Header Card */}
        <div className="p-4 bg-surface border border-border rounded-xl space-y-3">
          <div className="flex items-start justify-between flex-wrap gap-2 border-b border-border pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-xs font-bold text-primary bg-purple-50 px-2.5 py-0.5 rounded-md border border-purple-200">
                  {invoice.invoiceNumber}
                </span>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 inline-flex items-center gap-1">
                  <CheckCircle className="w-3 h-3" />
                  Generated
                </span>
              </div>
              <h3 className="text-base font-bold text-text mt-1.5">{invoice.customerName}</h3>
              <p className="text-xs text-text-muted font-mono">{invoice.customerPhone}</p>
            </div>

            <div className="text-right text-xs">
              <span className="text-text-muted block">Trip Reference</span>
              <span className="font-mono font-bold text-text">{invoice.tripCode}</span>
              <span className="text-[11px] text-text-muted block mt-1">
                {new Date(invoice.invoicedAt).toLocaleDateString('en-IN', {
                  day: '2-digit',
                  month: 'short',
                  year: 'numeric',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <span className="text-text-muted">Applied Rate Package:</span>
            <span className="font-semibold text-text">{invoice.packageName}</span>
          </div>
        </div>

        {/* Itemized Line Items Table */}
        <div className="border border-border rounded-xl overflow-hidden bg-surface text-xs">
          <div className="grid grid-cols-12 bg-page p-2.5 font-semibold text-text border-b border-border text-[11px] uppercase tracking-wider">
            <div className="col-span-7">Item Description</div>
            <div className="col-span-2 text-center">Distance / Qty</div>
            <div className="col-span-3 text-right">Amount (₹)</div>
          </div>

          {/* Line 1: Base Package */}
          <div className="grid grid-cols-12 p-3 border-b border-border items-center">
            <div className="col-span-7">
              <span className="font-medium text-text block">Base Package Inclusions</span>
              <span className="text-[11px] text-text-muted">
                Covers up to {invoice.includedKm} km base distance
              </span>
            </div>
            <div className="col-span-2 text-center font-mono">{invoice.includedKm} km</div>
            <div className="col-span-3 text-right font-mono font-medium text-text">
              <MaskedAmount amount={invoice.basePrice} />
            </div>
          </div>

          {/* Line 2: Extra Distance Surcharge */}
          <div className="grid grid-cols-12 p-3 border-b border-border items-center">
            <div className="col-span-7">
              <span className="font-medium text-text block">Extra Distance Driven</span>
              <span className="text-[11px] text-text-muted">
                {invoice.actualKm} km total − {invoice.includedKm} km included (@ ₹{invoice.extraKmRate}/km)
              </span>
            </div>
            <div className="col-span-2 text-center font-mono">
              {invoice.extraKm > 0 ? `${invoice.extraKm} km` : '—'}
            </div>
            <div className="col-span-3 text-right font-mono font-medium text-text">
              <MaskedAmount amount={invoice.extraKmAmount} />
            </div>
          </div>

          {/* Subtotal */}
          <div className="grid grid-cols-12 p-2.5 bg-page/50 border-b border-border font-medium text-xs">
            <div className="col-span-9 text-right text-text-muted">Trip Subtotal:</div>
            <div className="col-span-3 text-right font-mono text-text">
              <MaskedAmount amount={invoice.totalAmount} />
            </div>
          </div>

          {/* GST */}
          <div className="grid grid-cols-12 p-2.5 bg-page/50 border-b border-border font-medium text-xs">
            <div className="col-span-9 text-right text-text-muted">GST Tax (18%):</div>
            <div className="col-span-3 text-right font-mono text-text">
              <MaskedAmount amount={invoice.taxAmount} />
            </div>
          </div>

          {/* Net Payable */}
          <div className="grid grid-cols-12 p-3 bg-purple-50/60 font-bold text-sm">
            <div className="col-span-8 flex items-center gap-1.5 text-text">
              <IndianRupee className="w-4 h-4 text-primary" />
              <span>Net Amount Payable:</span>
            </div>
            <div className="col-span-4 text-right font-mono text-primary text-base">
              <MaskedAmount amount={invoice.netPayable} />
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-2 border-t border-border print:hidden">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handlePrint}
            className="flex items-center gap-1.5 text-xs"
          >
            <Printer className="w-3.5 h-3.5 text-text-muted" />
            <span>Print Invoice</span>
          </Button>

          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  )
}
