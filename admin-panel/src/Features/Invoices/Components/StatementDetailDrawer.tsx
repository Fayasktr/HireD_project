import { useState } from 'react'
import { StatementAdjustmentModal } from './StatementAdjustmentModal'
import { Link } from 'react-router-dom'
import { X, Building2, ShieldCheck, ShieldAlert, Send, FileEdit, Truck, Mail, Phone, CreditCard, CheckCircle2, XCircle, Landmark, FileDown, FileText, FileSpreadsheet, Download, ExternalLink } from 'lucide-react'
import { Button } from '@/Components/Ui'
import { useAuthStore } from '@/Features/Auth/Store/AuthStore'
import { TRIPS } from '@/Lib/Constants'
import type { Statement } from '../Types'
import { statementApi } from '../Api/StatementApi'
import {
  triggerDownload,
  exportSingleStatementCsv,
  exportSingleStatementExcel,
  printOrDownloadInvoicePdf,
} from '../Utils/InvoicesExport'

interface StatementDetailDrawerProps {
  isOpen: boolean
  onClose: () => void
  statement: Statement | null
  isLoadingDetails?: boolean
  onSignOff: (statement: Statement) => void
  onVerify: (statement: Statement) => void
  onPublish: (statement: Statement) => void
  onSettle?: (statement: Statement) => void
}

