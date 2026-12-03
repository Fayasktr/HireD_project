import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Receipt, Eye, ChevronLeft, ChevronRight, RefreshCw } from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { formatCurrency } from '@/Features/Reports/Utils/Formatters'
import { useB2CTrips, useGenerateB2CInvoice } from '@/Features/Trips/Hooks/UseB2CQueries'
import { B2CInvoiceModal } from '@/Features/Trips/Components/B2CInvoiceModal'
import type { B2CInvoiceResponse, Trip } from '@/Features/Trips/Types'
import { toast } from '@/Store/UseToastStore'

export const B2CTripsBillingPanel: React.FC = () => {
  const navigate = useNavigate()
  const [page, setPage] = useState(1)
  const [activeInvoice, setActiveInvoice] = useState<B2CInvoiceResponse | null>(null)
  const [generatingTripId, setGeneratingTripId] = useState<string | null>(null)

  const { data, isLoading, isError, error, refetch } = useB2CTrips(page, 20)
  const generateInvoiceMutation = useGenerateB2CInvoice()

  const items: Trip[] = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / 20))

  const handleGenerateInvoice = async (tripId: string) => {
    setGeneratingTripId(tripId)
    try {
      const invoice = await generateInvoiceMutation.mutateAsync(tripId)
      setActiveInvoice(invoice)
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate B2C invoice')
    } finally {
      setGeneratingTripId(null)
    }
  }

  if (isLoading) {
    return (
      <div className="bg-surface border border-border rounded-2xl p-6 space-y-3">
        {[1, 2, 3].map((row) => (
          <div key={row} className="h-12 bg-gray-100 rounded-xl animate-pulse" />
        ))}
      </div>
    )
  }

  if (isError) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 sm:gap-4 text-xs text-rose-800">
        <span>{error instanceof Error ? error.message : 'Failed to load B2C trips.'}</span>
        <Button type="button" size="sm" variant="outline" onClick={() => refetch()}>
          <RefreshCw className="w-3.5 h-3.5 mr-1.5" />
          Retry
        </Button>
      </div>
    )
  }

  return (
    <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-2xs">
      <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-border flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-slate-900">B2C Individual Trip Billing</h2>
          <p className="text-xs text-slate-500">Retail trips can be invoiced individually after completion.</p>
        </div>
        <span className="text-xs font-semibold text-slate-500">{total} trips</span>
      </div>

      {items.length === 0 ? (
        <div className="p-10 text-center text-xs text-slate-500">
          No B2C trips found for your assigned regions.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-border text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3 px-4">Trip</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Type / Package</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Billing</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {items.map((trip) => {
                const b2c = trip.b2cDetail
                const isBilled = Boolean(b2c?.invoicedAt)
                return (
                  <tr key={trip.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-4 font-mono font-semibold text-primary">
                      {trip.tripCode || trip.id.slice(0, 8)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-900">{b2c?.customerName || trip.clientName}</div>
                      <div className="text-[11px] text-slate-500">{b2c?.customerPhone || '-'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="font-medium text-slate-800">
                        {trip.b2cType === 'ROUND_TRIP' ? 'Round Trip' : 'One Way'}
                      </span>
                      <div className="text-[11px] text-slate-500">{b2c?.package?.name || 'Standard'}</div>
                    </td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {trip.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-semibold text-slate-900">
                      {formatCurrency(trip.tripAmount ?? b2c?.package?.fixedPrice ?? 0)}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          isBilled
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-amber-50 text-amber-700 border-amber-200'
                        }`}
                      >
                        {isBilled ? 'Billed' : 'Unbilled'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => handleGenerateInvoice(trip.id)}
                          disabled={generateInvoiceMutation.isPending || (trip.status !== 'COMPLETED' && trip.status !== 'CLOSED')}
                          className="text-xs h-7 px-2.5"
                        >
                          <Receipt className="w-3.5 h-3.5 mr-1" />
                          {generatingTripId === trip.id ? 'Loading...' : isBilled ? 'View Invoice' : 'Invoice'}
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => navigate(`/trips/${trip.id}`)}
                          className="text-xs h-7 px-2.5"
                        >
                          <Eye className="w-3.5 h-3.5 mr-1" />
                          Inspect
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="px-5 py-3 border-t border-border flex items-center justify-between text-xs text-slate-500">
          <span>
            Page {page} of {totalPages}
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="w-4 h-4" />
            </Button>
            <Button
              type="button"
              size="sm"
              variant="outline"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}

      <B2CInvoiceModal
        isOpen={Boolean(activeInvoice)}
        onClose={() => setActiveInvoice(null)}
        invoice={activeInvoice}
      />
    </div>
  )
}