export function StatementDetailDrawer({
  isOpen,
  onClose,
  statement,
  isLoadingDetails = false,
  onSignOff,
  onVerify,
  onPublish,
  onSettle,
}: StatementDetailDrawerProps) {
  const [adjusting, setAdjusting] = useState(false)
  const currentAdmin = useAuthStore((state) => state.admin)
  if (!isOpen || !statement) return null

  const isSameMaker = Boolean(
    currentAdmin &&
      ((statement.firstApproverAdminId && currentAdmin.id === statement.firstApproverAdminId) ||
        (statement.creatorAdminId && currentAdmin.id === statement.creatorAdminId))
  )

  const getStatusBadge = (status: Statement['status']) => {
    switch (status) {
      case 'PAID':
      case 'SETTLED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-teal-50 text-teal-800 border border-teal-200 uppercase">
            <CheckCircle2 className="w-3 h-3 text-teal-600" /> Settled
          </span>
        )
      case 'REJECTED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-800 border border-rose-200 uppercase">
            <XCircle className="w-3 h-3 text-rose-600" /> Rejected
          </span>
        )
      case 'DRAFT':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-700 border border-gray-200 uppercase">
            <FileEdit className="w-3 h-3" /> Draft
          </span>
        )
      case 'PENDING_VERIFICATION':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 uppercase">
            <ShieldAlert className="w-3 h-3" /> Pending 2nd Verify
          </span>
        )
      case 'VERIFIED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 uppercase">
            <ShieldCheck className="w-3 h-3" /> Dual Verified
          </span>
        )
      case 'PUBLISHED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200 uppercase">
            <Send className="w-3 h-3" /> Published
          </span>
        )
    }
  }

  const handleExportPdf = () => {
    printOrDownloadInvoicePdf(statement, statement.lineItems || [])
  }

  const handleExportExcel = async () => {
    try {
      const blob = await statementApi.downloadStatementExport(statement.id, 'excel')
      triggerDownload(blob, `invoice_${statement.statementNumber}.xlsx`, 'application/vnd.ms-excel')
    } catch {
      exportSingleStatementExcel(statement, statement.lineItems || [])
    }
  }

  const handleExportCsv = async () => {
    try {
      const blob = await statementApi.downloadStatementExport(statement.id, 'csv')
      triggerDownload(blob, `invoice_${statement.statementNumber}.csv`, 'text/csv;charset=utf-8;')
    } catch {
      exportSingleStatementCsv(statement, statement.lineItems || [])
    }
  }

  return (
    <div className="fixed inset-0 z-50 overflow-hidden">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      <div className="fixed inset-y-0 right-0 w-[80vw] max-w-[80vw] md:w-[40vw] md:max-w-[40vw] lg:w-[40vw] lg:max-w-[40vw] flex">
        <div className="w-full bg-surface border-l border-border shadow-xl flex flex-col justify-between">
          {/* Header */}
          <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between">
            <div>
              <div className="flex items-center gap-2.5">
                <span className="text-base font-bold font-mono text-primary">
                  {statement.statementNumber}
                </span>
                {getStatusBadge(statement.status)}
              </div>
              <p className="text-xs text-text-muted mt-1">
                Month-End Billing Statement for {statement.month}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl border border-border text-text-muted hover:text-text hover:bg-page transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body Content */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            {/* Invoice Export Quick Actions Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-xl bg-purple-50/70 border border-purple-200/80 shadow-2xs">
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#6F2794]">
                <FileDown className="w-4 h-4" />
                <span>Export Invoice &amp; Statement:</span>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportPdf}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#6F2794] text-white hover:bg-[#5C1E7D] shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Download Official PDF Invoice"
                  aria-label="Download PDF Invoice"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>PDF Invoice</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportExcel}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 text-white hover:bg-emerald-700 shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Export Excel Breakdown with Line Items"
                  aria-label="Export Excel Spreadsheet"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5" />
                  <span>Excel (.xlsx)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-white border border-slate-300 text-slate-700 hover:bg-slate-50 shadow-2xs transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Export Raw CSV Ledger"
                  aria-label="Export CSV Ledger"
                >
                  <Download className="w-3.5 h-3.5 text-slate-500" />
                  <span>CSV</span>
                </button>
              </div>
            </div>
            {/* Rejection Alert if rejected */}
            {statement.rejectionReason && (
              <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-900 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold">Returned from 2nd Verification:</span>
                  <p className="mt-0.5 text-rose-800">{statement.rejectionReason}</p>
                </div>
              </div>
            )}

            {/* Financial Overview Cards */}
            {(() => {
              const expensesAmount = Number(statement.invoiceTotal != null ? statement.invoiceTotal - statement.totalTripAmount : statement.totalExpenses ?? 0)
              const totalBillAmount = Number(statement.totalTripAmount || 0) + expensesAmount
              return (
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div className="p-3 bg-page/70 border border-border rounded-xl">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted block">
                      Total Amount
                    </span>
                    <span className="text-sm sm:text-base font-bold text-text mt-0.5 block">
                      ₹{totalBillAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-3 bg-page/70 border border-border rounded-xl">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-emerald-800 block">
                      Driver Net Payout
                    </span>
                    <span className="text-sm sm:text-base font-bold text-emerald-900 mt-0.5 block">
                      ₹{statement.totalDriverShare.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="p-3 bg-page/70 border border-border rounded-xl">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-800 block">
                      Approved Expenses
                    </span>
                    <span className="text-sm sm:text-base font-bold text-amber-900 mt-0.5 block">
                      ₹{expensesAmount.toLocaleString('en-IN')}
                    </span>
                  </div>
                  {(statement.status === 'PUBLISHED' || statement.status === 'PAID') && (
                    <div className="p-3 bg-page/70 border border-border rounded-xl">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted block">
                        Outstanding Balance
                      </span>
                      <span className="text-sm sm:text-base font-bold text-text mt-0.5 block">
                        ₹{(statement.outstandingBalance ?? Math.max(0, totalBillAmount - Number(statement.amountPaid ?? 0))).toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                      </span>
                    </div>
                  )}
                  <div className="p-3 bg-page/70 border border-border rounded-xl col-span-2 sm:col-span-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-text-muted block">
                      Closed Trips
                    </span>
                    <span className="text-sm sm:text-base font-bold text-text mt-0.5 block font-mono">
                      {statement.tripsCount}
                    </span>
                  </div>
                </div>
              )
            })()}

            {(Boolean(statement.creditNoteTotal) || Boolean(statement.refundTotal)) && (
              <div className="flex gap-4 text-sm text-text-muted">
                <span>Credit notes ₹{Number(statement.creditNoteTotal ?? 0).toLocaleString('en-IN')}</span>
                <span>Bank refunds ₹{Number(statement.refundTotal ?? 0).toLocaleString('en-IN')}</span>
              </div>
            )}

            {/* Partner Details */}
            <div className="p-4 bg-page/50 border border-border rounded-xl">
              <div className="flex items-center gap-2 mb-3">
                <Building2 className="w-4 h-4 text-primary" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-text">
                  Corporate Client Details
                </h4>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <span className="text-text-muted block text-[11px]">Legal Entity</span>
                  <span className="font-semibold text-text">{statement.companyName}</span>
                </div>
                <div>
                  <span className="text-text-muted block text-[11px]">Primary SPOC</span>
                  <span className="text-text">{statement.companyContactPerson || 'Corporate Accounts'}</span>
                </div>
                {statement.companyContactEmail && (
                  <div className="flex items-center gap-1.5 text-text-muted">
                    <Mail className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono text-xs">{statement.companyContactEmail}</span>
                  </div>
                )}
                {statement.companyContactPhone && (
                  <div className="flex items-center gap-1.5 text-text-muted">
                    <Phone className="w-3.5 h-3.5 shrink-0" />
                    <span className="font-mono text-xs">{statement.companyContactPhone}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Two-Person Verification Timeline */}
            <div className="p-4 bg-surface border border-border rounded-xl shadow-2xs">
              <h4 className="text-xs font-bold uppercase tracking-wider text-text mb-3 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-indigo-600" />
                Dual-Admin Verification Governance Trail
              </h4>
              <div className="space-y-3 relative pl-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-border">
                {/* 1. Created */}
                <div className="relative">
                  <div className="w-2 h-2 rounded-full bg-primary absolute -left-[19px] top-1.5" />
                  <p className="text-xs font-semibold text-text">Draft Batch Generated</p>
                  <p className="text-[11px] text-text-muted">
                    {statement.creatorAdminId
                      ? `Manually generated by ${statement.creatorAdminEmail || statement.creatorAdminId}`
                      : 'Generated by Automated Month-End Scheduler (Hourly Job)'}{' '}
                    on{' '}
                    {new Date(statement.createdAt).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                      hour12: true,
                    })}
                  </p>
                </div>

                {/* 2. First Approver Sign-Off */}
                <div className="relative">
                  <div
                    className={`w-2 h-2 rounded-full absolute -left-[19px] top-1.5 ${
                      statement.firstVerifiedAt ? 'bg-indigo-600' : 'bg-gray-300'
                    }`}
                  />
                  <p className="text-xs font-semibold text-text">1st Verification: Initial Sign-Off</p>
                  <p className="text-[11px] text-text-muted">
                    {statement.firstVerifiedAt
                      ? `Signed off by ${statement.firstApproverAdminEmail || statement.firstApproverAdminId || statement.creatorAdminEmail || 'Admin'} on ${new Date(statement.firstVerifiedAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                          hour12: true,
                        })}`
                      : 'Pending initial admin review and sign-off.'}
                  </p>
                </div>

                {/* 3. Second Admin Verification */}
                <div className="relative">
                  <div
                    className={`w-2 h-2 rounded-full absolute -left-[19px] top-1.5 ${
                      statement.secondVerifiedAt ? 'bg-emerald-600' : 'bg-gray-300'
                    }`}
                  />
                  <p className="text-xs font-semibold text-text">2nd Verification: Secondary Admin Audit</p>
                  <p className="text-[11px] text-text-muted">
                    {statement.secondVerifiedAt
                      ? `Audited & Approved by ${statement.verifierAdminEmail || statement.verifierAdminId} on ${new Date(
                          statement.secondVerifiedAt
                        ).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                          hour12: true,
                        })}`
                      : 'Must be verified by an administrator distinct from the first approver.'}
                  </p>
                </div>

                {/* 4. Publication & Email Dispatch */}
                <div className="relative">
                  <div
                    className={`w-2 h-2 rounded-full absolute -left-[19px] top-1.5 ${
                      statement.publishedAt ? 'bg-blue-600' : 'bg-gray-300'
                    }`}
                  />
                  <p className="text-xs font-semibold text-text">Portal Publication & Client Dispatch</p>
                  <p className="text-[11px] text-text-muted">
                    {statement.publishedAt
                      ? `Published on ${new Date(statement.publishedAt).toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                          hour12: true,
                        })}${statement.emailDispatched ? ` • Email dispatched to ${statement.emailRecipient || statement.companyContactEmail || 'Partner SPOC'}` : ''}`
                      : 'Statement is not yet published to the B2B client.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Drivers Consolidated Payouts & Expenses (if present) */}
            {statement.drivers && statement.drivers.length > 0 && (
              <div className="p-4 bg-page/50 border border-border rounded-xl">
                <div className="flex items-center justify-between mb-2.5">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-text flex items-center gap-1.5">
                    <Truck className="w-4 h-4 text-primary" />
                    Driver Consolidation Summary ({statement.drivers.length})
                  </h4>
                  <span className="text-[11px] text-text-muted font-medium">Grouped by Driver</span>
                </div>

                <div className="border border-border rounded-xl overflow-hidden bg-surface">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-page/60 text-[10px] font-semibold text-text-muted uppercase">
                        <th className="py-2.5 px-3">Driver</th>
                        <th className="py-2.5 px-3">Trips</th>
                        <th className="py-2.5 px-3">Gross Total</th>
                        <th className="py-2.5 px-3">Driver Share</th>
                        <th className="py-2.5 px-3">Approved Exp.</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border text-[11px]">
                      {statement.drivers.map((drv) => (
                        <tr key={drv.driverId} className="hover:bg-page/40">
                          <td className="py-2 px-3">
                            <span className="font-semibold block">{drv.driverName}</span>
                            <span className="text-[10px] text-text-muted font-mono">{drv.driverCode}</span>
                          </td>
                          <td className="py-2 px-3 font-mono font-medium">{drv.tripsCount}</td>
                          <td className="py-2 px-3 font-semibold">₹{drv.tripAmount.toLocaleString('en-IN')}</td>
                          <td className="py-2 px-3 text-emerald-800 font-semibold">₹{drv.driverShare.toLocaleString('en-IN')}</td>
                          <td className="py-2 px-3 text-amber-800 font-medium">₹{(drv.expenseAmount || 0).toLocaleString('en-IN')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* Settlement Details if Settled */}
            {(statement.utrNumber || statement.settledAt) && (
              <div className="p-4 bg-emerald-50/70 border border-emerald-200 rounded-xl">
                <div className="flex items-center gap-2 mb-2.5">
                  <Landmark className="w-4 h-4 text-emerald-700" />
                  <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                    Bank Settlement & Payment Audit
                  </h4>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div>
                    <span className="text-emerald-700 block text-[10px] font-semibold uppercase">Bank Name</span>
                    <span className="font-semibold text-slate-800">{statement.bankName || 'HDFC Bank'}</span>
                  </div>
                  <div>
                    <span className="text-emerald-700 block text-[10px] font-semibold uppercase">UTR Reference</span>
                    <span className="font-mono font-semibold text-slate-900">{statement.utrNumber}</span>
                  </div>
                  <div>
                    <span className="text-emerald-700 block text-[10px] font-semibold uppercase">Amount Paid</span>
                    <span className="font-bold text-slate-900">
                      ₹{(statement.amountPaid || statement.totalDriverShare).toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div>
                    <span className="text-emerald-700 block text-[10px] font-semibold uppercase">Payment Date</span>
                    <span className="font-medium text-slate-800">{statement.paymentDate || '05 Oct 2026'}</span>
                  </div>
                </div>
              </div>
            )}

            {/* Line Items Ledger */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-text flex items-center gap-1.5">
                  <Truck className="w-4 h-4 text-text-muted" />
                  Trip Line Items ({statement.lineItems?.length || statement.tripsCount})
                </h4>
                <span className="text-[11px] text-text-muted">Zero Double-Billing Immunity</span>
              </div>

              <div className="border border-border rounded-xl overflow-hidden bg-surface">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-page/60 text-[10px] font-semibold text-text-muted uppercase">
                      <th className="py-2.5 px-3">Trip Code</th>
                      <th className="py-2.5 px-3">Driver</th>
                      <th className="py-2.5 px-3">Amount</th>
                      <th className="py-2.5 px-3">Driver Payout</th>
                      <th className="py-2.5 px-3">Approved Exp.</th>
                      <th className="py-2.5 px-3 text-right">Verify</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border text-[11px]">
                    {isLoadingDetails && (!statement.lineItems || statement.lineItems.length === 0) ? (
                      <tr>
                        <td colSpan={6} className="py-6 px-3">
                          <div className="space-y-2" role="status" aria-busy="true" aria-label="Loading trip line items">
                            <div className="h-4 bg-page rounded animate-pulse w-full" />
                            <div className="h-4 bg-page rounded animate-pulse w-5/6" />
                          </div>
                        </td>
                      </tr>
                    ) : !statement.lineItems || statement.lineItems.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-text-muted">
                          {statement.tripsCount} trips consolidated in this batch.
                        </td>
                      </tr>
                    ) : (
                      statement.lineItems.map((item) => (
                        <tr key={item.id} className="hover:bg-page/40">
                          <td className="py-2.5 px-3 font-mono font-bold text-primary">
                            <Link
                              to={`${TRIPS}/${item.tripId}`}
                              onClick={onClose}
                              title="Inspect trip details"
                              className="inline-flex items-center gap-1 hover:underline"
                            >
                              <span>{item.tripCode}</span>
                            </Link>
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-semibold block">{item.driverName}</span>
                            <span className="text-[10px] text-text-muted font-mono">{item.driverCode}</span>
                          </td>
                          <td className="py-2.5 px-3 font-semibold">
                            ₹{item.tripAmount.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-3 text-emerald-800">
                            ₹{item.driverShare.toLocaleString('en-IN')}
                          </td>
                          <td className="py-2.5 px-3 text-amber-800 font-medium">
                            ₹{(item.expenseAmount || 0).toLocaleString('en-IN')}
                            {item.expenses && item.expenses.length > 0 && (
                              <span className="ml-1 text-[10px] text-text-muted font-mono">
                                ({item.expenses.length} exp)
                              </span>
                            )}
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <Link
                              to={`${TRIPS}/${item.tripId}`}
                              onClick={onClose}
                              aria-label={`Inspect trip ${item.tripCode}`}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-md border border-border text-[11px] font-semibold text-primary hover:bg-purple-50 transition-colors"
                            >
                              <span>Inspect</span>
                              <ExternalLink className="w-3 h-3 shrink-0" />
                            </Link>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Footer Action Bar */}
          <div className="p-4 border-t border-border bg-surface flex flex-wrap items-center justify-between gap-2.5">
            <Button variant="ghost" onClick={onClose} className="cursor-pointer">
              Close
            </Button>
            <div className="flex items-center gap-2">
              {(statement.status === 'PUBLISHED' || statement.status === 'PAID') && (
                <Button variant="outline" onClick={() => setAdjusting(true)}>Record adjustment</Button>
              )}
              {adjusting && <StatementAdjustmentModal statement={statement} onClose={() => setAdjusting(false)} />}
              {statement.status === 'PUBLISHED' && onSettle && (
                <Button
                  onClick={() => onSettle(statement)}
                  className="bg-[#059669] hover:bg-[#047857] text-white cursor-pointer flex items-center gap-1.5"
                >
                  <CreditCard className="w-4 h-4" />
                  Record Bank Settlement
                </Button>
              )}
              {statement.status === 'DRAFT' && (
                <Button
                  onClick={() => onSignOff(statement)}
                  className="bg-primary hover:bg-primary-hover text-white cursor-pointer flex items-center gap-1.5"
                >
                  <FileEdit className="w-4 h-4" />
                  Sign Off Draft (1st Verify)
                </Button>
              )}
              {statement.status === 'PENDING_VERIFICATION' && (
                <>
                  {isSameMaker && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
                      Waiting for 2nd verification
                    </span>
                  )}
                  <Button
                    onClick={() => onVerify(statement)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer flex items-center gap-1.5"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Audit & Verify (2nd Admin)
                  </Button>
                </>
              )}
              {statement.status === 'VERIFIED' && (
                <Button
                  onClick={() => onPublish(statement)}
                  className="bg-blue-600 hover:bg-blue-700 text-white cursor-pointer flex items-center gap-1.5"
                >
                  <Send className="w-4 h-4" />
                  Publish to Partner Portal
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
